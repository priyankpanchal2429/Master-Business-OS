"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const Employee_1 = __importDefault(require("../../models/Employee"));
const User_1 = __importDefault(require("../../models/User"));
const Payroll_1 = require("../../models/Payroll");
const Inventory_1 = require("../../models/Inventory");
const AuditLog_1 = __importDefault(require("../../models/AuditLog"));
class ReportService {
    /**
     * Employees Report
     * Filters: Department, Status
     */
    static getEmployees(params) {
        return __awaiter(this, void 0, void 0, function* () {
            const page = params.page || 1;
            const limit = params.limit || 20;
            const skip = (page - 1) * limit;
            const query = { deleted_at: null };
            if (params.department) {
                query.department = params.department;
            }
            // Status is on User. We need to find users first or filter in memory/aggregation.
            // Simple approach: Find Users with status vs Aggregation
            // If status filter is present, find matching user IDs first
            if (params.status) {
                const users = yield User_1.default.find({ status: params.status, deleted_at: null }).select('_id');
                query.user_id = { $in: users.map(u => u._id) };
            }
            const total = yield Employee_1.default.countDocuments(query);
            const employees = yield Employee_1.default.find(query)
                .populate('user_id', 'email status role')
                .sort({ last_name: 1 })
                .skip(skip)
                .limit(limit);
            const data = employees.map((e) => {
                var _a, _b, _c;
                return ({
                    id: e._id,
                    first_name: e.first_name,
                    last_name: e.last_name,
                    job_title: e.job_title,
                    department: e.department,
                    email: (_a = e.user_id) === null || _a === void 0 ? void 0 : _a.email,
                    status: (_b = e.user_id) === null || _b === void 0 ? void 0 : _b.status,
                    role: (_c = e.user_id) === null || _c === void 0 ? void 0 : _c.role
                });
            });
            return {
                data,
                total,
                page,
                limit
            };
        });
    }
    /**
     * Payroll Aggregate Report
     * Grouped by Period
     */
    static getPayrollSummary(params) {
        return __awaiter(this, void 0, void 0, function* () {
            // Find PAID periods in range
            const periodQuery = { status: 'PAID' };
            if (params.startDate)
                periodQuery.start_date = { $gte: new Date(params.startDate) };
            if (params.endDate)
                periodQuery.end_date = { $lte: new Date(params.endDate) };
            const periods = yield Payroll_1.PayrollPeriod.find(periodQuery).sort({ start_date: -1 });
            const periodIds = periods.map(p => p._id);
            // Aggregate Records
            const stats = yield Payroll_1.PayrollRecord.aggregate([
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
        });
    }
    /**
     * Individual Employee Payroll History
     */
    static getEmployeePayrollHistory(employeeId) {
        return __awaiter(this, void 0, void 0, function* () {
            const records = yield Payroll_1.PayrollRecord.find({
                employee_id: employeeId,
                status: 'PAID'
            }).populate('payroll_period_id'); // to get dates
            // Sort by period date desc manually or via aggregation
            // Mongoose populate sorting is tricky, better to fetch and sort in js for small lists
            const history = records.map((r) => {
                var _a, _b;
                return ({
                    start_date: (_a = r.payroll_period_id) === null || _a === void 0 ? void 0 : _a.start_date,
                    end_date: (_b = r.payroll_period_id) === null || _b === void 0 ? void 0 : _b.end_date,
                    base_salary: r.base_salary,
                    total_additions: r.total_additions,
                    total_deductions: r.total_deductions,
                    net_pay: r.net_pay,
                    status: r.status
                });
            }).sort((a, b) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());
            return history;
        });
    }
    /**
     * Inventory Report
     * Snapshot of current value + Reorder alerts
     */
    static getInventoryStatus() {
        return __awaiter(this, void 0, void 0, function* () {
            const items = yield Inventory_1.InventoryItem.find({ deleted_at: null }).sort({ name: 1 });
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
        });
    }
    /**
     * Audit Log Report
     */
    static getAuditLogs(params) {
        return __awaiter(this, void 0, void 0, function* () {
            const page = params.page || 1;
            const limit = params.limit || 50;
            const skip = (page - 1) * limit;
            const query = {};
            if (params.target_table)
                query.target_collection = params.target_table;
            if (params.action_type)
                query.action_type = params.action_type;
            if (params.actor_id)
                query.actor_user_id = params.actor_id;
            if (params.startDate || params.endDate) {
                query.createdAt = {};
                if (params.startDate)
                    query.createdAt.$gte = new Date(params.startDate);
                if (params.endDate)
                    query.createdAt.$lte = new Date(params.endDate);
            }
            const total = yield AuditLog_1.default.countDocuments(query);
            const logs = yield AuditLog_1.default.find(query)
                .populate('actor_user_id', 'email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit);
            const data = logs.map((l) => {
                var _a;
                return ({
                    id: l._id,
                    actor_email: (_a = l.actor_user_id) === null || _a === void 0 ? void 0 : _a.email,
                    target_table: l.target_collection,
                    target_record_id: l.target_record_id,
                    action_type: l.action_type,
                    old_values: l.old_values,
                    new_values: l.new_values,
                    created_at: l.createdAt
                });
            });
            return {
                data,
                total,
                page,
                limit
            };
        });
    }
}
exports.ReportService = ReportService;
