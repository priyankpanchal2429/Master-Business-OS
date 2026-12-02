import { PayrollPeriod, PayrollRecord, IPayrollPeriod, IPayrollRecord, ITimesheetEntry } from '../../../models/Payroll';
import Attendance from '../../../models/Attendance';
import Employee, { IEmployee } from '../../../models/Employee';
import { BonusService } from '../bonus.service';
import { LoanService } from '../../loans/loan.service';
import { PayrollCalculator } from './payroll.calculator';

/**
 * Service dedicated to projecting physical/biometric punch events onto timesheets.
 * Recomputes period totals, loan EMI, bonus, and net pay so DB stays in sync.
 */
export class PayrollPunchService {
    /**
     * Recomputes timesheet earnings, net_pay, loan deductions, and bonus fields for a record
     * after biometric/kiosk punch mutations.
     */
    private static async recalculateAndPersistRecord(
        rec: IPayrollRecord,
        employee: IEmployee,
        period: IPayrollPeriod
    ): Promise<void> {
        const employeeId = employee._id.toString();

        let loanEmiAmount = rec.loan_emi_amount || 0;
        try {
            const ledger = await LoanService.getOrInitLedger(employeeId, period.start_date, period.end_date);
            loanEmiAmount = ledger ? ledger.deductionAmount : 0;
        } catch (loanError) {
            console.error('[PayrollPunchService.recalculateAndPersistRecord] Loan lookup failed, keeping existing EMI:', loanError);
        }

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

        const bonusStats = await BonusService.calculateBonusForRecord(
            employeeId,
            period.start_date,
            totals.processedTimesheet,
            rec.base_salary || 0
        );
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
        punchTimestamp: Date
    ): Promise<void> {
        try {
            const employee = await Employee.findById(employeeId);
            if (!employee) return;

            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];
            const hours = String(istTime.getUTCHours()).padStart(2, '0');
            const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${mins}`;

            // Find existing payroll records for this employee
            const records = await PayrollRecord.find({ employee_id: employeeId })
                .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');

            const seenPeriodIds = new Set<string>();
            const matchingTargets: Array<{ rec: IPayrollRecord; period: IPayrollPeriod }> = [];

            for (const rec of records) {
                const period = rec.payroll_period_id;
                if (!period) continue;
                seenPeriodIds.add(period._id.toString());

                const pStartStr = new Date(period.start_date.getTime() + (5.5 * 3600 * 1000)).toISOString().split('T')[0];
                const pEndStr = new Date(period.end_date.getTime() + (5.5 * 3600 * 1000)).toISOString().split('T')[0];

                if (dateStr >= pStartStr && dateStr <= pEndStr && period.status !== 'PAID') {
                    matchingTargets.push({ rec: rec as unknown as IPayrollRecord, period });
                }
            }

            // Ensure any OPEN period covering this punch date has a PayrollRecord for the employee
            const punchDateUtc = new Date(dateStr);
            const openPeriodsCoveringPunch = await PayrollPeriod.find({
                status: { $ne: 'PAID' },
                start_date: { $lte: punchDateUtc },
                end_date: { $gte: punchDateUtc }
            });

            for (const period of openPeriodsCoveringPunch) {
                if (seenPeriodIds.has(period._id.toString())) continue;
                const created = await PayrollRecord.create({
                    payroll_period_id: period._id,
                    employee_id: employeeId,
                    base_salary: 0,
                    total_additions: 0,
                    total_deductions: 0,
                    net_pay: 0,
                    status: 'DRAFT',
                    timesheet: this.buildEmptyTimesheet(period)
                });
                matchingTargets.push({ rec: created, period });
            }

            for (const { rec, period } of matchingTargets) {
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
                    if (!targetDay.startTime || timeStr < targetDay.startTime) {
                        targetDay.startTime = timeStr;
                        updated = true;
                    }
                } else if (punchType === 'OUT') {
                    if (!targetDay.endTime || timeStr > targetDay.endTime) {
                        targetDay.endTime = timeStr;
                        updated = true;
                    }
                }

                if (updated) {
                    rec.timesheet = timesheet;
                    await this.recalculateAndPersistRecord(rec, employee, period);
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
            const employee = await Employee.findById(employeeId);
            if (!employee) return;

            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];

            const [y, m, d] = dateStr.split('-').map(Number);
            const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
            const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

            const remainingPunches = await Attendance.find({
                employeeId,
                timestamp: { $gte: startOfDay, $lte: endOfDay }
            }).sort({ timestamp: 1 });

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

            const records = await PayrollRecord.find({ employee_id: employeeId })
                .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');

            for (const rec of records) {
                const period = rec.payroll_period_id;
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
                    await this.recalculateAndPersistRecord(rec as unknown as IPayrollRecord, employee, period);
                }
            }
        } catch (e) {
            console.error('[PayrollPunchService.syncDeletePunchFromTimesheet] Error syncing punch deletion:', e);
        }
    }
}
