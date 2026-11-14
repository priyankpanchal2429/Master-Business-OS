import { PayrollPeriod, PayrollRecord, IPayrollPeriod, IPayrollRecord, ITimesheetEntry, IAdvanceEntry } from '../../models/Payroll';
import Employee, { IEmployee, ISalaryHistoryEntry } from '../../models/Employee';
import Attendance from '../../models/Attendance';
import AuditLog from '../../models/AuditLog';
import { CreatePeriodDTO, UpdateRecordDTO } from './payroll.types';
import { LoanService } from '../loans/loan.service';
import { BonusService, BONUS_CONSTANTS } from './bonus.service';

export class PayrollService {
    /**
     * Create a new Payroll Period (e.g., "Jan 2025")
     */
    static async createPeriod(actorId: string, data: CreatePeriodDTO) {
        try {
            const period = await PayrollPeriod.create({
                start_date: data.start_date,
                end_date: data.end_date
            });

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: period._id.toString(),
                action_type: 'CREATE',
                new_values: data
            });

            return period;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     * - Pulls all active employees.
     */
    static async calculatePayrollRun(actorId: string, periodId: string) {
        try {
            // 1. Verify Period Logic
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Payroll Period not found');

            if (period.status === 'PAID') throw new Error('Cannot recalculate a PAID period');

            // 2. Get Active Employees (Exclude RESIGNED)
            // Robust check: include ACTIVE and any non-resigned active employees
            const employees = await Employee.find({ deleted_at: null, status: { $ne: 'RESIGNED' } });

            if (employees.length === 0) {
                return { message: 'No employees to process', count: 0 };
            }

            // 2b. Ledger Chain Setup - REMOVED
            // Previous logic for finding prevPeriod and prevRecords removed.


            // 3. Generate Records
            for (const emp of employees) {
                // Logic: Net = Base + 0 - 0 (MVP V1)

                // --- SALARY HISTORY RESOLUTION ---
                // Use Period Start Date to resolve effective salary
                const effectiveSalary = PayrollService.getEffectiveSalary(emp, period.start_date);

                const base = effectiveSalary;
                const additions = 0;
                let deductions = 0;
                let advanceEntries: IAdvanceEntry[] = [];

                // --- CARRYFORWARD CHECK --- REMOVED

                const net = base + additions - deductions;

                // REMOVED NEGATIVE CHECK
                // if (net < 0) throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);

                // Upsert Record (Recalculate)
                await PayrollRecord.findOneAndUpdate(
                    { payroll_period_id: periodId, employee_id: emp._id },
                    {
                        base_salary: base,
                        total_additions: additions,
                        total_deductions: deductions,
                        net_pay: net,
                        advance_entries: advanceEntries,
                        status: 'DRAFT',
                        updatedAt: new Date()
                    },
                    { upsert: true, new: true }
                );
            }

            // Audit as a Batch Action
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: periodId,
                action_type: 'CALCULATE_RUN',
                new_values: { employee_count: employees.length }
            });

            return { message: 'Payroll calculated', count: employees.length };
        } catch (error) {
            throw error;
        }
    }

    /**
     * Update specific Payslip (Adjustments)
     * - Allows updating Status individually (e.g. Mark as PAID)
     * - Processes Loan Deductions if Status becomes PAID
     */
    static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        try {
            // 1. Get Record & Period Status
            const record = await PayrollRecord.findById(recordId).populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');
            if (!record) throw new Error('Payslip not found');

            // SHORT-CIRCUIT: If ONLY updating STATUS, skip all recalculations
            // This prevents "Net Pay cannot be negative" errors when simply marking as Paid,
            // because the recalculation logic violates the strict formula if some fields (like OT) are missing from 'data'.
            const keys = Object.keys(data);
            if (keys.length === 1 && data.status) {
                record.status = data.status;
                await record.save();

                await AuditLog.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_records',
                    target_record_id: recordId,
                    action_type: 'UPDATE_STATUS', // Specific action type
                    new_values: { status: data.status }
                });
                return record;
            }

            const periodStatus = record.payroll_period_id.status;
            // Relaxed check: Allow edits even if period is PAID, if we are just toggling status or fixing data.
            // if (periodStatus === 'PAID') throw new Error('Cannot edit a PAID payslip');

            // 2. Recalculate
            const base = record.base_salary;
            const currentAdds = record.total_additions;
            const currentDeds = record.total_deductions;

            // STRICT RULE: total_additions must be 0 for Net Pay.
            // Ignore valid data.total_additions if it's passed.
            const newAdds = 0;
            const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
            const newNet = base + newAdds - newDeds;

            if (newNet < 0) {
                // Warn but allow
                console.warn(`[Payroll] Negative Net Pay for record ${recordId}: ${newNet}`);
            }


            const oldRecord = record.toObject();

            // 3. Update Fields
            record.total_additions = newAdds;
            record.total_deductions = newDeds;
            record.net_pay = newNet;

            // Allow Status Update (e.g. Mark as Paid individually)
            if (data.status) {
                record.status = data.status;
                // LOAN DEDUCTION LOGIC REMOVED
            }

            await record.save();

            // 4. Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE',
                old_values: oldRecord,
                new_values: record
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Helper: Get Effective Salary based on Period Start Date
     * - Looks at History.
     * - Finds the latest record where effective_date <= periodStartDate.
     * - Fallback to current base/per_day if no history found (migration safety).
     */
    public static getEffectiveSalary(
        emp: IEmployee | (Partial<IEmployee> & { salary_history?: ISalaryHistoryEntry[]; per_day_salary?: number; base_salary?: number }),
        periodStartDate: Date | string
    ): number {
        const pDate = new Date(periodStartDate);

        // Safety: If no history, use current
        if (!emp.salary_history || emp.salary_history.length === 0) {
            return emp.per_day_salary || emp.base_salary || 0;
        }

        // 1. Check for Specific Date Range Match (High Priority)
        // Used for "Week 44-50" overrides
        const rangeMatch = emp.salary_history.find((rec: ISalaryHistoryEntry) => {
            if (!rec.effective_date || !rec.end_date) return false;
            const start = new Date(rec.effective_date);
            const end = new Date(rec.end_date);
            // Check inclusive range
            return pDate >= start && pDate <= end;
        });

        if (rangeMatch) {
            return rangeMatch.amount;
        }

        // 2. Standard Logic (Descending Effective Date)
        // Sort history descending by effective date
        const sorted = [...emp.salary_history].sort((a: ISalaryHistoryEntry, b: ISalaryHistoryEntry) =>
            new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime()
        );

        const match = sorted.find((rec: ISalaryHistoryEntry) => {
            const startDate = new Date(rec.effective_date);
            // If it has an end_date, and our pDate is AFTER it, this record is EXPIRED.
            if (rec.end_date && pDate > new Date(rec.end_date)) return false;

            return startDate <= pDate;
        });

        if (match) {
            return match.amount;
        }

        // If all history is in future or expired?
        // Fallback to current base/per_day if no history found (migration safety).
        return emp.per_day_salary || emp.base_salary || 0;
    }

    /**
     * Synchronize a live clock punch (IN or OUT) from Kiosk or Biometric into PayrollRecord.timesheet
     * and immediately update cumulative bonus and present day totals in real time.
     */
    static async syncPunchToTimesheet(employeeId: string, punchType: 'IN' | 'OUT', punchTimestamp: Date) {
        try {
            const istTime = new Date(punchTimestamp.getTime() + (5.5 * 3600 * 1000));
            const dateStr = istTime.toISOString().split('T')[0];
            const hours = String(istTime.getUTCHours()).padStart(2, '0');
            const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${mins}`;

            // Find all payroll records for this employee
            const records = await PayrollRecord.find({ employee_id: employeeId }).populate('payroll_period_id');
            for (const rec of records) {
                const period = rec.payroll_period_id as any;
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
            console.error('[PayrollService.syncPunchToTimesheet] Error syncing punch:', e);
        }
    }

    /**
     * Synchronize a deleted or edited clock punch into PayrollRecord.timesheet
     * by querying the actual remaining punches from Attendance collection for that day.
     */
    static async syncDeletePunchFromTimesheet(employeeId: string, punchType: 'IN' | 'OUT', punchTimestamp: Date) {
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
            console.error('[PayrollService.syncDeletePunchFromTimesheet] Error syncing punch deletion:', e);
        }
    }



    /**
     * Save Timesheet Data
     * - Updates timesheet array AND calculated totals from SERVER SIDE Logic
     */
    static async saveTimesheet(
        actorId: string,
        recordId: string,
        data: {
            timesheet: ITimesheetEntry[];
            advance_entries?: IAdvanceEntry[];
            loan_emi_amount?: number;
            stats?: Record<string, unknown>;
            manual_additions?: number;
            manual_deductions?: number;
            manual_reason?: string;
        }
    ) {
        try {
            const record = await PayrollRecord.findById(recordId).populate<{ payroll_period_id: IPayrollPeriod }>({
                path: 'payroll_period_id',
            });

            if (!record) throw new Error('Payslip not found');
            if (record.payroll_period_id.status === 'PAID') throw new Error('Cannot edit timesheet for PAID period');

            // Fetch Employee to get Rate Rules
            const emp = await Employee.findById(record.employee_id);
            if (!emp) throw new Error('Employee profile not found');

            // --- SALARY HISTORY RESOLUTION ---
            // Use Period Start Date to determine effective salary
            const periodStartDate = record.payroll_period_id.start_date;

            // Pass period start date to rate calculator
            const hourlyRate = this.getHourlyRate(emp, periodStartDate);

            // Recalculate Totals based on Timesheet
            let totalAdditions = 0; // Keeping as 0 for now unless we sum allowances
            let totalDeductions = 0; // Keeping as 0 unless loan/advance logic
            let baseParams = 0;
            let normalEarnings = 0;
            let otEarnings = 0;

            const processedTimesheet = await Promise.all(data.timesheet.map(async (day: ITimesheetEntry) => {
                const stats = this.calculateDailyEarnings(emp, day, hourlyRate);

                // Sync Attendance collection for Single Source of Truth across Web & Mobile
                try {
                    const [y, m, d] = day.date.split('-').map(Number);
                    const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
                    const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

                    if (!day.startTime && !day.endTime && !day.travelStartTime && !day.otStartTime) {
                        await Attendance.deleteMany({
                            employeeId: record.employee_id,
                            timestamp: { $gte: startOfDay, $lte: endOfDay }
                        });
                    } else {
                        // Sync IN punch
                        if (day.startTime) {
                            const [inH, inM] = day.startTime.split(':').map(Number);
                            const inTimestamp = new Date(Date.UTC(y, m - 1, d, inH, inM, 0) - (5.5 * 3600 * 1000));

                            const existingIn = await Attendance.findOne({
                                employeeId: record.employee_id,
                                type: 'IN',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });

                            if (existingIn) {
                                existingIn.timestamp = inTimestamp;
                                existingIn.source = 'WEB';
                                await existingIn.save();
                            } else {
                                await Attendance.create({
                                    employeeId: record.employee_id,
                                    type: 'IN',
                                    timestamp: inTimestamp,
                                    source: 'WEB'
                                });
                            }
                        } else {
                            await Attendance.deleteMany({
                                employeeId: record.employee_id,
                                type: 'IN',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });
                        }

                        // Sync OUT punch
                        if (day.endTime) {
                            const [outH, outM] = day.endTime.split(':').map(Number);
                            const outTimestamp = new Date(Date.UTC(y, m - 1, d, outH, outM, 0) - (5.5 * 3600 * 1000));

                            const existingOut = await Attendance.findOne({
                                employeeId: record.employee_id,
                                type: 'OUT',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });

                            if (existingOut) {
                                existingOut.timestamp = outTimestamp;
                                existingOut.source = 'WEB';
                                await existingOut.save();
                            } else {
                                await Attendance.create({
                                    employeeId: record.employee_id,
                                    type: 'OUT',
                                    timestamp: outTimestamp,
                                    source: 'WEB'
                                });
                            }
                        } else {
                            await Attendance.deleteMany({
                                employeeId: record.employee_id,
                                type: 'OUT',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });
                        }
                    }
                } catch (e) {
                    console.error('Failed to sync Attendance collection from timesheet:', e);
                }

                // Update day record with server-calculated values
                const newDay = {
                    ...day,
                    normalHours: stats.normalHours,
                    otHours: stats.otHours,
                    dailyEarnings: stats.earnings
                };

                normalEarnings += (stats.earnings - (stats.otHours * hourlyRate * 1.5)); // Approx split
                baseParams += stats.earnings; // Total Daily Earnings (Base + OT) for this day

                return newDay;
            }));

            // Note: In this system, "base_salary" in record usually tracks the ACCUMULATED earnings from daily shifts if per-day/hourly.
            // Or if Fixed Monthly, it might differ. But User requested "Per-Day Salary ... must be calculated strictly".

            const totalEarnings = baseParams;

            // Update Fields
            record.timesheet = processedTimesheet;
            record.base_salary = totalEarnings; // Set Base Salary to calculated earnings

            // Preserve manual additions/deductions if they existed, or reset?
            // User said "Manual deductions... Use approved timesheets only".
            // We will trust the passed-in additions/deductions if they are separate, but here we only see timesheet.
            // We'll keep existing additions/deductions unless overwritten by logic?
            // Actually, `salary-utils.ts` in frontend was doing `calculatePayrollTotals`.
            // We should ideally replicate that whole aggregation here.

            // For now, let's stick to updating the Earnings based on Timesheet.
            // We need to re-calculate Net Pay.

            // Advances
            let advanceTotal = 0;
            let finalAdvanceEntries: IAdvanceEntry[] = [];

            // 1. Get Previous Period Carryforward (Server Authority) - REMOVED

            // 2. Merge with User provided advances (if any) or existing non-carryforward ones
            if (data.advance_entries) {
                // Filter out any client-sent carryforward to avoid tampering if it was sent
                const userEntries = data.advance_entries.filter((e: IAdvanceEntry) => e.id !== 'carryforward_prev_period');
                finalAdvanceEntries = [...finalAdvanceEntries, ...userEntries];
            } else if (record.advance_entries && record.advance_entries.length > 0) {
                // Keep existing entries
                const existingUserEntries = record.advance_entries.filter((e: IAdvanceEntry) => e.id !== 'carryforward_prev_period');
                finalAdvanceEntries = [...finalAdvanceEntries, ...existingUserEntries];
            }

            record.advance_entries = finalAdvanceEntries;
            advanceTotal = finalAdvanceEntries.reduce((sum: number, entry: IAdvanceEntry) => sum + Math.max(0, Number(entry.amount) || 0), 0);
            totalDeductions += advanceTotal;


            // Loan EMI / Deduction This Period (SERVER SIDE AUTHORITY)
            // IGNORE data.loan_emi_amount from frontend to prevent client-side manipulation
            const startDate = record.payroll_period_id.start_date;
            const endDate = record.payroll_period_id.end_date;

            const ledger = await LoanService.getOrInitLedger(record.employee_id.toString(), startDate, endDate);
            const loanEmiAmount = ledger ? ledger.deductionAmount : 0;

            if (data.loan_emi_amount !== undefined && data.loan_emi_amount !== loanEmiAmount) {
                console.warn(`[Payroll Security] Mismatch in Loan EMI for Emp ${record.employee_id}. Frontend: ${data.loan_emi_amount}, Backend: ${loanEmiAmount}. Using Backend.`);
            }

            // NEW STRICT RULE: 
            // Deduction This Period reduces BASIC SALARY ONLY. 
            // It is NOT a generic deduction.

            const deductionThisPeriod = loanEmiAmount;

            // 1. Calculate Split (Base vs OT)
            // Note: processedTimesheet contains total earnings (Base+OT). We need to derive them.
            // But we already summed `normalEarnings` and `otEarnings` during the loop above.
            // normalEarnings = sum of (normalHours * rate)
            // otEarnings = sum of (otHours * rate * (Number(process.env.GLOBAL_MULTIPLIER) || 1.5))
            // Wait, logic was: normalEarnings += (stats.earnings - (stats.otHours * hourlyRate * 1.5));
            // Let's refine the loop variables first to be cleaner?
            // Actually, we can just re-sum here for clarity.

            let totalBasicPay = 0;
            let totalOTPay = 0;

            processedTimesheet.forEach((day: ITimesheetEntry) => {
                const nHours = day.normalHours || 0;
                const oHours = day.otHours || 0;
                totalBasicPay += nHours * hourlyRate;
                totalOTPay += oHours * (hourlyRate * 1.5);
            });

            const originalBasic = totalBasicPay;
            const adjustedBasic = Math.max(0, originalBasic - deductionThisPeriod);

            // 2. Gross = Adjusted Basic + OT
            const grossPay = adjustedBasic + totalOTPay;

            // 3. Net = Gross + Allowances - Advances
            // (Total Deductions now only includes Advances + Others, NOT Loan)

            record.loan_emi_amount = loanEmiAmount;
            record.deduction_this_period = deductionThisPeriod;

            record.base_salary = originalBasic;
            record.adjusted_base_salary = adjustedBasic;

            // Update total_deductions to EXCLUDE loan_emi_amount because it's already subtracted from Basic
            // But we keep it in the record for reference? No, double counting risk.
            // Let's rely on `total_deductions` being strictly "Other Deductions" (Advance + Manual).
            // Advances were calculated above into `totalDeductions`.
            // We must RESET `totalDeductions` to just advances if we had added loan before.
            // In the code above: `let totalDeductions = 0; ... totalDeductions += advanceTotal;`
            // So `totalDeductions` currently only has advances (and maybe manual from previous logic? No, we reset it).

            // Persist manual adjustments from frontend payload (or keep existing)
            record.manual_additions = data.manual_additions ?? record.manual_additions ?? 0;
            record.manual_deductions = data.manual_deductions ?? record.manual_deductions ?? 0;
            record.manual_reason = data.manual_reason ?? record.manual_reason ?? '';

            // 5. Update Status & Totals
            // Net Pay = (Additions - Deductions) - Advance - Loan Deduction
            // Additions: Manual Only (Bonus Removed)
            const finalAdditions = (record.manual_additions || 0);

            // Deductions: Manual + Advance
            let finalDeductions = (record.manual_deductions || 0) + advanceTotal;

            // --- 6. HANDLE NEGATIVE NET PAY CARRY FORWARD ---
            // Requirement: "Employee never sees negative payout".
            // If Net Pay is negative, Convert to Carry Forward.

            // Calculate "Real" Net Pay: (Basic + OT + Manual Additions) - (Loan Deduction + Advances + Manual Deductions)
            const realNetPay = Math.round((originalBasic + totalOTPay + finalAdditions) - (deductionThisPeriod + finalDeductions));

            // Logic Changed: We no longer carry forward. Net Pay can be negative or just negative
            // If requirement is "Employee never sees negative payout" but we removed "Previous Balance" function?
            // "remove the previous balance function... remove the code as well... everything will work fine."
            // Assuming we just show negative net pay now? Or 0?
            // Usually if we remove carry forward, we just let net pay be whatever it is.
            // But if it's negative, it means they owe money.

            const displayNetPay = realNetPay;
            // Removed carryForwardBalance logic.

            record.timesheet = processedTimesheet;
            record.total_additions = finalAdditions;
            record.total_deductions = finalDeductions;
            record.net_pay = displayNetPay;
            // record.carry_forward_balance = carryForwardBalance; // REMOVED

            // Update Employee Model with the LATEST status - REMOVED updating carry_forward_balance

            // Auto-lock if period locked? (Handled by controller usually, or status check at top)
            record.status = (record.status === 'PAID') ? 'PAID' : 'DRAFT';
            // Using 'DRAFT' as default if not PAID.

            // ===== CUMULATIVE YEARLY BONUS CALCULATION =====
            // Calculated through single source of truth BonusService
            const bonusStats = await BonusService.calculateBonusForRecord(
                record.employee_id.toString(),
                record.payroll_period_id.start_date,
                processedTimesheet,
                record.base_salary || 0
            );

            record.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
            record.bonus_amount_till_date = bonusStats.bonusAmountTillDate;
            // ===== END BONUS CALCULATION =====

            await record.save();

            // Cascade update any subsequent periods for this employee to prevent stale cumulative totals
            await BonusService.cascadeRecalculateSubsequentPeriods(
                record.employee_id.toString(),
                record.payroll_period_id.start_date
            );

            // Audit
            // (Forced Update Trigger)
                        // console.log cleared
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE_TIMESHEET',
                new_values: { net_pay: record.net_pay, base: record.base_salary }
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Helper: Calculate Hourly Rate based on specific logic
     * - Fixed Salary: Salary / 26 days / (Shift Hours - Break Hours)
     * - Per Day: Per Day Amount / (Shift Hours - Break Hours)
     */
    /**
     * Helper: Calculate Hourly Rate based on specific logic
     * - Fixed Salary: Salary / 26 days / (Shift Hours - Break Hours)
     * - Per Day: Per Day Amount / (Shift Hours - Break Hours)
     * - USES EFFECTIVE SALARY from HISTORY
     */
    private static getHourlyRate(
        emp: IEmployee | (Partial<IEmployee> & { shift_start_time?: string; shift_end_time?: string; break_time?: number; per_day_salary?: number; base_salary?: number; salary_history?: ISalaryHistoryEntry[] }),
        periodStartDate?: Date | string
    ): number {
        // 1. Determine Shift Duration (Hours)
        let hoursPerDay = 8; // Default fallback

        if (emp.shift_start_time && emp.shift_end_time) {
            const start = this.timeToDecimal(emp.shift_start_time);
            let end = this.timeToDecimal(emp.shift_end_time);
            if (end < start) end += 24; // Cross midnight

            const grossDuration = end - start;
            const breakHours = (emp.break_time || 60) / 60;

            hoursPerDay = Math.max(0, grossDuration - breakHours);
        }

        if (hoursPerDay === 0) return 0;

        // 2. Resolve Effective Salary Amount
        const effectiveSalary = periodStartDate
            ? this.getEffectiveSalary(emp, periodStartDate)
            : (emp.per_day_salary || emp.base_salary || 0); // Fallback if no date provided (e.g. general view)

        // 3. Calculate Rate
        // Note: We need to know if it is per-day or fixed.
        // For now, checks if per_day field exists on root to guess type?
        // Or we assume effectiveSalary IS the amount intended.
        // If the original logic prioritized per_day_salary over base_salary:
        // We should ideally store "type" in history too.
        // MVP: Assume if `per_day_salary` is set on profile, it's per-day type.

        if (emp.per_day_salary) {
            return effectiveSalary / hoursPerDay;
        } else if (emp.base_salary) {
            // Assume 26 working days for monthly salary
            return (effectiveSalary / 26) / hoursPerDay;
        }

        // Fallback: If we can't distinguish type from history yet (we just added amount),
        // we assume the 'effectiveSalary' replaces whatever amount source was used.
        // If emp has per_day_salary, effectiveSalary replaces IT.
        // If emp has base_salary, effectiveSalary replaces IT.

        // Refined Logic specific to current schema:
        // The history amount is "The Salary".
        // If the employee is configured as "Per Day" (has per_day_salary > 0), treat history as Per Day.
        // If "Fixed" (base_salary > 0), treat history as Fixed.

        if ((emp.per_day_salary || 0) > 0) {
            return effectiveSalary / hoursPerDay;
        }

        return (effectiveSalary / 26) / hoursPerDay;
    }

    private static timeToDecimal(time: string): number {
        if (!time) return 0;
        // Normalize: remove space, lowercase
        const clean = time.toLowerCase().trim();
        let [hStr, mStr] = clean.split(':');

        // Handle AM/PM
        let offset = 0;
        if (mStr && mStr.includes('pm')) {
            offset = 12;
            mStr = mStr.replace('pm', '');
        } else if (mStr && mStr.includes('am')) {
            mStr = mStr.replace('am', '');
        } else if (hStr.includes('pm')) {
            // Case like "6pm"
            offset = 12;
            hStr = hStr.replace('pm', '');
        }

        let h = Number(hStr);
        const m = Number(mStr) || 0;

        if (offset === 12 && h < 12) h += 12;
        if (clean.includes('am') && h === 12) h = 0; // 12 AM is 0

        return h + m / 60;
    }

    public static calculateDailyEarnings(
        emp: IEmployee | (Partial<IEmployee> & { per_day_salary?: number; base_salary?: number }),
        dayRecord: ITimesheetEntry,
        hourlyRate: number
    ) {
        // Default to Regular if not specified
        const regularStart = dayRecord.startTime;
        const regularEnd = dayRecord.endTime;

        // Travel Times
        const travelStart = dayRecord.travelStartTime;
        const travelEnd = dayRecord.travelEndTime;

        // Overtime Times (Explicit)
        const otStart = dayRecord.otStartTime;
        const otEnd = dayRecord.otEndTime;

        if (!regularStart && !travelStart && !otStart) {
            return { normalHours: 0, otHours: 0, earnings: 0 };
        }

        const breakMinutes = (dayRecord.breakMinutes !== undefined && dayRecord.breakMinutes !== null)
            ? dayRecord.breakMinutes
            : (emp.break_time || 60);

        // --- 1. Calculate REGULAR Hours ---
        let regularHours = 0;
        if (regularStart && regularEnd) {
            const rStart = this.timeToDecimal(regularStart);
            let rEnd = this.timeToDecimal(regularEnd);
            if (rEnd < rStart) rEnd += 24;

            const grossRegular = rEnd - rStart;
            const breakHours = breakMinutes / 60;
            regularHours = Math.max(0, grossRegular - breakHours);
        }

        // --- 2. Calculate TRAVEL Hours (1x Rate) ---
        let travelHours = 0;
        if (travelStart && travelEnd) {
            const tStart = this.timeToDecimal(travelStart);
            let tEnd = this.timeToDecimal(travelEnd);
            if (tEnd < tStart) tEnd += 24;

            // Travel is usually continuous, no break deduction by default unless specified
            travelHours = Math.max(0, tEnd - tStart);
        }

        // --- 3. Calculate OVERTIME Hours (1.5x Rate) ---
        let otHours = 0;
        if (otStart && otEnd) {
            const oStart = this.timeToDecimal(otStart);
            let oEnd = this.timeToDecimal(otEnd);
            if (oEnd < oStart) oEnd += 24;

            // OT is pure work, no break deduction
            otHours = Math.max(0, oEnd - oStart);
        }

        // --- 4. Totals ---
        // Normal Hours = Regular + Travel
        const normalHours = regularHours + travelHours;

        // Overtime Hours = Explicit OT Input

        const normalPay = normalHours * hourlyRate;
        const overtimePay = otHours * (hourlyRate * 1.5);

        return {
            normalHours: Number(normalHours.toFixed(2)),
            otHours: Number(otHours.toFixed(2)),
            earnings: Number((normalPay + overtimePay).toFixed(2))
        };
    }

    /**
     * Ensure Record Exists (Fast, Single Employee)
     */
    static async ensureRecord(actorId: string, periodId: string, employeeId: string) {
        try {
            const emp = await Employee.findById(employeeId);
            if (!emp) throw new Error('Employee not found');

            const currentPeriod = await PayrollPeriod.findById(periodId);
            if (!currentPeriod) throw new Error('Period not found');

            // --- LEDGER CHAINING LOGIC - REMOVED ---
            // -----------------------------


            // Find existing
            let record = await PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });

            if (record) {
                return record;
            }

            // Create if missing
            record = await PayrollRecord.create({
                payroll_period_id: periodId,
                employee_id: employeeId,
                base_salary: emp.base_salary || 0,
                total_additions: 0,
                total_deductions: 0,
                net_pay: emp.base_salary || 0,
                status: 'DRAFT',
                timesheet: []
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - UPDATES Employee Loan Balances (DIFF-BASED / IDEMPOTENT)
     * - SAFE TO RE-RUN
     */
    static async finalizeRun(actorId: string, periodId: string) {
        try {
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Period not found');

            // Allow Re-Finalizing to process missed stuff (Idempotent)
            // if (period.status === 'PAID') throw new Error('Already PAID');

            // 1. Lock Period (Safe to set again)
            period.status = 'PAID';
            await period.save();

            // 2. Process Records - Removed Loan Logic
            const records = await PayrollRecord.find({ payroll_period_id: periodId });

            for (const record of records) {
                if (record.status !== 'PAID') {
                    record.status = 'PAID';
                    await record.save();
                }
            }

            // 3. Lock Records (Batch update for status safety, though loop handled it)
            await PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });

            // 4. Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: periodId,
                action_type: 'FINALIZE_PAID'
            });

            return { success: true, message: 'Payroll Finalized' };
        } catch (error) {
            throw error;
        }
    }

    static async getPeriods() {
        return await PayrollPeriod.find().sort({ start_date: -1 });
    }

    static async getPayslips(periodId: string) {
        const records = await PayrollRecord.find({ payroll_period_id: periodId })
            .populate<{ employee_id: IEmployee & { user_id?: { email: string; status: string } } }>({
                path: 'employee_id',
                populate: { path: 'user_id', select: 'email status' }
            })
            .sort({ 'employee_id.first_name': 1 });

        // Transform to flat structure for frontend
        return records.map((rec) => {
            const emp = rec.employee_id;
            return {
                ...rec.toObject(),
                first_name: emp?.first_name,
                last_name: emp?.last_name,
                job_title: emp?.job_title,
                department: emp?.department,
                employee_status: emp?.user_id?.status,
                email: emp?.user_id?.email,
                employee_id: emp?._id
            };
        });
    }

    /**
     * Get Dashboard Statistics (Optimized)
     * - Est. Cost (Unpaid Obligations) - Uses Stored Net Pay (Source of Truth)
     * - Attendance Summary (Today)
     * - Bonus Program (Total Earned This Period) - Uses Stored Additions (Source of Truth)
     */
    static async getDashboardStats() {
        try {
            // 1. Find the Period that CONTAINS TODAY (not just the most recent by start_date)
            const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const todayDate = new Date(todayStr);

            // Find period where today falls within start_date and end_date
            let currentPeriod = await PayrollPeriod.findOne({
                start_date: { $lte: todayDate },
                end_date: { $gte: todayDate }
            }).lean();

            if (!currentPeriod) {
                const activeEmployees = await Employee.find({ deleted_at: null, status: { $nin: ['RESIGNED', 'TERMINATED'] } })
                    .select('_id first_name last_name job_title profile_picture date_of_birth mobile_number')
                    .lean();

                const attendanceDetails = activeEmployees.map((emp) => ({
                    id: emp._id,
                    name: `${emp.first_name} ${emp.last_name}`,
                    role: emp.job_title,
                    status: 'Absent',
                    punchIn: '-',
                    punchOut: '-',
                    profile_picture: emp.profile_picture || '',
                    date_of_birth: emp.date_of_birth,
                    mobile_number: emp.mobile_number
                }));

                return {
                    totalSalary: 0,
                    needToPay: 0,
                    totalBonus: 0,
                    attendance: {
                        present: 0,
                        absent: activeEmployees.length,
                        total: activeEmployees.length,
                        details: attendanceDetails
                    }
                };
            }

            // 2. Run queries
            const [allEmployees, currentRecords] = await Promise.all([
                // Employees (only needed fields, excluding separated employees)
                Employee.find({ deleted_at: null, status: { $nin: ['RESIGNED', 'TERMINATED'] } })
                    .select('_id first_name last_name job_title profile_picture date_of_birth mobile_number')
                    .lean(),
                // Payroll records with all necessary fields for calculation
                PayrollRecord.find({ payroll_period_id: currentPeriod._id })
                    .select('employee_id timesheet net_pay status bonus_amount_till_date total_present_days_till_date')
                    .lean()
            ]);

            // Set of active, non-deleted employee IDs (Single Source of Truth)
            const activeEmpIdSet = new Set(allEmployees.map((e) => e._id.toString()));

            // Previous bonus stats fallback map in case records in a new period are not yet saved
            const prevBonusStatsMap = await BonusService.getPreviousBonusStatsMap(currentPeriod.start_date);

            // 3. Calculate Stats in Memory (Fix for Uninitialized Net Pay)
            let needToPay = 0;
            let totalSalary = 0;
            let totalBonus = 0;

            const recordMap = new Map<string, typeof currentRecords[0]>();

            // Build calculations strictly from active employee records
            currentRecords.forEach((r) => {
                const empId = r.employee_id.toString();
                if (!activeEmpIdSet.has(empId)) {
                    // Skip soft-deleted or resigned employees
                    return;
                }

                recordMap.set(empId, r);

                // Check if timesheet has activity
                const hasWork = r.timesheet && (r.timesheet as ITimesheetEntry[]).some((day: ITimesheetEntry) => day.startTime && day.startTime.trim() !== '');

                // Bonus amount: use stored amount, or fallback to accrued previous bonus if unsaved
                let empBonus = r.bonus_amount_till_date || 0;
                if (!hasWork && empBonus === 0 && prevBonusStatsMap[empId]) {
                    empBonus = prevBonusStatsMap[empId].amount;
                }
                totalBonus += empBonus;

                if (hasWork) {
                    // User Request: Only count positive amounts (don't subtract negative pay from totals)
                    const pay = Math.max(0, r.net_pay || 0);

                    // Total Salary (Accumulated Cost)
                    totalSalary += pay;

                    // Need To Pay (Unpaid Liabilities)
                    if (r.status !== 'PAID') {
                        needToPay += pay;
                    }
                }
            });

            // 4. Build attendance details
            let presentCount = 0;
            const attendanceDetails: Array<{
                id: unknown;
                name: string;
                role?: string;
                status: string;
                punchIn: string;
                punchOut: string;
                profile_picture: string;
                date_of_birth?: Date;
                mobile_number?: string;
            }> = [];

            for (const emp of allEmployees) {
                const empId = emp._id.toString();
                const record = recordMap.get(empId);
                const dayEntry = (record?.timesheet as ITimesheetEntry[] | undefined)?.find((t: ITimesheetEntry) => t.date === todayStr);
                const isPresent = !!(dayEntry && dayEntry.startTime);

                if (isPresent) presentCount++;

                attendanceDetails.push({
                    id: emp._id,
                    name: `${emp.first_name} ${emp.last_name}`,
                    role: emp.job_title,
                    status: isPresent ? 'Present' : 'Absent',
                    punchIn: isPresent ? dayEntry.startTime : '-',
                    punchOut: isPresent ? dayEntry.endTime : '-',
                    profile_picture: emp.profile_picture || '',
                    date_of_birth: emp.date_of_birth,
                    mobile_number: emp.mobile_number
                });
            }

            // Sort: Present first
            attendanceDetails.sort((a, b) => (a.status === 'Present' ? -1 : 1));

            return {
                needToPay: Math.round(needToPay),
                totalSalary: Math.round(totalSalary),
                totalBonus: Math.round(totalBonus),
                attendance: {
                    present: presentCount,
                    absent: Math.max(0, allEmployees.length - presentCount),
                    total: allEmployees.length,
                    details: attendanceDetails
                }
            };

        } catch (error) {
            console.error("Dashboard Stats Error:", error);
            throw error;
        }
    }

    /**
     * Get Draft Payroll Stats (Estimated)
     */
    static async getPayrollDraft() {
        const employees = await Employee.find({ deleted_at: null });
        const count = employees.length;

        if (count === 0) {
            const date = new Date();
            return {
                month: date.toLocaleString('default', { month: 'long', year: 'numeric' }),
                employees: 0,
                total: 0
            };
        }

        const total = employees.reduce((sum, emp) => sum + (emp.base_salary || 0), 0);

        // Format Month: "January 2026"
        const date = new Date();
        const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });

        return {
            month,
            employees: count,
            total
        };
    }
    /**
     * Get Optimized Employee List for Payroll (No Images/History)
     */
    static async getPayrollEmployees(periodStartDate?: string) {
        // Select specific fields for lightweight response + salary_history for effective rate calculation
        const employees = await Employee.find({ deleted_at: null })
            .select('first_name last_name job_title department status shift_start_time shift_end_time per_day_salary base_salary break_time user_id loan_weekly_deduction loan_active loan_balance_amount mobile_number sequence salary_history')
            .populate('user_id', 'email status')
            .sort({ sequence: 1, first_name: 1 });

        return employees.map((emp) => {
            // Calculate effective salary if period is provided
            let effectivePerDaySalary = emp.per_day_salary;
            if (periodStartDate) {
                effectivePerDaySalary = this.getEffectiveSalary(emp, periodStartDate);
            }

            const populatedUser = emp.user_id as unknown as { email?: string; status?: string } | undefined;

            return {
                id: emp._id,
                name: `${emp.first_name} ${emp.last_name}`,
                first_name: emp.first_name,
                last_name: emp.last_name,
                job_title: emp.job_title,
                department: emp.department,
                status: populatedUser?.status || 'ACTIVE',
                email: populatedUser?.email,
                mobile_number: emp.mobile_number,
                shift_start_time: emp.shift_start_time,
                shift_end_time: emp.shift_end_time,
                per_day_salary: effectivePerDaySalary, // Uses effective salary!
                base_salary: emp.base_salary,
                break_time: emp.break_time,
                loan_active: emp.loan_active,
                loan_total_amount: emp.loan_total_amount,
                loan_balance_amount: emp.loan_balance_amount,
                loan_weekly_deduction: emp.loan_weekly_deduction,
                sequence: emp.sequence
            };
        });
    }

    /**
     * Get Attendance Logs for a specific period
     * Enhanced: Pre-populates bonus data from previous period for unsaved timesheets
     */
    static async getAttendanceLogs(periodId: string) {
        // Fetch only timesheet and advance entries, mapped by Employee ID
        const records = await PayrollRecord.find({ payroll_period_id: periodId })
            .select('employee_id timesheet advance_entries total_additions total_deductions loan_emi_amount manual_additions manual_deductions net_pay status total_present_days_till_date bonus_amount_till_date');

        // Get current period to find previous period
        const currentPeriod = await PayrollPeriod.findById(periodId);

        // Calculate accurate previous bonus stats from single source of truth BonusService
        const prevBonusStatsMap: Record<string, { days: number; amount: number }> = currentPeriod
            ? await BonusService.getPreviousBonusStatsMap(currentPeriod.start_date)
            : {};

        interface IAttendanceLogRecord {
            recordId: unknown;
            timesheet: ITimesheetEntry[];
            advanceEntries: IAdvanceEntry[];
            loanEmiAmount: number;
            manualAdditions: number;
            manualDeductions: number;
            total_present_days_till_date: number;
            bonus_amount_till_date: number;
            totals: {
                additions: number;
                deductions: number;
                loanEmiAmount: number;
                netPay: number;
                status: string;
            };
            loanOpeningBalance?: number;
            loanClosingBalance?: number;
        }

        // Transform into a Map-like structure or Array for easy frontend consumption
        const logs: Record<string, IAttendanceLogRecord> = {};

        records.forEach((rec) => {
            const empId = rec.employee_id.toString();

            // Check if timesheet has been saved (has any entries with any time)
            const timesheetSaved = (rec.timesheet as ITimesheetEntry[] || []).some((day: ITimesheetEntry) => 
                (day.startTime && day.startTime.trim() !== '') || 
                (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                (day.otStartTime && day.otStartTime.trim() !== '')
            );

            let bonusDays = rec.total_present_days_till_date || 0;
            let bonusAmount = rec.bonus_amount_till_date || 0;

            // If record has no bonus data saved yet, calculate from previous + current timesheet
            if (bonusDays === 0 && bonusAmount === 0 && currentPeriod) {
                const prev = prevBonusStatsMap[empId] || { days: 0, amount: 0 };
                const strategy = BonusService.getStrategyForDate(currentPeriod.start_date);
                const currentPeriodDays = BonusService.countBonusDays(rec.timesheet || [], strategy);
                const currentPeriodBonus = BonusService.calculatePeriodBonus(strategy, currentPeriodDays, rec.base_salary || 0);
                bonusDays = prev.days + currentPeriodDays;
                bonusAmount = prev.amount + currentPeriodBonus;
            }

            logs[empId] = {
                recordId: rec._id,
                timesheet: rec.timesheet || [],
                advanceEntries: rec.advance_entries || [],
                loanEmiAmount: rec.loan_emi_amount || 0,
                manualAdditions: rec.manual_additions || 0,
                manualDeductions: rec.manual_deductions || 0,
                total_present_days_till_date: bonusDays,
                bonus_amount_till_date: bonusAmount,
                totals: {
                    additions: rec.total_additions,
                    deductions: rec.total_deductions,
                    loanEmiAmount: rec.loan_emi_amount || 0,
                    netPay: rec.net_pay,
                    status: rec.status
                }
            };
        });

        // Enrich logs with loan ledger data (opening/closing balance per period)
        if (currentPeriod) {
            const empIds = Object.keys(logs);
            await Promise.all(
                empIds.map(async (empId) => {
                    try {
                        // Only fetch ledger if employee has a loan deduction
                        if (logs[empId].loanEmiAmount > 0) {
                            const ledger = await LoanService.getOrInitLedger(
                                empId,
                                currentPeriod.start_date,
                                currentPeriod.end_date
                            );
                            if (ledger) {
                                logs[empId].loanOpeningBalance = ledger.openingBalance || 0;
                                logs[empId].loanClosingBalance = ledger.closingBalance || 0;
                            }
                        }
                    } catch (err) {
                        console.error(`[getAttendanceLogs] Failed to fetch loan ledger for emp ${empId}:`, err);
                    }
                })
            );
        }

        return logs;
    }


    // getUnpaidObligations removed as per cleanup task

    /**
     * Calculate Final Settlement for Resigned Employee
     */
    static async calculateSettlement(employeeId: string) {
        const employee = await Employee.findById(employeeId);
        if (!employee) throw new Error('Employee not found');
        if (employee.status !== 'RESIGNED') throw new Error('Employee is not resigned');

        const lastWorkingDay = employee.last_working_day || new Date();
        const resignDate = employee.resign_date || new Date();

        // 1. Outstanding Loan
        const outstandingLoan = employee.loan_balance_amount || 0;

        // 2. Unpaid Bonus (Accumulated)
        // Find latest payroll record to get cumulative bonus
        // We need to look at the LAST finalized record or ANY record with bonus data
        const latestRecord = await PayrollRecord.findOne({ employee_id: employeeId })
            .sort({ createdAt: -1 })
            .lean();

        let unpaidBonus = latestRecord?.bonus_amount_till_date || 0;
        if (unpaidBonus === 0) {
            // Fallback: calculate directly from all timesheets within the bonus year
            const bonusStats = await BonusService.calculateBonusForRecord(
                employeeId,
                lastWorkingDay,
                latestRecord?.timesheet || [],
                latestRecord?.base_salary || 0
            );
            unpaidBonus = bonusStats.bonusAmountTillDate;
        }

        // 3. Current Month Salary (Pro-rated Estimate)
        // Find the period covering the Last Working Day
        const lastWorkingDateObj = new Date(lastWorkingDay);
        // Reset time to avoid mismatch
        lastWorkingDateObj.setHours(0, 0, 0, 0);

        const currentPeriod = await PayrollPeriod.findOne({
            start_date: { $lte: lastWorkingDateObj },
            end_date: { $gte: lastWorkingDateObj }
        });

        let currentMonthSalary = 0;

        if (currentPeriod) {
            // Check if this period is already paid?
            if (currentPeriod.status === 'PAID') {
                // If paid, assuming they were included (unlikely for resigned), or already settled.
                // If resigned employee was excluded from run, then they are NOT paid for this period.
                // So we should calculate it.
            }

            // Calculate working days from start of period to LWD
            // Simple approach: Count days inclusive
            const startDate = new Date(currentPeriod.start_date);
            const daysInPeriod = Math.floor((lastWorkingDateObj.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

            // Cap days at month length to be safe, though LWD should be within period
            const effectiveDays = Math.max(0, daysInPeriod);

            // Basic Rate
            const perDay = employee.per_day_salary || 0;
            currentMonthSalary = effectiveDays * perDay;
        }

        // 4. Net Payable
        // Logic: (Unpaid Salary + Bonus) - Loan
        const netPayable = (currentMonthSalary + unpaidBonus) - outstandingLoan;

        return {
            employeeId,
            resignDate,
            lastWorkingDay,
            outstandingLoan,
            unpaidBonus,
            currentMonthSalary,
            netPayable,
            currency: 'INR'
        };
    }
    // ... (existing code)

    /**
     * Get Employee Attendance History (All Time)
     */
    static async getEmployeeAttendanceHistory(employeeId: string) {
        // Fetch all payroll records for this employee
        const records = await PayrollRecord.find({ employee_id: employeeId })
            .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id')
            .sort({ createdAt: -1 }) // Newest first
            .lean();

        const history: Array<{
            date: string;
            period: string;
            clockIn: string;
            clockOut: string;
            duration: string;
            status: string;
            otHours: string;
            dailyEarnings: number;
        }> = [];

        for (const record of records) {
            const period = record.payroll_period_id;
            if (!period) continue;

            if (record.timesheet && Array.isArray(record.timesheet)) {
                (record.timesheet as ITimesheetEntry[]).forEach((day: ITimesheetEntry) => {
                    const totalHours = (day.normalHours || 0) + (day.otHours || 0);
                    // Show if there is any duration or clock-in
                    if (totalHours > 0 || (day.startTime && day.startTime.trim() !== '')) {
                        history.push({
                            date: day.date,
                            period: `${new Date(period.start_date).toLocaleDateString()} - ${new Date(period.end_date).toLocaleDateString()}`,
                            clockIn: day.startTime,
                            clockOut: day.endTime,
                            duration: totalHours.toFixed(2) + ' hrs',
                            status: day.isTravel ? 'Travel' : ((day.otHours || 0) > 0 ? 'OT' : 'Present'),
                            otHours: (day.otHours || 0).toFixed(2) + ' hrs',
                            dailyEarnings: day.dailyEarnings || 0
                        });
                    }
                });
            }
        }

        return history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    /**
     * Get Employee Payslip History (All Time)
     * Returns summary list for Profile View
     */
    static async getEmployeePayslips(employeeId: string) {
        const records = await PayrollRecord.find({ employee_id: employeeId })
            .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id')
            .sort({ createdAt: -1 }) // Newest records first
            .lean();

        return records.map((record) => {
            const period = record.payroll_period_id;
            
            let periodName = 'Unknown Period';
            if (period && period.start_date && period.end_date) {
                const start = new Date(period.start_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
                const end = new Date(period.end_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' });
                periodName = `${start} - ${end}`;
            } else if (record.createdAt) {
                // Fallback to record creation date if period is missing
                const created = new Date(record.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
                periodName = `Record from ${created}`;
            }

            return {
                id: record._id,
                periodName,
                payroll_period_id: period, // Raw period data
                net_pay: record.net_pay,
                total_additions: record.total_additions || 0,
                total_deductions: record.total_deductions || 0,
                total_present_days_till_date: record.total_present_days_till_date || 0,
                bonus_amount_till_date: record.bonus_amount_till_date || 0,
                timesheet: record.timesheet || [],
                status: record.status,
                generatedAt: record.updatedAt || record.createdAt
            };
        });
    }

    /**
     * Get Single Payroll Record by ID (Full Detail for Modal)
     */
    static async getPayrollRecord(recordId: string) {
        const record = await PayrollRecord.findById(recordId)
            .populate('payroll_period_id')
            .populate('employee_id')
            .lean();

        if (!record) throw new Error('Payslip not found');
        return record;
    }
}
