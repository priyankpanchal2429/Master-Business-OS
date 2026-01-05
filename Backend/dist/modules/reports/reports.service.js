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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const db_1 = require("../../db");
class ReportService {
    /**
     * Employees Report
     * Filters: Department, Status
     */
    static getEmployees(params) {
        return __awaiter(this, void 0, void 0, function* () {
            const page = params.page || 1;
            const limit = params.limit || 20;
            const offset = (page - 1) * limit;
            const conditions = [`e.deleted_at IS NULL`];
            const values = [];
            let idx = 1;
            if (params.department) {
                conditions.push(`e.department = $${idx++}`);
                values.push(params.department);
            }
            // Status is on User table
            if (params.status) {
                conditions.push(`u.status = $${idx++}`);
                values.push(params.status);
            }
            const whereClause = conditions.join(' AND ');
            values.push(limit);
            values.push(offset);
            const limitIdx = idx++;
            const offsetIdx = idx++;
            // Count Total
            const countRes = yield (0, db_1.query)(`SELECT COUNT(*) 
       FROM employees e 
       JOIN users u ON e.user_id = u.id 
       WHERE ${whereClause}`, values.slice(0, limitIdx - 1));
            // Fetch Data
            const res = yield (0, db_1.query)(`SELECT e.id, e.first_name, e.last_name, e.job_title, e.department, u.email, u.status, u.role
       FROM employees e 
       JOIN users u ON e.user_id = u.id 
       WHERE ${whereClause} 
       ORDER BY e.last_name ASC 
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`, values);
            return {
                data: res.rows,
                total: parseInt(countRes.rows[0].count),
                page,
                limit
            };
        });
    }
    /**
     * Payroll Aggregate Report (Admin Only usually)
     * Grouped by Period
     */
    static getPayrollSummary(params) {
        return __awaiter(this, void 0, void 0, function* () {
            let whereClause = `p.status = 'PAID'`; // Only finalized
            const values = [];
            let idx = 1;
            if (params.startDate) {
                whereClause += ` AND p.start_date >= $${idx++}`;
                values.push(params.startDate);
            }
            if (params.endDate) {
                whereClause += ` AND p.end_date <= $${idx++}`;
                values.push(params.endDate);
            }
            const res = yield (0, db_1.query)(`SELECT 
         p.id as period_id, 
         p.start_date, 
         p.end_date, 
         COUNT(r.id) as employee_count,
         SUM(r.base_salary) as total_base,
         SUM(r.total_additions) as total_additions,
         SUM(r.total_deductions) as total_deductions,
         SUM(r.net_pay) as total_net_pay
       FROM payroll_records r
       JOIN payroll_periods p ON r.payroll_period_id = p.id
       WHERE ${whereClause}
       GROUP BY p.id, p.start_date, p.end_date
       ORDER BY p.start_date DESC`, values);
            return res.rows;
        });
    }
    /**
     * Individual Employee Payroll History
     */
    static getEmployeePayrollHistory(employeeId) {
        return __awaiter(this, void 0, void 0, function* () {
            const res = yield (0, db_1.query)(`SELECT 
         p.start_date, 
         p.end_date, 
         r.base_salary, 
         r.total_additions, 
         r.total_deductions, 
         r.net_pay,
         r.status
       FROM payroll_records r
       JOIN payroll_periods p ON r.payroll_period_id = p.id
       WHERE r.employee_id = $1 AND r.status = 'PAID'
       ORDER BY p.start_date DESC`, [employeeId]);
            return res.rows;
        });
    }
    /**
     * Inventory Report
     * Snapshot of current value + Reorder alerts
     */
    static getInventoryStatus() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const res = yield (0, db_1.query)(`SELECT 
             id, sku, name, current_stock, unit_price, reorder_level,
             (current_stock * unit_price) as approximate_value
           FROM inventory_items
           WHERE deleted_at IS NULL
           ORDER BY name ASC`);
                // Derived logic: Flag reorder
                const items = res.rows.map(item => (Object.assign(Object.assign({}, item), { stock_status: item.current_stock <= item.reorder_level ? 'LOW_STOCK' : 'OK' })));
                // Aggregate Stats
                const totalItems = items.length;
                const totalValue = items.reduce((sum, item) => sum + parseFloat(item.approximate_value), 0);
                return {
                    summary: { totalItems, totalValue },
                    details: items
                };
            }
            catch (err) {
                if (err.message.includes('column "deleted_at" does not exist')) {
                    yield (0, db_1.query)(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
                    // Retry
                    return this.getInventoryStatus(); // Recursive retry once
                }
                throw err;
            }
        });
    }
    /**
     * Audit Log Report
     * Admin Only - Append Only Read
     */
    static getAuditLogs(params) {
        return __awaiter(this, void 0, void 0, function* () {
            const page = params.page || 1;
            const limit = params.limit || 50;
            const offset = (page - 1) * limit;
            const conditions = ['1=1']; // Always true base
            const values = [];
            let idx = 1;
            if (params.target_table) {
                conditions.push(`target_table = $${idx++}`);
                values.push(params.target_table);
            }
            if (params.action_type) {
                conditions.push(`action_type = $${idx++}`);
                values.push(params.action_type);
            }
            if (params.actor_id) {
                conditions.push(`actor_user_id = $${idx++}`);
                values.push(params.actor_id);
            }
            if (params.startDate) {
                conditions.push(`created_at >= $${idx++}`);
                values.push(params.startDate);
            }
            if (params.endDate) {
                conditions.push(`created_at <= $${idx++}`);
                values.push(params.endDate);
            }
            const whereClause = conditions.join(' AND ');
            values.push(limit);
            values.push(offset);
            const limitIdx = idx++;
            const offsetIdx = idx++;
            const countRes = yield (0, db_1.query)(`SELECT COUNT(*) FROM audit_logs WHERE ${whereClause}`, values.slice(0, limitIdx - 1));
            const res = yield (0, db_1.query)(`SELECT a.*, u.email as actor_email 
       FROM audit_logs a
       LEFT JOIN users u ON a.actor_user_id = u.id
       WHERE ${whereClause} 
       ORDER BY a.created_at DESC 
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`, values);
            return {
                data: res.rows,
                total: parseInt(countRes.rows[0].count),
                page,
                limit
            };
        });
    }
}
exports.ReportService = ReportService;
