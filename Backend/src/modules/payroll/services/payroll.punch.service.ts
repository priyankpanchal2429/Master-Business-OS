import { PayrollRecord, IPayrollPeriod, ITimesheetEntry } from '../../../models/Payroll';
import Attendance from '../../../models/Attendance';
import { BonusService } from '../bonus.service';

/**
 * Service dedicated to projecting physical/biometric punch events onto timesheets.
 * Decoupled from payroll runs, wage calculations, and reporting.
 */
export class PayrollPunchService {
    /**
     * Synchronize a live clock punch (IN or OUT) from Kiosk or Biometric into PayrollRecord.timesheet
     * and immediately update cumulative bonus and present day totals in real time.
     */
    public static async syncPunchToTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date
    ): Promise<void> {
        try {
            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];
            const hours = String(istTime.getUTCHours()).padStart(2, '0');
            const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${mins}`;

            // Find all payroll records for this employee
            const records = await PayrollRecord.find({ employee_id: employeeId }).populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');
            for (const rec of records) {
                const period = rec.payroll_period_id;
                if (!period) continue;

                const pStartStr = new Date(period.start_date.getTime() + (5.5 * 3600 * 1000)).toISOString().split('T')[0];
                const pEndStr = new Date(period.end_date.getTime() + (5.5 * 3600 * 1000)).toISOString().split('T')[0];

                if (dateStr >= pStartStr && dateStr <= pEndStr) {
                    let timesheet = rec.timesheet || [];

                    // If timesheet has no items, initialize dates for the period
                    if (timesheet.length === 0) {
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
                        rec.markModified('timesheet');

                        // Recalculate bonus for this record in real time
                        const bonusStats = await BonusService.calculateBonusForRecord(
                            employeeId,
                            period.start_date,
                            timesheet,
                            rec.base_salary || 0
                        );
                        rec.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
                        rec.bonus_amount_till_date = bonusStats.bonusAmountTillDate;

                        await rec.save();

                        // Cascade forward to subsequent periods
                        await BonusService.cascadeRecalculateSubsequentPeriods(employeeId, period.start_date);
                    }
                }
            }
        } catch (e) {
            console.error('[PayrollPunchService.syncPunchToTimesheet] Error syncing punch:', e);
        }
    }

    /**
     * Synchronize a deleted or edited clock punch into PayrollRecord.timesheet
     * by querying the actual remaining punches from Attendance collection for that day.
     */
    public static async syncDeletePunchFromTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date
    ): Promise<void> {
        try {
            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];

            // Find remaining punches for this employee on this date from Attendance collection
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

            const records = await PayrollRecord.find({ employee_id: employeeId }).populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');
            for (const rec of records) {
                const period = rec.payroll_period_id;
                if (!period || !rec.timesheet) continue;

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
                    rec.markModified('timesheet');
                    const bonusStats = await BonusService.calculateBonusForRecord(
                        employeeId,
                        period.start_date,
                        rec.timesheet,
                        rec.base_salary || 0
                    );
                    rec.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
                    rec.bonus_amount_till_date = bonusStats.bonusAmountTillDate;
                    await rec.save();
                    await BonusService.cascadeRecalculateSubsequentPeriods(employeeId, period.start_date);
                }
            }
        } catch (e) {
            console.error('[PayrollPunchService.syncDeletePunchFromTimesheet] Error syncing punch deletion:', e);
        }
    }
}
