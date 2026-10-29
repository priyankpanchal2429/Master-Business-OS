import { PayrollPeriod, PayrollRecord } from '../../models/Payroll';
import { BusinessYearService } from '../businessYear/businessYear.service';

export const BONUS_CONSTANTS = {
    YEAR_START: new Date('2025-10-27T00:00:00.000Z'),
    YEAR_END: new Date('2026-11-08T23:59:59.999Z'), // Aligned to complete 2025-2026 operational year through current period
    DAILY_RATE: 35,
};

export class BonusService {
    /**
     * Retrieves the active bonus year boundaries dynamically from BusinessYearService,
     * falling back to BONUS_CONSTANTS.
     */
    static async getActiveYearWindow(): Promise<{ start: Date; end: Date }> {
        try {
            const activeYear = await BusinessYearService.getCurrentActiveYear();
            if (activeYear && activeYear.startDate) {
                const start = new Date(activeYear.startDate);
                let end = activeYear.endDate ? new Date(activeYear.endDate) : new Date(BONUS_CONSTANTS.YEAR_END);
                if (end < BONUS_CONSTANTS.YEAR_END) {
                    end = new Date(BONUS_CONSTANTS.YEAR_END);
                }
                return { start, end };
            }
        } catch (e) {
            console.error('[BonusService] Failed to load active business year window, using fallback:', e);
        }
        return {
            start: BONUS_CONSTANTS.YEAR_START,
            end: BONUS_CONSTANTS.YEAR_END
        };
    }

    /**
     * Checks if a date falls strictly within the bonus year (inclusive).
     * Robust against timezone offsets for YYYY-MM-DD string dates.
     */
    static isDateInBonusYear(date: string | Date, customStart?: Date, customEnd?: Date): boolean {
        if (!date) return false;
        let d: Date;
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const [y, m, day] = date.split('-').map(Number);
            d = new Date(Date.UTC(y, m - 1, day, 12, 0, 0)); // Noon UTC safely inside day
        } else {
            d = new Date(date);
        }
        if (isNaN(d.getTime())) return false;
        const start = customStart || BONUS_CONSTANTS.YEAR_START;
        const end = customEnd || BONUS_CONSTANTS.YEAR_END;
        return d >= start && d <= end;
    }

    /**
     * Determines if a timesheet day counts as "present" (worked regular, travel, or overtime).
     */
    static isDayPresent(day: any): boolean {
        if (!day) return false;
        return !!(
            (day.startTime && day.startTime.trim() !== '') ||
            (day.travelStartTime && day.travelStartTime.trim() !== '') ||
            (day.otStartTime && day.otStartTime.trim() !== '')
        );
    }

    /**
     * Determines if a timesheet day qualifies for the daily bonus:
     * Must be marked present AND the day date must fall within the bonus year window.
     */
    static isDayBonusEligible(day: any): boolean {
        if (!this.isDayPresent(day)) return false;
        return this.isDateInBonusYear(day.date);
    }

    /**
     * Counts present bonus days in a timesheet array.
     */
    static countBonusDays(timesheet: any[]): number {
        if (!Array.isArray(timesheet)) return 0;
        let count = 0;
        for (const day of timesheet) {
            if (this.isDayBonusEligible(day)) {
                count++;
            }
        }
        return count;
    }

    /**
     * Fast batch lookup of previous bonus days for multiple employees up to a given period start date.
     * Only considers previous periods that end on or after the bonus year start date.
     */
    static async getPreviousBonusDaysMap(periodStartDate: Date | string): Promise<Record<string, number>> {
        const pStartDate = new Date(periodStartDate);
        const prevBonusDaysMap: Record<string, number> = {};

        const previousPeriods = await PayrollPeriod.find({
            end_date: { $lt: pStartDate, $gte: BONUS_CONSTANTS.YEAR_START }
        }).select('_id').lean();

        if (previousPeriods.length === 0) {
            return prevBonusDaysMap;
        }

        const previousPeriodIds = previousPeriods.map((p: any) => p._id);
        const previousRecords = await PayrollRecord.find({
            payroll_period_id: { $in: previousPeriodIds }
        }).select('employee_id timesheet').lean();

        for (const prevRec of previousRecords) {
            const empId = prevRec.employee_id.toString();
            if (!prevBonusDaysMap[empId]) {
                prevBonusDaysMap[empId] = 0;
            }

            const days = this.countBonusDays(prevRec.timesheet || []);
            prevBonusDaysMap[empId] += days;
        }

        return prevBonusDaysMap;
    }

    /**
     * Calculates bonus metrics for a single employee record for a specific period.
     */
    static async calculateBonusForRecord(
        employeeId: string,
        periodStartDate: Date | string,
        currentTimesheet: any[]
    ): Promise<{
        currentPeriodDays: number;
        previousTotalDays: number;
        totalPresentDaysTillDate: number;
        bonusAmountTillDate: number;
    }> {
        const pStartDate = new Date(periodStartDate);

        // 1. Current period bonus days
        const currentPeriodDays = this.countBonusDays(currentTimesheet);

        // 2. Previous periods' bonus days
        const previousPeriods = await PayrollPeriod.find({
            end_date: { $lt: pStartDate, $gte: BONUS_CONSTANTS.YEAR_START }
        }).select('_id').lean();

        let previousTotalDays = 0;
        if (previousPeriods.length > 0) {
            const previousPeriodIds = previousPeriods.map((p: any) => p._id);
            const previousRecords = await PayrollRecord.find({
                employee_id: employeeId,
                payroll_period_id: { $in: previousPeriodIds }
            }).select('timesheet').lean();

            for (const prevRec of previousRecords) {
                previousTotalDays += this.countBonusDays(prevRec.timesheet || []);
            }
        }

        const totalPresentDaysTillDate = previousTotalDays + currentPeriodDays;
        const bonusAmountTillDate = totalPresentDaysTillDate * BONUS_CONSTANTS.DAILY_RATE;

        return {
            currentPeriodDays,
            previousTotalDays,
            totalPresentDaysTillDate,
            bonusAmountTillDate,
        };
    }

    /**
     * If an earlier period's timesheet is updated, cascade recalculation forward
     * to any subsequent periods for that employee to prevent stale cumulative totals.
     */
    static async cascadeRecalculateSubsequentPeriods(
        employeeId: string,
        fromPeriodStartDate: Date | string
    ): Promise<void> {
        const fromDate = new Date(fromPeriodStartDate);

        // Find all subsequent periods sorted chronologically
        const subsequentPeriods = await PayrollPeriod.find({
            start_date: { $gt: fromDate }
        }).sort({ start_date: 1 }).lean();

        if (subsequentPeriods.length === 0) return;

        for (const period of subsequentPeriods) {
            const record = await PayrollRecord.findOne({
                employee_id: employeeId,
                payroll_period_id: period._id
            });

            if (!record) continue;

            const bonusStats = await this.calculateBonusForRecord(
                employeeId,
                period.start_date,
                record.timesheet || []
            );

            if (
                record.total_present_days_till_date !== bonusStats.totalPresentDaysTillDate ||
                record.bonus_amount_till_date !== bonusStats.bonusAmountTillDate
            ) {
                record.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
                record.bonus_amount_till_date = bonusStats.bonusAmountTillDate;
                await record.save();
            }
        }
    }
}
