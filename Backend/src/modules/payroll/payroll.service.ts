import { PayrollPeriod, PayrollRecord } from '../../models/Payroll';
import Employee from '../../models/Employee';
import AuditLog from '../../models/AuditLog';
import { CreatePeriodDTO, UpdateRecordDTO } from './payroll.types';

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

            // 2. Get Active Employees
            const employees = await Employee.find({ deleted_at: null });

            if (employees.length === 0) {
                return { message: 'No employees to process', count: 0 };
            }

            // 3. Generate Records
            for (const emp of employees) {
                // Logic: Net = Base + 0 - 0 (MVP V1)
                const base = emp.base_salary;
                const additions = 0;
                const deductions = 0;
                const net = base + additions - deductions;

                if (net < 0) throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);

                // Upsert Record (Recalculate)
                await PayrollRecord.findOneAndUpdate(
                    { payroll_period_id: periodId, employee_id: emp._id },
                    {
                        base_salary: base,
                        total_additions: additions,
                        total_deductions: deductions,
                        net_pay: net,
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
     * Only allowed if Period is OPEN/LOCKED, not PAID.
     */
    static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        try {
            // 1. Get Record & Period Status
            const record: any = await PayrollRecord.findById(recordId).populate('payroll_period_id');
            if (!record) throw new Error('Payslip not found');

            const periodStatus = record.payroll_period_id.status;
            if (periodStatus === 'PAID') throw new Error('Cannot edit a PAID payslip');

            // 2. Recalculate
            const base = record.base_salary;
            const currentAdds = record.total_additions;
            const currentDeds = record.total_deductions;

            const newAdds = data.total_additions !== undefined ? data.total_additions : currentAdds;
            const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
            const newNet = base + newAdds - newDeds;

            if (newNet < 0) throw new Error('Net Pay cannot be negative');

            const oldRecord = record.toObject();

            // 3. Update
            record.total_additions = newAdds;
            record.total_deductions = newDeds;
            record.net_pay = newNet;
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
     * Save Timesheet Data
     * - Updates timesheet array AND calculated totals from frontend
     */
    static async saveTimesheet(actorId: string, recordId: string, data: { timesheet: any[], stats: any, advance_entries?: any[] }) {
        try {
            const record: any = await PayrollRecord.findById(recordId).populate('payroll_period_id');
            if (!record) throw new Error('Payslip not found');

            if (record.payroll_period_id.status === 'PAID') throw new Error('Cannot edit timesheet for PAID period');

            // Update Fields
            record.timesheet = data.timesheet;
            record.base_salary = data.stats.base;
            record.total_additions = data.stats.additions;
            record.total_deductions = data.stats.deductions;
            record.net_pay = data.stats.net;

            // Save advance entries if provided
            if (data.advance_entries) {
                record.advance_entries = data.advance_entries;
            }

            await record.save();

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE_TIMESHEET'
            });

            return record;
        } catch (error) {
            throw error;
        }
    }


    /**
     * Ensure Record Exists (Fast, Single Employee)
     */
    static async ensureRecord(actorId: string, periodId: string, employeeId: string) {
        try {
            // Find existing
            let record = await PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });
            if (record) return record;

            // Create if missing
            const emp = await Employee.findById(employeeId);
            if (!emp) throw new Error('Employee not found');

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
     * - IMMUTABLE POINT
     */
    static async finalizeRun(actorId: string, periodId: string) {
        try {
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Period not found');
            if (period.status === 'PAID') throw new Error('Already PAID');

            // 1. Lock Period
            period.status = 'PAID';
            await period.save();

            // 2. Lock Records
            await PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });

            // 3. Audit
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
        const records: any = await PayrollRecord.find({ payroll_period_id: periodId })
            .populate({
                path: 'employee_id',
                populate: { path: 'user_id', select: 'email status' }
            })
            .sort({ 'employee_id.first_name': 1 }); // Sorting by joined field is complex in standard driver; manual sort might be needed or ignored

        // Transform to flat structure for frontend
        return records.map((rec: any) => ({
            ...rec.toObject(),
            first_name: rec.employee_id?.first_name,
            last_name: rec.employee_id?.last_name,
            job_title: rec.employee_id?.job_title,
            department: rec.employee_id?.department,
            employee_status: rec.employee_id?.user_id?.status, // or from user
            email: rec.employee_id?.user_id?.email,
            // Keep clean structure
            employee_id: rec.employee_id?._id
        }));
    }

    /**
     * Get Dashboard Statistics (Optimized)
     * - Est. Cost (Unpaid Obligations) - Base Earnings ONLY
     * - Attendance Summary (Today)
     * - Bonus Program (Total Earned This Period)
     */
    static async getDashboardStats() {
        try {
            // 1. Find Latest active periods (Current + Previous)
            const periods = await PayrollPeriod.find().sort({ start_date: -1 }).limit(2);
            if (!periods || periods.length === 0) {
                return {
                    estCost: 0,
                    attendance: { present: 0, absent: 0, total: 0 },
                    bonusAmount: 0
                };
            }

            // 2. Fetch Records and All Employees
            const periodIds = periods.map(p => p._id);
            const records: any[] = await PayrollRecord.find({ payroll_period_id: { $in: periodIds } });
            const allEmployees = await Employee.find({ deleted_at: null });

            // Helper to get rate
            const getRate = (emp: any) => {
                if (emp.per_day_salary) return Number(emp.per_day_salary) / 8;
                if (emp.base_salary) return (Number(emp.base_salary) / 26) / 8;
                return 0;
            };

            // 3. Calculate Stats
            let totalBaseCost = 0;
            let totalBonus = 0;

            records.forEach(r => {
                const emp = allEmployees.find(e => e._id.toString() === r.employee_id.toString());
                const rate = emp ? getRate(emp) : 0;

                let presentDays = 0;
                let normalHours = 0;

                if (r.timesheet && Array.isArray(r.timesheet)) {
                    r.timesheet.forEach((day: any) => {
                        // Bonus Logic: Present Days
                        if (day.startTime && day.endTime) {
                            presentDays++;
                        }
                        // Cost Logic: Normal Hours Only (Base Earnings)
                        // Ignore additions/OT/bonuses as per request
                        if (r.status !== 'PAID') { // Only for unpaid obligations
                            normalHours += (Number(day.normalHours) || 0);
                        }
                    });
                }

                totalBonus += (presentDays * 35);
                totalBaseCost += (normalHours * rate);
            });

            // 4. Calculate Attendance for TODAY (IST Timezone)
            const totalEmployees = allEmployees.length;

            // Format today as YYYY-MM-DD in Asia/Kolkata
            const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

            // Find records for CURRENT period only (first one)
            const currentPeriod = periods[0];
            const currentRecords = records.filter(r => r.payroll_period_id.toString() === currentPeriod._id.toString());

            let presentCount = 0;
            const attendanceDetails = allEmployees.map(emp => {
                const record = currentRecords.find(r => r.employee_id.toString() === emp._id.toString());
                const dayEntry = record?.timesheet?.find((t: any) => t.date === todayStr);
                const isPresent = dayEntry && dayEntry.startTime;

                if (isPresent) presentCount++;

                return {
                    id: emp._id,
                    name: `${emp.first_name} ${emp.last_name}`,
                    role: emp.job_title,
                    status: isPresent ? 'Present' : 'Absent',
                    punchIn: isPresent ? dayEntry.startTime : '-',
                    punchOut: isPresent ? dayEntry.endTime : '-'
                };
            }).sort((a, b) => (a.status === 'Present' ? -1 : 1)); // Show Present first

            const absentCount = totalEmployees - presentCount;

            return {
                estCost: Math.round(totalBaseCost),
                attendance: {
                    present: presentCount,
                    absent: Math.max(0, absentCount),
                    total: totalEmployees,
                    details: attendanceDetails
                },
                bonusAmount: totalBonus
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
}
