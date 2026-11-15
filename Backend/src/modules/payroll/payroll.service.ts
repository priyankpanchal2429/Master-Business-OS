import { PayrollPeriod, PayrollRecord, IPayrollPeriod, ITimesheetEntry, IAdvanceEntry } from '../../models/Payroll';
import Employee, { IEmployee, ISalaryHistoryEntry } from '../../models/Employee';
import Attendance from '../../models/Attendance';
import AuditLog from '../../models/AuditLog';
import { CreatePeriodDTO, UpdateRecordDTO } from './payroll.types';
import { LoanService } from '../loans/loan.service';
import { BonusService } from './bonus.service';
import { PayrollCalculator, EmployeeSalaryProfile } from './services/payroll.calculator';
import { PayrollPunchService } from './services/payroll.punch.service';
import { PayrollAnalyticsService } from './services/payroll.analytics.service';
import { NotFoundError, BadRequestError } from '../../errors/AppError';
import { runInTransaction } from '../../db/transaction';

export { PayrollCalculator, PayrollPunchService, PayrollAnalyticsService };

/**
 * Orchestrator / Facade Service for the Payroll Domain.
 * Coordinates mutations, periods, timesheets, and delegates domain math,
 * biometric projections, and read analytics to dedicated sub-services.
 */
export class PayrollService {
    // =========================================================================
    // CALCULATION DELEGATION (Pure Math Engine)
    // =========================================================================

    public static getEffectiveSalary(
        emp: EmployeeSalaryProfile,
        periodStartDate: Date | string
    ): number {
        return PayrollCalculator.getEffectiveSalary(emp, periodStartDate);
    }

    public static calculateDailyEarnings(
        emp: EmployeeSalaryProfile,
        dayRecord: ITimesheetEntry,
        hourlyRate: number
    ) {
        return PayrollCalculator.calculateDailyEarnings(emp, dayRecord, hourlyRate);
    }

    public static getHourlyRate(
        emp: EmployeeSalaryProfile,
        periodStartDate?: Date | string
    ): number {
        return PayrollCalculator.getHourlyRate(emp, periodStartDate);
    }

    public static timeToDecimal(time: string): number {
        return PayrollCalculator.timeToDecimal(time);
    }

    public static decimalToTime(decimal: number): string {
        return PayrollCalculator.decimalToTime(decimal);
    }

    // =========================================================================
    // PUNCH SYNCHRONIZATION DELEGATION (Biometric / Kiosk Projections)
    // =========================================================================

    public static async syncPunchToTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date
    ): Promise<void> {
        return PayrollPunchService.syncPunchToTimesheet(employeeId, punchType, punchTimestamp);
    }

    public static async syncDeletePunchFromTimesheet(
        employeeId: string,
        punchType: 'IN' | 'OUT',
        punchTimestamp: Date
    ): Promise<void> {
        return PayrollPunchService.syncDeletePunchFromTimesheet(employeeId, punchType, punchTimestamp);
    }

    // =========================================================================
    // ANALYTICS & QUERY DELEGATION (Read-Only)
    // =========================================================================

    public static async getPeriods() {
        return PayrollAnalyticsService.getPeriods();
    }

    public static async getPayslips(periodId: string) {
        return PayrollAnalyticsService.getPayslips(periodId);
    }

    public static async getDashboardStats() {
        return PayrollAnalyticsService.getDashboardStats();
    }

    public static async getAttendanceLogs(periodId: string) {
        return PayrollAnalyticsService.getAttendanceLogs(periodId);
    }

    public static async getEmployeeAttendanceHistory(employeeId: string) {
        return PayrollAnalyticsService.getEmployeeAttendanceHistory(employeeId);
    }

    public static async getEmployeePayslips(employeeId: string) {
        return PayrollAnalyticsService.getEmployeePayslips(employeeId);
    }

    public static async getPayrollRecord(recordId: string) {
        return PayrollAnalyticsService.getPayrollRecord(recordId);
    }

    // =========================================================================
    // CORE TRANSACTIONAL & MUTATION OPERATIONS
    // =========================================================================

    /**
     * Create a new Payroll Period
     */
    public static async createPeriod(actorId: string, data: CreatePeriodDTO) {
        const period = await PayrollPeriod.create({
            start_date: data.start_date,
            end_date: data.end_date
        });

        await AuditLog.create({
            actor_user_id: actorId,
            target_collection: 'payroll_periods',
            target_record_id: period._id.toString(),
            action_type: 'CREATE',
            new_values: data
        });

        return period;
    }

    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     */
    public static async calculatePayrollRun(actorId: string, periodId: string) {
        return runInTransaction(async (session) => {
            const periodQuery = PayrollPeriod.findById(periodId);
            if (session) periodQuery.session(session);
            const period = await periodQuery;

            if (!period) throw new NotFoundError('Payroll Period not found');
            if (period.status === 'PAID') throw new BadRequestError('Cannot recalculate a PAID period');

            const empQuery = Employee.find({ deleted_at: null, status: { $ne: 'RESIGNED' } });
            if (session) empQuery.session(session);
            const employees = await empQuery;

            if (employees.length === 0) {
                return { message: 'No employees to process', count: 0 };
            }

            for (const emp of employees) {
                const effectiveSalary = PayrollCalculator.getEffectiveSalary(emp, period.start_date);
                const base = effectiveSalary;
                const additions = 0;
                const deductions = 0;
                const advanceEntries: IAdvanceEntry[] = [];
                const net = base + additions - deductions;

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
                    { upsert: true, new: true, session: session || undefined }
                );
            }

            await AuditLog.create([
                {
                    actor_user_id: actorId,
                    target_collection: 'payroll_periods',
                    target_record_id: periodId,
                    action_type: 'CALCULATE_RUN',
                    new_values: { employee_count: employees.length }
                }
            ], session ? { session } : undefined);

            return { message: 'Payroll calculated', count: employees.length };
        });
    }

    /**
     * Update specific Payslip (Adjustments)
     */
    public static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        const record = await PayrollRecord.findById(recordId).populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id');
        if (!record) throw new NotFoundError('Payslip not found');

        const keys = Object.keys(data);
        if (keys.length === 1 && data.status) {
            record.status = data.status;
            await record.save();

            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE_STATUS',
                new_values: { status: data.status }
            });
            return record;
        }

        const base = record.base_salary;
        const currentDeds = record.total_deductions;
        const newAdds = 0;
        const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
        const newNet = base + newAdds - newDeds;

        if (newNet < 0) {
            console.warn(`[Payroll] Negative Net Pay for record ${recordId}: ${newNet}`);
        }

        const oldRecord = record.toObject();
        record.total_additions = newAdds;
        record.total_deductions = newDeds;
        record.net_pay = newNet;

        if (data.status) {
            record.status = data.status;
        }

        await record.save();

        await AuditLog.create({
            actor_user_id: actorId,
            target_collection: 'payroll_records',
            target_record_id: recordId,
            action_type: 'UPDATE',
            old_values: oldRecord,
            new_values: record
        });

        return record;
    }

    /**
     * Save Timesheet Data
     */
    public static async saveTimesheet(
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
        return runInTransaction(async (session) => {
            const recordQuery = PayrollRecord.findById(recordId).populate<{ payroll_period_id: IPayrollPeriod }>({
                path: 'payroll_period_id',
            });
            if (session) recordQuery.session(session);
            const record = await recordQuery;

            if (!record) throw new NotFoundError('Payslip not found');
            if (record.payroll_period_id.status === 'PAID') {
                throw new BadRequestError('Cannot edit timesheet for PAID period');
            }

            const empQuery = Employee.findById(record.employee_id);
            if (session) empQuery.session(session);
            const emp = await empQuery;
            if (!emp) throw new NotFoundError('Employee profile not found');

            const periodStartDate = record.payroll_period_id.start_date;
            const hourlyRate = PayrollCalculator.getHourlyRate(emp, periodStartDate);

            let baseParams = 0;

            const processedTimesheet = await Promise.all(data.timesheet.map(async (day: ITimesheetEntry) => {
                const stats = PayrollCalculator.calculateDailyEarnings(emp, day, hourlyRate);

                // Sync Attendance collection for Single Source of Truth across Web & Mobile
                try {
                    const [y, m, d] = day.date.split('-').map(Number);
                    const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
                    const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

                    if (!day.startTime && !day.endTime && !day.travelStartTime && !day.otStartTime) {
                        await Attendance.deleteMany({
                            employeeId: record.employee_id,
                            timestamp: { $gte: startOfDay, $lte: endOfDay }
                        }, session ? { session } : undefined);
                    } else {
                        if (day.startTime) {
                            const [inH, inM] = day.startTime.split(':').map(Number);
                            const inTimestamp = new Date(Date.UTC(y, m - 1, d, inH, inM, 0) - (5.5 * 3600 * 1000));
                            const existingInQuery = Attendance.findOne({
                                employeeId: record.employee_id,
                                type: 'IN',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });
                            if (session) existingInQuery.session(session);
                            const existingIn = await existingInQuery;

                            if (existingIn) {
                                existingIn.timestamp = inTimestamp;
                                existingIn.source = 'WEB';
                                await existingIn.save(session ? { session } : undefined);
                            } else {
                                await Attendance.create([{
                                    employeeId: record.employee_id,
                                    type: 'IN',
                                    timestamp: inTimestamp,
                                    source: 'WEB'
                                }], session ? { session } : undefined);
                            }
                        } else {
                            await Attendance.deleteMany({
                                employeeId: record.employee_id,
                                type: 'IN',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            }, session ? { session } : undefined);
                        }

                        if (day.endTime) {
                            const [outH, outM] = day.endTime.split(':').map(Number);
                            const outTimestamp = new Date(Date.UTC(y, m - 1, d, outH, outM, 0) - (5.5 * 3600 * 1000));
                            const existingOutQuery = Attendance.findOne({
                                employeeId: record.employee_id,
                                type: 'OUT',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            });
                            if (session) existingOutQuery.session(session);
                            const existingOut = await existingOutQuery;

                            if (existingOut) {
                                existingOut.timestamp = outTimestamp;
                                existingOut.source = 'WEB';
                                await existingOut.save(session ? { session } : undefined);
                            } else {
                                await Attendance.create([{
                                    employeeId: record.employee_id,
                                    type: 'OUT',
                                    timestamp: outTimestamp,
                                    source: 'WEB'
                                }], session ? { session } : undefined);
                            }
                        } else {
                            await Attendance.deleteMany({
                                employeeId: record.employee_id,
                                type: 'OUT',
                                timestamp: { $gte: startOfDay, $lte: endOfDay }
                            }, session ? { session } : undefined);
                        }
                    }
                } catch (e) {
                    console.error('Failed to sync Attendance collection from timesheet:', e);
                }

                const newDay = {
                    ...day,
                    normalHours: stats.normalHours,
                    otHours: stats.otHours,
                    dailyEarnings: stats.earnings
                };

                baseParams += stats.earnings;
                return newDay;
            }));

            record.timesheet = processedTimesheet;
            record.base_salary = baseParams;

            let advanceTotal = 0;
            let finalAdvanceEntries: IAdvanceEntry[] = [];

            if (data.advance_entries) {
                const userEntries = data.advance_entries.filter((e: IAdvanceEntry) => e.id !== 'carryforward_prev_period');
                finalAdvanceEntries = [...finalAdvanceEntries, ...userEntries];
            } else if (record.advance_entries && record.advance_entries.length > 0) {
                const existingUserEntries = record.advance_entries.filter((e: IAdvanceEntry) => e.id !== 'carryforward_prev_period');
                finalAdvanceEntries = [...finalAdvanceEntries, ...existingUserEntries];
            }

            record.advance_entries = finalAdvanceEntries;
            advanceTotal = finalAdvanceEntries.reduce((sum: number, entry: IAdvanceEntry) => sum + Math.max(0, Number(entry.amount) || 0), 0);

            const startDate = record.payroll_period_id.start_date;
            const endDate = record.payroll_period_id.end_date;

            const ledger = await LoanService.getOrInitLedger(record.employee_id.toString(), startDate, endDate);
            const loanEmiAmount = ledger ? ledger.deductionAmount : 0;

            if (data.loan_emi_amount !== undefined && data.loan_emi_amount !== loanEmiAmount) {
                console.warn(`[Payroll Security] Mismatch in Loan EMI for Emp ${record.employee_id}. Frontend: ${data.loan_emi_amount}, Backend: ${loanEmiAmount}. Using Backend.`);
            }

            const deductionThisPeriod = loanEmiAmount;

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

            record.loan_emi_amount = loanEmiAmount;
            record.deduction_this_period = deductionThisPeriod;
            record.base_salary = originalBasic;
            record.adjusted_base_salary = adjustedBasic;

            record.manual_additions = data.manual_additions ?? record.manual_additions ?? 0;
            record.manual_deductions = data.manual_deductions ?? record.manual_deductions ?? 0;
            record.manual_reason = data.manual_reason ?? record.manual_reason ?? '';

            const finalAdditions = (record.manual_additions || 0);
            const finalDeductions = (record.manual_deductions || 0) + advanceTotal;

            const realNetPay = Math.round((originalBasic + totalOTPay + finalAdditions) - (deductionThisPeriod + finalDeductions));

            record.timesheet = processedTimesheet;
            record.total_additions = finalAdditions;
            record.total_deductions = finalDeductions;
            record.net_pay = realNetPay;
            record.status = (record.status === 'PAID') ? 'PAID' : 'DRAFT';

            // Cumulative Bonus Calculation
            const bonusStats = await BonusService.calculateBonusForRecord(
                record.employee_id.toString(),
                record.payroll_period_id.start_date,
                processedTimesheet,
                record.base_salary || 0,
                session
            );

            record.total_present_days_till_date = bonusStats.totalPresentDaysTillDate;
            record.bonus_amount_till_date = bonusStats.bonusAmountTillDate;

            await record.save(session ? { session } : undefined);

            await BonusService.cascadeRecalculateSubsequentPeriods(
                record.employee_id.toString(),
                record.payroll_period_id.start_date,
                session
            );

            await AuditLog.create([{
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE_TIMESHEET',
                new_values: { net_pay: record.net_pay, base: record.base_salary }
            }], session ? { session } : undefined);

            return record;
        });
    }

    /**
     * Ensure Record Exists
     */
    public static async ensureRecord(actorId: string, periodId: string, employeeId: string) {
        const emp = await Employee.findById(employeeId);
        if (!emp) throw new NotFoundError('Employee not found');

        const currentPeriod = await PayrollPeriod.findById(periodId);
        if (!currentPeriod) throw new NotFoundError('Period not found');

        let record = await PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });
        if (record) return record;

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
    }

    /**
     * Finalize Payroll Run
     */
    public static async finalizeRun(actorId: string, periodId: string) {
        return runInTransaction(async (session) => {
            const periodQuery = PayrollPeriod.findById(periodId);
            if (session) periodQuery.session(session);
            const period = await periodQuery;

            if (!period) throw new NotFoundError('Period not found');

            period.status = 'PAID';
            await period.save(session ? { session } : undefined);

            const recordsQuery = PayrollRecord.find({ payroll_period_id: periodId });
            if (session) recordsQuery.session(session);
            const records = await recordsQuery;

            for (const record of records) {
                if (record.status !== 'PAID') {
                    record.status = 'PAID';
                    await record.save(session ? { session } : undefined);
                }
            }

            await PayrollRecord.updateMany(
                { payroll_period_id: periodId },
                { status: 'PAID' },
                session ? { session } : undefined
            );

            await AuditLog.create([{
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: periodId,
                action_type: 'FINALIZE_PAID'
            }], session ? { session } : undefined);

            return { success: true, message: 'Payroll Finalized' };
        });
    }

    /**
     * Get Draft Payroll Stats
     */
    public static async getPayrollDraft() {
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
        const date = new Date();
        const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });

        return {
            month,
            employees: count,
            total
        };
    }

    /**
     * Get Optimized Employee List for Payroll
     */
    public static async getPayrollEmployees(periodStartDate?: string) {
        const employees = await Employee.find({ deleted_at: null })
            .select('first_name last_name job_title department status shift_start_time shift_end_time per_day_salary base_salary break_time user_id loan_weekly_deduction loan_active loan_balance_amount loan_total_amount mobile_number sequence salary_history')
            .populate('user_id', 'email status')
            .sort({ sequence: 1, first_name: 1 })
            .lean();

        return employees.map((emp) => {
            let effectivePerDaySalary = emp.per_day_salary;
            if (periodStartDate) {
                effectivePerDaySalary = PayrollCalculator.getEffectiveSalary(emp, periodStartDate);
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
                per_day_salary: effectivePerDaySalary,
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
     * Calculate Final Settlement for Resigned Employee
     */
    public static async calculateSettlement(employeeId: string) {
        const employee = await Employee.findById(employeeId);
        if (!employee) throw new NotFoundError('Employee not found');
        if (employee.status !== 'RESIGNED') throw new BadRequestError('Employee is not resigned');

        const lastWorkingDay = employee.last_working_day || new Date();
        const resignDate = employee.resign_date || new Date();
        const outstandingLoan = employee.loan_balance_amount || 0;

        const latestRecord = await PayrollRecord.findOne({ employee_id: employeeId })
            .sort({ createdAt: -1 })
            .lean();

        let unpaidBonus = latestRecord?.bonus_amount_till_date || 0;
        if (unpaidBonus === 0) {
            const bonusStats = await BonusService.calculateBonusForRecord(
                employeeId,
                lastWorkingDay,
                latestRecord?.timesheet || [],
                latestRecord?.base_salary || 0
            );
            unpaidBonus = bonusStats.bonusAmountTillDate;
        }

        const lastWorkingDateObj = new Date(lastWorkingDay);
        lastWorkingDateObj.setHours(0, 0, 0, 0);

        const currentPeriod = await PayrollPeriod.findOne({
            start_date: { $lte: lastWorkingDateObj },
            end_date: { $gte: lastWorkingDateObj }
        });

        let currentMonthSalary = 0;

        if (currentPeriod) {
            const startDate = new Date(currentPeriod.start_date);
            const daysInPeriod = Math.floor((lastWorkingDateObj.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
            const effectiveDays = Math.max(0, daysInPeriod);
            const perDay = employee.per_day_salary || 0;
            currentMonthSalary = effectiveDays * perDay;
        }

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
}
