import { PayrollPeriod, PayrollRecord, IPayrollPeriod, IPayrollRecord, ITimesheetEntry } from '../../../models/Payroll';
import Attendance from '../../../models/Attendance';
import Employee from '../../../models/Employee';
import { BonusService } from '../bonus.service';
import { LoanService } from '../../loans/loan.service';
import { EmployeeSalaryProfile, PayrollCalculator } from './payroll.calculator';

const PUNCH_SYNC_EMPLOYEE_FIELDS =
    '_id shift_start_time shift_end_time per_day_salary base_salary break_time salary_history';

/**
 * Service dedicated to projecting physical/biometric punch events onto timesheets.
 * Recomputes period totals, loan EMI, bonus, and net pay so DB stays in sync.
 */
export class PayrollPunchService {
    private static formatIstDate(date: Date): string {
        return new Date(date.getTime() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
    }

    /**
     * Recomputes timesheet earnings, net_pay, loan deductions, and bonus fields for a record
     * after biometric/kiosk punch mutations.
     */
    private static async recalculateAndPersistRecord(
        rec: IPayrollRecord,
        employee: EmployeeSalaryProfile & { _id: { toString(): string } },
        period: IPayrollPeriod
    ): Promise<void> {
        const employeeId = employee._id.toString();

        // Compute pure timesheet earnings first so Loan EMI and Bonus lookups run in parallel
        const preTotals = PayrollCalculator.calculateRecordTotals(
            employee,
            {
                timesheet: rec.timesheet || [],
                advance_entries: rec.advance_entries || [],
                loan_emi_amount: 0,
                manual_additions: rec.manual_additions || 0,
                manual_deductions: rec.manual_deductions || 0
            },
            period.start_date
        );

        const [loanEmiAmount, bonusStats] = await Promise.all([
            LoanService.getOrInitLedger(employeeId, period.start_date, period.end_date)
                .then((ledger) => (ledger ? ledger.deductionAmount : 0))
                .catch((loanError) => {
                    console.error('[PayrollPunchService.recalculateAndPersistRecord] Loan lookup failed, keeping existing EMI:', loanError);
                    return rec.loan_emi_amount || 0;
                }),
            BonusService.calculateBonusForRecord(
                employeeId,
                period.start_date,
                preTotals.processedTimesheet,
                preTotals.totalBasicPay || 0
            )
        ]);

        const totals = PayrollCalculator.calculateRecordTotals(
            employee,
            {
                timesheet: rec.timesheet || [],
                advance_entries: rec.advance_entries || [],
                loan_emi_amount: loanEmiAmount,
                manual_additions: rec.manual_additions || 0,
                manual_deductions: rec.manual_deductions || 0
            },
            period.start_date
        );

        rec.timesheet = totals.processedTimesheet;
        rec.markModified('timesheet');
        rec.base_salary = totals.totalBasicPay;
        rec.adjusted_base_salary = totals.adjustedBasicPay;
        rec.loan_emi_amount = totals.loanEmiAmount;
        rec.deduction_this_period = totals.loanEmiAmount;
        rec.total_additions = totals.totalAdditions;
        rec.total_deductions = totals.totalDeductions;
        rec.net_pay = totals.netPay;
        rec.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
        rec.bonus_amount_till_date = bonusStats.bonusAmountTillDate;

        await rec.save();
        await BonusService.cascadeRecalculateSubsequentPeriods(employeeId, period.start_date);
    }

    /**
     * Builds blank daily entries spanning an entire payroll period in IST.
     */
    private static buildEmptyTimesheet(period: IPayrollPeriod): ITimesheetEntry[] {
        const timesheet: ITimesheetEntry[] = [];
        const cur = new Date(period.start_date);
        const endD = new Date(period.end_date);

        while (cur <= endD) {
            const dStr = new Date(cur.getTime() + (5.5 * 3600 * 1000)).toISOString().split('T')[0];
            timesheet.push({
                date: dStr,
                startTime: '',
                endTime: '',
                breakMinutes: 0,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '',
                otEndTime: '',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            });
            cur.setDate(cur.getDate() + 1);
        }

        return timesheet;
    }

    /**
     * Synchronize a live clock punch (IN or OUT) from Kiosk or Biometric into PayrollRecord.timesheet
     * and immediately recalculate daily earnings, net_pay, cumulative bonus, and present days.
     */
    public static async syncPunchToTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date,
        options?: { replaceExisting?: boolean }
    ): Promise<void> {
        try {
            const istTime = new Date(punchTimestamp.getTime() + 5.5 * 3600 * 1000);
            const dateStr = istTime.toISOString().split('T')[0];
            const hours = String(istTime.getUTCHours()).padStart(2, '0');
            const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${mins}`;

            // Query window ±1 day around UTC date to absorb IST midnight offset on stored boundaries
            const punchDateUtc = new Date(dateStr);
            const dayMinusOne = new Date(punchDateUtc.getTime() - 24 * 3600 * 1000);
            const dayPlusOne = new Date(punchDateUtc.getTime() + 24 * 3600 * 1000);

            const [employee, candidatePeriods] = await Promise.all([
                Employee.findById(employeeId).select(PUNCH_SYNC_EMPLOYEE_FIELDS).lean(),
                PayrollPeriod.find({
                    status: { $ne: 'PAID' },
                    start_date: { $lte: dayPlusOne },
                    end_date: { $gte: dayMinusOne }
                })
            ]);

            if (!employee) return;

            const matchingPeriods = candidatePeriods.filter((period) => {
                const pStartStr = this.formatIstDate(period.start_date);
                const pEndStr = this.formatIstDate(period.end_date);
                return dateStr >= pStartStr && dateStr <= pEndStr;
            });

            if (matchingPeriods.length === 0) return;

            const periodIds = matchingPeriods.map((p) => p._id);
            const existingRecords = await PayrollRecord.find({
                employee_id: employeeId,
                payroll_period_id: { $in: periodIds }
            });
            const recordByPeriodId = new Map<string, IPayrollRecord>(
                existingRecords.map((r) => [r.payroll_period_id.toString(), r])
            );

            for (const period of matchingPeriods) {
                let rec = recordByPeriodId.get(period._id.toString());
                if (!rec) {
                    rec = await PayrollRecord.create({
                        payroll_period_id: period._id,
                        employee_id: employeeId,
                        base_salary: 0,
                        total_additions: 0,
                        total_deductions: 0,
                        net_pay: 0,
                        status: 'DRAFT',
                        timesheet: this.buildEmptyTimesheet(period)
                    });
                }

                let timesheet = rec.timesheet || [];
                if (timesheet.length === 0) {
                    timesheet = this.buildEmptyTimesheet(period);
                }

                let updated = false;
                let targetDay = timesheet.find((d: ITimesheetEntry) => d.date === dateStr);
                if (!targetDay) {
                    targetDay = {
                        date: dateStr,
                        startTime: '',
                        endTime: '',
                        breakMinutes: 0,
                        isTravel: false,
                        travelStartTime: '',
                        travelEndTime: '',
                        otStartTime: '',
                        otEndTime: '',
                        normalHours: 0,
                        otHours: 0,
                        dailyEarnings: 0
                    };
                    timesheet.push(targetDay);
                    timesheet.sort((a: ITimesheetEntry, b: ITimesheetEntry) => a.date.localeCompare(b.date));
                }

                if (punchType === 'IN') {
                    if (options?.replaceExisting) {
                        if (targetDay.startTime !== timeStr) {
                            targetDay.startTime = timeStr;
                            updated = true;
                        }
                    } else if (!targetDay.startTime || timeStr < targetDay.startTime) {
                        targetDay.startTime = timeStr;
                        updated = true;
                    }
                } else if (punchType === 'OUT') {
                    if (options?.replaceExisting) {
                        if (targetDay.endTime !== timeStr) {
                            targetDay.endTime = timeStr;
                            updated = true;
                        }
                    } else if (!targetDay.endTime || timeStr > targetDay.endTime) {
                        targetDay.endTime = timeStr;
                        updated = true;
                    }
                }

                if (updated) {
                    rec.timesheet = timesheet;
                    await this.recalculateAndPersistRecord(
                        rec,
                        employee as unknown as EmployeeSalaryProfile & { _id: { toString(): string } },
                        period
                    );
                }
            }
        } catch (e) {
            console.error('[PayrollPunchService.syncPunchToTimesheet] Error syncing punch:', e);
        }
    }

    /**
     * Synchronize a deleted or edited clock punch into PayrollRecord.timesheet
     * by querying remaining punches from Attendance and recalculating net_pay and bonus totals.
     */
    public static async syncDeletePunchFromTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date
    ): Promise<void> {
        try {
            const employee = await Employee.findById(employeeId).select(PUNCH_SYNC_EMPLOYEE_FIELDS).lean();
            if (!employee) return;

            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];

            const [y, m, d] = dateStr.split('-').map(Number);
            const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
            const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

            const punchDateUtc = new Date(dateStr);
            const dayMinusOne = new Date(punchDateUtc.getTime() - 24 * 3600 * 1000);
            const dayPlusOne = new Date(punchDateUtc.getTime() + 24 * 3600 * 1000);

            const [remainingPunches, candidatePeriods] = await Promise.all([
                Attendance.find({
                    employeeId,
                    timestamp: { $gte: startOfDay, $lte: endOfDay }
                }).sort({ timestamp: 1 }).lean(),
                PayrollPeriod.find({
                    status: { $ne: 'PAID' },
                    start_date: { $lte: dayPlusOne },
                    end_date: { $gte: dayMinusOne }
                })
            ]);

            const matchingPeriods = candidatePeriods.filter((period) => {
                const pStartStr = this.formatIstDate(period.start_date);
                const pEndStr = this.formatIstDate(period.end_date);
                return dateStr >= pStartStr && dateStr <= pEndStr;
            });
            if (matchingPeriods.length === 0) return;

            let earliestIn = '';
            let latestOut = '';

            remainingPunches.forEach((p: { timestamp: Date; type: string }) => {
                const pIst = new Date(p.timestamp.getTime() + (5.5 * 3600 * 1000));
                const h = String(pIst.getUTCHours()).padStart(2, '0');
                const min = String(pIst.getUTCMinutes()).padStart(2, '0');
                const tStr = `${h}:${min}`;
                if (p.type === 'IN') {
                    if (!earliestIn || tStr < earliestIn) earliestIn = tStr;
                } else if (p.type === 'OUT') {
                    if (!latestOut || tStr > latestOut) latestOut = tStr;
                }
            });

            const periodMap = new Map<string, IPayrollPeriod>(
                matchingPeriods.map((p) => [p._id.toString(), p])
            );
            const records = await PayrollRecord.find({
                employee_id: employeeId,
                payroll_period_id: { $in: matchingPeriods.map((p) => p._id) }
            });

            for (const rec of records) {
                const period = periodMap.get(rec.payroll_period_id.toString());
                if (!period || !rec.timesheet || period.status === 'PAID') continue;

                let updated = false;
                rec.timesheet = rec.timesheet.map((day: ITimesheetEntry) => {
                    if (day.date === dateStr) {
                        updated = true;
                        if (punchType === 'IN') {
                            return { ...day, startTime: earliestIn };
                        } else if (punchType === 'OUT') {
                            return { ...day, endTime: latestOut };
                        }
                    }
                    return day;
                });

                if (updated) {
                    await this.recalculateAndPersistRecord(
                        rec,
                        employee as unknown as EmployeeSalaryProfile & { _id: { toString(): string } },
                        period
                    );
                }
            }
        } catch (e) {
            console.error('[PayrollPunchService.syncDeletePunchFromTimesheet] Error syncing punch deletion:', e);
        }
    }
}
