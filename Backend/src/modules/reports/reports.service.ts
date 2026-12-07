import Employee from '../../models/Employee';
import User from '../../models/User';
import { PayrollRecord, PayrollPeriod } from '../../models/Payroll';
import { InventoryItem } from '../../models/Inventory';
import AuditLog from '../../models/AuditLog';
import {
    AuditReportParams,
    EmployeeReportParams,
    PayrollReportParams,
    PaginatedResult
} from './reports.types';

export class ReportService {
    /**
     * Employees Report
     * Filters: Department, Status
     */
    static async getEmployees(params: EmployeeReportParams): Promise<PaginatedResult<any>> {
        const page = params.page || 1;
        const limit = params.limit || 20;
        const skip = (page - 1) * limit;

        const query: any = { deleted_at: null };
        if (params.department) {
            query.department = params.department;
        }

        // Status is on User. We need to find users first or filter in memory/aggregation.
        // Simple approach: Find Users with status vs Aggregation
        // If status filter is present, find matching user IDs first
        if (params.status) {
            const users = await User.find({ status: params.status as any, deleted_at: null }).select('_id');
            query.user_id = { $in: users.map((u: any) => u._id) };
        }

        const total = await Employee.countDocuments(query);
        const employees = await Employee.find(query)
            .populate('user_id', 'email status')
            .sort({ last_name: 1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const data = employees.map((e: any) => ({
            id: e._id,
            first_name: e.first_name,
            last_name: e.last_name,
            job_title: e.job_title,
            department: e.department,
            email: e.user_id?.email,
            status: e.user_id?.status
        }));

        return {
            data,
            total,
            page,
            limit
        };
    }

    /**
     * Payroll Aggregate Report
     * Grouped by Period
     */
    static async getPayrollSummary(params: PayrollReportParams) {
        // Find PAID periods in range
        const periodQuery: any = { status: 'PAID' };
        if (params.startDate) periodQuery.start_date = { $gte: new Date(params.startDate) };
        if (params.endDate) periodQuery.end_date = { $lte: new Date(params.endDate) };

        const periods = await PayrollPeriod.find(periodQuery).sort({ start_date: -1 }).lean();
        const periodIds = periods.map(p => p._id);

        // Aggregate Records
        const stats = await PayrollRecord.aggregate([
            {
                $match: {
                    payroll_period_id: { $in: periodIds },
                    status: 'PAID'
                }
            },
            {
                $group: {
                    _id: "$payroll_period_id",
                    employee_count: { $sum: 1 },
                    total_base: { $sum: "$base_salary" },
                    total_additions: { $sum: "$total_additions" },
                    total_deductions: { $sum: "$total_deductions" },
                    total_net_pay: { $sum: "$net_pay" }
                }
            }
        ]);

        // Merge results
        const result = periods.map(p => {
            const stat = stats.find(s => s._id.toString() === p._id.toString()) || {};
            return {
                period_id: p._id,
                start_date: p.start_date,
                end_date: p.end_date,
                employee_count: stat.employee_count || 0,
                total_base: stat.total_base || 0,
                total_additions: stat.total_additions || 0,
                total_deductions: stat.total_deductions || 0,
                total_net_pay: stat.total_net_pay || 0
            };
        });

        return result;
    }

    /**
     * Individual Employee Payroll History
     */
    static async getEmployeePayrollHistory(employeeId: string) {
        const records = await PayrollRecord.find({
            employee_id: employeeId,
            status: 'PAID'
        }).populate('payroll_period_id').lean(); // to get dates

        // Sort by period date desc manually or via aggregation
        // Mongoose populate sorting is tricky, better to fetch and sort in js for small lists
        const history = records.map((r: any) => ({
            start_date: r.payroll_period_id?.start_date,
            end_date: r.payroll_period_id?.end_date,
            base_salary: r.base_salary,
            total_additions: r.total_additions,
            total_deductions: r.total_deductions,
            net_pay: r.net_pay,
            status: r.status
        })).sort((a: any, b: any) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());

        return history;
    }

    /**
     * Inventory Report
     * Snapshot of current value + Reorder alerts
     */
    static async getInventoryStatus(): Promise<any> {
        const items = await InventoryItem.find({ deleted_at: null })
            .select('sku name current_stock unit_price reorder_level')
            .sort({ name: 1 })
            .lean();

        const details = items.map(item => ({
            id: item._id,
            sku: item.sku,
            name: item.name,
            current_stock: item.current_stock,
            unit_price: item.unit_price,
            reorder_level: item.reorder_level,
            approximate_value: item.current_stock * item.unit_price,
            stock_status: item.current_stock <= item.reorder_level ? 'LOW_STOCK' : 'OK'
        }));

        const totalItems = details.length;
        const totalValue = details.reduce((sum, item) => sum + item.approximate_value, 0);

        return {
            summary: { totalItems, totalValue },
            details
        };
    }

    /**
     * Audit Log Report
     */
    static async getAuditLogs(params: AuditReportParams): Promise<PaginatedResult<any>> {
        const page = params.page || 1;
        const limit = params.limit || 50;
        const skip = (page - 1) * limit;

        const query: any = {};
        if (params.target_table) query.target_collection = params.target_table;
        if (params.action_type) query.action_type = params.action_type;
        if (params.actor_id) query.actor_user_id = params.actor_id;
        if (params.startDate || params.endDate) {
            query.createdAt = {};
            if (params.startDate) query.createdAt.$gte = new Date(params.startDate);
            if (params.endDate) query.createdAt.$lte = new Date(params.endDate);
        }

        const total = await AuditLog.countDocuments(query);
        const logs = await AuditLog.find(query)
            .populate('actor_user_id', 'email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const data = logs.map((l: any) => ({
            id: l._id,
            actor_email: l.actor_user_id?.email,
            target_table: l.target_collection,
            target_record_id: l.target_record_id,
            action_type: l.action_type,
            old_values: l.old_values,
            new_values: l.new_values,
            created_at: l.createdAt
        }));

        return {
            data,
            total,
            page,
            limit
        };
    }
}
