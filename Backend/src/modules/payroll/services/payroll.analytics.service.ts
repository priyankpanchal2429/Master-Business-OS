import { PayrollPeriod, PayrollRecord, IPayrollPeriod, ITimesheetEntry, IAdvanceEntry } from '../../../models/Payroll';
import Employee, { IEmployee } from '../../../models/Employee';
import { BonusService } from '../bonus.service';
import { LoanService } from '../../loans/loan.service';
import { LoanLedger } from '../../../models/Loan';
import { NotFoundError } from '../../../errors/AppError';

export interface IAttendanceLogRecord {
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

/**
 * Service dedicated to read-only payroll queries, analytics, and reporting aggregations.
 * Completely decoupled from write mutations and transaction flows.
 */
export class PayrollAnalyticsService {
    /**
     * Get all payroll periods sorted newest first
     */
    public static async getPeriods() {
        return await PayrollPeriod.find().sort({ start_date: -1 }).lean();
    }

    /**
     * Get payslips for a given period transformed for frontend consumption
     */
    public static async getPayslips(periodId: string) {
        const records = await PayrollRecord.find({ payroll_period_id: periodId })
            .populate<{ employee_id: IEmployee & { user_id?: { email: string; status: string } } }>({
                path: 'employee_id',
                populate: { path: 'user_id', select: 'email status' }
            })
            .sort({ 'employee_id.first_name': 1 });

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
     * - Bonus Program (Total Earned This Period)
     */
    public static async getDashboardStats() {
        try {
            const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const todayDate = new Date(todayStr);

            const currentPeriod = await PayrollPeriod.findOne({
                start_date: { $lte: todayDate },
                end_date: { $gte: todayDate }
            }).lean();

            if (!currentPeriod) {
                const activeEmployees = await Employee.find({ deleted_at: null, status: { $nin: ['RESIGNED', 'TERMINATED'] } })
                    .select('_id first_name last_name job_title profile_picture date_of_birth mobile_number')
                    .lean();

                const attendanceDetails = activeEmployees.map((emp: any) => ({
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

            const [allEmployees, currentRecords] = await Promise.all([
                Employee.find({ deleted_at: null, status: { $nin: ['RESIGNED', 'TERMINATED'] } })
                    .select('_id first_name last_name job_title profile_picture date_of_birth mobile_number')
                    .lean(),
                PayrollRecord.find({ payroll_period_id: currentPeriod._id })
                    .select('employee_id timesheet net_pay status bonus_amount_till_date total_present_days_till_date')
                    .lean()
            ]);

            const activeEmpIdSet = new Set(allEmployees.map((e: any) => e._id.toString()));
            const prevBonusStatsMap = await BonusService.getPreviousBonusStatsMap(currentPeriod.start_date);

            let needToPay = 0;
            let totalSalary = 0;
            let totalBonus = 0;

            const recordMap = new Map<string, typeof currentRecords[0]>();

            currentRecords.forEach((r: any) => {
                const empId = r.employee_id.toString();
                if (!activeEmpIdSet.has(empId)) return;

                recordMap.set(empId, r);

                const hasWork = r.timesheet && (r.timesheet as ITimesheetEntry[]).some((day: ITimesheetEntry) => day.startTime && day.startTime.trim() !== '');

                let empBonus = r.bonus_amount_till_date || 0;
                if (!hasWork && empBonus === 0 && prevBonusStatsMap[empId]) {
                    empBonus = prevBonusStatsMap[empId].amount;
                }
                totalBonus += empBonus;

                if (hasWork) {
                    const pay = Math.max(0, r.net_pay || 0);
                    totalSalary += pay;
                    if (r.status !== 'PAID') {
                        needToPay += pay;
                    }
                }
            });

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
     * Get Attendance Logs for a specific period
     * Pre-populates bonus data from previous period for unsaved timesheets
     */
    public static async getAttendanceLogs(periodId: string) {
        const records = await PayrollRecord.find({ payroll_period_id: periodId })
            .select('employee_id timesheet advance_entries total_additions total_deductions loan_emi_amount manual_additions manual_deductions net_pay status total_present_days_till_date bonus_amount_till_date base_salary')
            .lean();

        const currentPeriod = await PayrollPeriod.findById(periodId).lean();
        const needsBonusScan = Boolean(currentPeriod && records.some((rec: any) => !rec.total_present_days_till_date && !rec.bonus_amount_till_date));
        const prevBonusStatsMap: Record<string, { days: number; amount: number }> = (needsBonusScan && currentPeriod)
            ? await BonusService.getPreviousBonusStatsMap(currentPeriod.start_date)
            : {};

        const logs: Record<string, IAttendanceLogRecord> = {};

        records.forEach((rec: any) => {
            const empId = rec.employee_id.toString();
            let bonusDays = rec.total_present_days_till_date || 0;
            let bonusAmount = rec.bonus_amount_till_date || 0;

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

        if (currentPeriod) {
            const loanEmpIds = Object.keys(logs).filter((empId) => (logs[empId].loanEmiAmount || 0) > 0);
            if (loanEmpIds.length > 0) {
                // Batch query all existing ledgers in a single operation
                const existingLedgers = await LoanLedger.find({
                    employeeId: { $in: loanEmpIds },
                    periodStartDate: currentPeriod.start_date,
                    periodEndDate: currentPeriod.end_date
                }).lean();

                const ledgerMap = new Map<string, typeof existingLedgers[0]>();
                for (const ledger of existingLedgers) {
                    ledgerMap.set(ledger.employeeId.toString(), ledger);
                }

                await Promise.all(
                    loanEmpIds.map(async (empId) => {
                        const existing = ledgerMap.get(empId);
                        if (existing) {
                            logs[empId].loanOpeningBalance = existing.openingBalance || 0;
                            logs[empId].loanClosingBalance = existing.closingBalance || 0;
                        } else {
                            try {
                                const ledger = await LoanService.getOrInitLedger(
                                    empId,
                                    currentPeriod.start_date,
                                    currentPeriod.end_date
                                );
                                if (ledger) {
                                    logs[empId].loanOpeningBalance = ledger.openingBalance || 0;
                                    logs[empId].loanClosingBalance = ledger.closingBalance || 0;
                                }
                            } catch (e) {
                                console.error(`[PayrollAnalyticsService.getAttendanceLogs] Error loading ledger for emp ${empId}:`, e);
                            }
                        }
                    })
                );
            }
        }

        return logs;
    }

    /**
     * Get Employee Attendance History (All Time)
     */
    public static async getEmployeeAttendanceHistory(employeeId: string) {
        const records = await PayrollRecord.find({ employee_id: employeeId })
            .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id')
            .sort({ createdAt: -1 })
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
     */
    public static async getEmployeePayslips(employeeId: string) {
        const records = await PayrollRecord.find({ employee_id: employeeId })
            .populate<{ payroll_period_id: IPayrollPeriod }>('payroll_period_id')
            .sort({ createdAt: -1 })
            .lean();

        return records.map((record) => {
            const period = record.payroll_period_id;
            let periodName = 'Unknown Period';
            if (period && period.start_date && period.end_date) {
                const start = new Date(period.start_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
                const end = new Date(period.end_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' });
                periodName = `${start} - ${end}`;
            } else if (record.createdAt) {
                const created = new Date(record.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
                periodName = `Record from ${created}`;
            }

            return {
                id: record._id,
                periodName,
                payroll_period_id: period,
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
     * Get Single Payroll Record by ID
     */
    public static async getPayrollRecord(recordId: string) {
        const record = await PayrollRecord.findById(recordId)
            .populate('payroll_period_id')
            .populate('employee_id')
            .lean();

        if (!record) {
            throw new NotFoundError('Payslip not found');
        }
        return record;
    }
}
