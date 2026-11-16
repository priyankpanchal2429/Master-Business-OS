import { PayrollPeriod, PayrollRecord, ITimesheetEntry, IPayrollPeriod, IPayrollRecord } from '../../models/Payroll';
import { BusinessYearService } from '../businessYear/businessYear.service';

export interface BonusStrategy {
    yearName: string;
    startDate: Date;
    endDate: Date | null;
    type: 'DAILY_RATE' | 'SALARY_PERCENTAGE';
    dailyRate?: number;
    percentage?: number; // e.g. 0.0289 for 2.89%
}

export const BONUS_STRATEGIES: BonusStrategy[] = [
    {
        yearName: '2025–2026',
        startDate: new Date('2025-10-27T00:00:00.000Z'),
        endDate: new Date('2026-11-08T23:59:59.999Z'),
        type: 'DAILY_RATE',
        dailyRate: 35,
    },
    {
        yearName: '2026–2027',
        startDate: new Date('2026-11-09T00:00:00.000Z'),
        endDate: null,
        type: 'SALARY_PERCENTAGE',
        percentage: 0.0289,
    },
];

export const BONUS_CONSTANTS = {
    YEAR_START: BONUS_STRATEGIES[0].startDate,
    YEAR_END: BONUS_STRATEGIES[0].endDate!,
    DAILY_RATE: 35,
    PERCENTAGE_RATE: 0.0289,
    NEW_YEAR_START: BONUS_STRATEGIES[1].startDate,
};

export class BonusService {
    /**
     * Resolves the authoritative bonus strategy for a given date.
     * Periods on or after 2026-11-09 use 2.89% of Base Salary.
     * Periods before 2026-11-09 use legacy ₹35/day.
     */
    static getStrategyForDate(date: string | Date): BonusStrategy {
        let d: Date;
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const [y, m, day] = date.split('-').map(Number);
            d = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
        } else {
            d = new Date(date);
        }

        if (isNaN(d.getTime())) {
            return BONUS_STRATEGIES[0];
        }

        // Compare against 2026-2027 start
        if (d >= BONUS_STRATEGIES[1].startDate) {
            return BONUS_STRATEGIES[1];
        }

        return BONUS_STRATEGIES[0];
    }

    /**
     * Calculates single-period bonus amount based on strategy.
     */
    static calculatePeriodBonus(strategy: BonusStrategy, presentDays: number, periodSalary: number = 0): number {
        if (presentDays === 0) return 0;
        if (strategy.type === 'SALARY_PERCENTAGE') {
            const pct = strategy.percentage ?? 0.0289;
            return Number(((periodSalary || 0) * pct).toFixed(2));
        }
        const rate = strategy.dailyRate ?? 35;
        return presentDays * rate;
    }

    /**
     * Retrieves the active bonus year boundaries dynamically from BusinessYearService,
     * falling back to BONUS_STRATEGIES.
     */
    static async getActiveYearWindow(): Promise<{ start: Date; end: Date }> {
        try {
            const activeYear = await BusinessYearService.getCurrentActiveYear();
            if (activeYear && activeYear.startDate) {
                const start = new Date(activeYear.startDate);
                let end = activeYear.endDate ? new Date(activeYear.endDate) : (BONUS_STRATEGIES[0].endDate || new Date());
                return { start, end };
            }
        } catch (e) {
            console.error('[BonusService] Failed to load active business year window, using fallback:', e);
        }
        return {
            start: BONUS_STRATEGIES[0].startDate,
            end: BONUS_STRATEGIES[0].endDate || new Date(),
        };
    }

    /**
     * Checks if a date falls strictly within the bonus strategy window (inclusive).
     */
    static isInBonusWindow(strategy: BonusStrategy, date: string | Date): boolean {
        return this.isDateInBonusYear(date, strategy.startDate, strategy.endDate);
    }

    /**
     * Checks if a date falls strictly within the bonus strategy window (inclusive).
     */
    static isDateInBonusYear(date: string | Date, customStart?: Date, customEnd?: Date | null): boolean {
        if (!date) return false;
        let d: Date;
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const [y, m, day] = date.split('-').map(Number);
            d = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
        } else {
            d = new Date(date);
        }
        if (isNaN(d.getTime())) return false;

        const start = customStart || BONUS_STRATEGIES[0].startDate;
        const end = customEnd !== undefined ? customEnd : BONUS_STRATEGIES[0].endDate;

        if (end) {
            return d >= start && d <= end;
        }
        return d >= start;
    }

    /**
     * Determines if a timesheet day counts as "present" (worked regular, travel, or overtime).
     */
    static isDayPresent(day?: Partial<ITimesheetEntry> | null): boolean {
        if (!day) return false;
        return !!(
            (day.startTime && day.startTime.trim() !== '') ||
            (day.travelStartTime && day.travelStartTime.trim() !== '') ||
            (day.otStartTime && day.otStartTime.trim() !== '')
        );
    }

    /**
     * Determines if a timesheet day qualifies for bonus tracking:
     * Must be marked present AND the day date must fall within the strategy window.
     */
    static isDayBonusEligible(day: Partial<ITimesheetEntry>, strategy?: BonusStrategy): boolean {
        if (!this.isDayPresent(day)) return false;
        if (!day.date) return false;
        const activeStrategy = strategy || this.getStrategyForDate(day.date);
        return this.isDateInBonusYear(day.date, activeStrategy.startDate, activeStrategy.endDate);
    }

    /**
     * Counts present bonus days in a timesheet array.
     */
    static countBonusDays(timesheet: Partial<ITimesheetEntry>[], strategy?: BonusStrategy): number {
        if (!Array.isArray(timesheet)) return 0;
        let count = 0;
        for (const day of timesheet) {
            if (this.isDayBonusEligible(day, strategy)) {
                count++;
            }
        }
        return count;
    }

    /**
     * Fast batch lookup of previous bonus metrics (days and amounts) for multiple employees
     * strictly within the business year of the target period.
     */
    static async getPreviousBonusStatsMap(
        periodStartDate: Date | string
    ): Promise<Record<string, { days: number; amount: number }>> {
        const pStartDate = new Date(periodStartDate);
        const strategy = this.getStrategyForDate(pStartDate);
        const statsMap: Record<string, { days: number; amount: number }> = {};

        // Strictly query previous periods belonging to the SAME business year
        const previousPeriods = await PayrollPeriod.find({
            end_date: { $lt: pStartDate, $gte: strategy.startDate }
        }).select('_id').lean();

        if (previousPeriods.length === 0) {
            return statsMap;
        }

        const previousPeriodIds = previousPeriods.map((p) => p._id);
        const previousRecords = await PayrollRecord.find({
            payroll_period_id: { $in: previousPeriodIds }
        }).select('employee_id timesheet base_salary').lean();

        for (const prevRec of previousRecords) {
            const empId = prevRec.employee_id.toString();
            if (!statsMap[empId]) {
                statsMap[empId] = { days: 0, amount: 0 };
            }

            const days = this.countBonusDays(prevRec.timesheet || [], strategy);
            const periodBonus = this.calculatePeriodBonus(strategy, days, prevRec.base_salary || 0);

            statsMap[empId].days += days;
            statsMap[empId].amount += periodBonus;
        }

        return statsMap;
    }

    /**
     * Fast batch lookup of previous bonus days for multiple employees up to a given period start date.
     * Backwards-compatible wrapper around getPreviousBonusStatsMap.
     */
    static async getPreviousBonusDaysMap(periodStartDate: Date | string): Promise<Record<string, number>> {
        const statsMap = await this.getPreviousBonusStatsMap(periodStartDate);
        const daysMap: Record<string, number> = {};
        for (const empId of Object.keys(statsMap)) {
            daysMap[empId] = statsMap[empId].days;
        }
        return daysMap;
    }

    /**
     * Calculates bonus metrics for a single employee record for a specific period.
     * Honors the operating year strategy:
     * - 2025-2026: Flat ₹35/day, cumulative across 2025-2026 periods.
     * - 2026-2027: 2.89% of period base_salary, cumulative across 2026-2027 periods (reset on Nov 16, 2026).
     */
    static async calculateBonusForRecord(
        employeeId: string,
        periodStartDate: Date | string,
        currentTimesheet: Partial<ITimesheetEntry>[],
        currentPeriodSalary: number = 0,
        session?: any
    ): Promise<{
        strategyType: 'DAILY_RATE' | 'SALARY_PERCENTAGE';
        currentPeriodDays: number;
        currentPeriodBonus: number;
        previousTotalDays: number;
        previousTotalBonus: number;
        totalPresentDaysTillDate: number;
        bonusAmountTillDate: number;
    }> {
        const pStartDate = new Date(periodStartDate);
        const strategy = this.getStrategyForDate(pStartDate);

        // 1. Current period metrics
        const currentPeriodDays = this.countBonusDays(currentTimesheet, strategy);
        const currentPeriodBonus = this.calculatePeriodBonus(strategy, currentPeriodDays, currentPeriodSalary);

        // 2. Previous periods strictly within the same business year
        const prevPeriodsQuery = PayrollPeriod.find({
            end_date: { $lt: pStartDate, $gte: strategy.startDate }
        }).select('_id');
        if (session) prevPeriodsQuery.session(session);
        const previousPeriods = await prevPeriodsQuery.lean();

        let previousTotalDays = 0;
        let previousTotalBonus = 0;

        if (previousPeriods.length > 0) {
            const previousPeriodIds = previousPeriods.map((p) => p._id);
            const prevRecordsQuery = PayrollRecord.find({
                employee_id: employeeId,
                payroll_period_id: { $in: previousPeriodIds }
            }).select('timesheet base_salary');
            if (session) prevRecordsQuery.session(session);
            const previousRecords = await prevRecordsQuery.lean();

            for (const prevRec of previousRecords) {
                const days = this.countBonusDays(prevRec.timesheet || [], strategy);
                const periodBonus = this.calculatePeriodBonus(strategy, days, prevRec.base_salary || 0);
                previousTotalDays += days;
                previousTotalBonus += periodBonus;
            }
        }

        const totalPresentDaysTillDate = previousTotalDays + currentPeriodDays;
        const bonusAmountTillDate = previousTotalBonus + currentPeriodBonus;

        return {
            strategyType: strategy.type,
            currentPeriodDays,
            currentPeriodBonus,
            previousTotalDays,
            previousTotalBonus,
            totalPresentDaysTillDate,
            bonusAmountTillDate,
        };
    }

    /**
     * If an earlier period's timesheet or salary is updated, cascade recalculation forward
     * to any subsequent periods for that employee to prevent stale cumulative totals.
     */
    static async cascadeRecalculateSubsequentPeriods(
        employeeId: string,
        fromPeriodStartDate: Date | string,
        session?: any
    ): Promise<void> {
        const fromDate = new Date(fromPeriodStartDate);

        // Find all subsequent periods sorted chronologically
        const subsequentPeriodsQuery = PayrollPeriod.find({
            start_date: { $gt: fromDate }
        }).sort({ start_date: 1 });
        if (session) subsequentPeriodsQuery.session(session);
        const subsequentPeriods = await subsequentPeriodsQuery.lean();

        if (subsequentPeriods.length === 0) return;

        for (const period of subsequentPeriods) {
            const recordQuery = PayrollRecord.findOne({
                employee_id: employeeId,
                payroll_period_id: period._id
            });
            if (session) recordQuery.session(session);
            const record = await recordQuery;

            if (!record) continue;

            const bonusStats = await this.calculateBonusForRecord(
                employeeId,
                period.start_date,
                record.timesheet || [],
                record.base_salary || 0,
                session
            );

            if (
                record.total_present_days_till_date !== bonusStats.totalPresentDaysTillDate ||
                record.bonus_amount_till_date !== bonusStats.bonusAmountTillDate
            ) {
                record.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
                record.bonus_amount_till_date = bonusStats.bonusAmountTillDate;
                await record.save(session ? { session } : undefined);
            }
        }
    }
}
