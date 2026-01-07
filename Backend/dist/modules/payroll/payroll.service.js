"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.PayrollService = void 0;
const db_1 = __importStar(require("../../db"));
class PayrollService {
    /**
     * Create a new Payroll Period (e.g., "Jan 2025")
     */
    static createPeriod(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                const res = yield client.query(`INSERT INTO payroll_periods (start_date, end_date) 
         VALUES ($1, $2) 
         RETURNING *`, [data.start_date, data.end_date]);
                const period = res.rows[0];
                // Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'CREATE', $3)`, [actorId, period.id, JSON.stringify(data)]);
                yield client.query('COMMIT');
                return period;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     * - Pulls all active employees.
     */
    static calculatePayrollRun(actorId, periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Verify Period Logic
                const periodRes = yield client.query(`SELECT * FROM payroll_periods WHERE id = $1`, [periodId]);
                if (periodRes.rowCount === 0)
                    throw new Error('Payroll Period not found');
                const period = periodRes.rows[0];
                if (period.status === 'PAID')
                    throw new Error('Cannot recalculate a PAID period');
                // 2. Get Active Employees
                const empRes = yield client.query(`SELECT * FROM employees WHERE deleted_at IS NULL`);
                const employees = empRes.rows;
                // 3. Generate Records
                for (const emp of employees) {
                    // Logic: Net = Base + 0 - 0 (MVP V1)
                    // In V2, pull attendance and calc deductions
                    const base = parseFloat(emp.base_salary);
                    const additions = 0;
                    const deductions = 0;
                    const net = base + additions - deductions;
                    if (net < 0)
                        throw new Error(`Negative Net Pay calculated for employee ${emp.id}`);
                    // Upsert Record (Recalculate)
                    yield client.query(`INSERT INTO payroll_records (payroll_period_id, employee_id, base_salary, total_additions, total_deductions, net_pay, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'DRAFT')
           ON CONFLICT (payroll_period_id, employee_id) 
           DO UPDATE SET 
             base_salary = EXCLUDED.base_salary,
             total_additions = EXCLUDED.total_additions,
             total_deductions = EXCLUDED.total_deductions,
             net_pay = EXCLUDED.net_pay,
             updated_at = NOW()`, [periodId, emp.id, base, additions, deductions, net]);
                }
                // Audit as a Batch Action
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'CALCULATE_RUN', $3)`, [actorId, periodId, JSON.stringify({ employee_count: employees.length })]);
                yield client.query('COMMIT');
                return { message: 'Payroll calculated', count: employees.length };
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Update specific Payslip (Adjustments)
     * Only allowed if Period is OPEN/LOCKED, not PAID.
     */
    static updatePayslip(actorId, recordId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Get Record & Period Status
                const recRes = yield client.query(`SELECT r.*, p.status as period_status 
         FROM payroll_records r
         JOIN payroll_periods p ON r.payroll_period_id = p.id
         WHERE r.id = $1`, [recordId]);
                if (recRes.rowCount === 0)
                    throw new Error('Payslip not found');
                const record = recRes.rows[0];
                if (record.period_status === 'PAID')
                    throw new Error('Cannot edit a PAID payslip');
                // 2. Recalculate
                const base = parseFloat(record.base_salary);
                const currentAdds = parseFloat(record.total_additions);
                const currentDeds = parseFloat(record.total_deductions);
                const newAdds = data.total_additions !== undefined ? data.total_additions : currentAdds;
                const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
                const newNet = base + newAdds - newDeds;
                if (newNet < 0)
                    throw new Error('Net Pay cannot be negative');
                // 3. Update
                const updateRes = yield client.query(`UPDATE payroll_records 
         SET total_additions = $1, total_deductions = $2, net_pay = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *`, [newAdds, newDeds, newNet, recordId]);
                const updated = updateRes.rows[0];
                // 4. Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_records', $2, 'UPDATE', $3, $4)`, [actorId, recordId, JSON.stringify(record), JSON.stringify(updated)]);
                yield client.query('COMMIT');
                return updated;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - IMMUTABLE POINT
     */
    static finalizeRun(actorId, periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                const periodRes = yield client.query(`SELECT * FROM payroll_periods WHERE id = $1`, [periodId]);
                if (periodRes.rowCount === 0)
                    throw new Error('Period not found');
                if (periodRes.rows[0].status === 'PAID')
                    throw new Error('Already PAID');
                // 1. Lock Period
                yield client.query(`UPDATE payroll_periods SET status = 'PAID' WHERE id = $1`, [periodId]);
                // 2. Lock Records
                yield client.query(`UPDATE payroll_records SET status = 'PAID' WHERE payroll_period_id = $1`, [periodId]);
                // 3. Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'FINALIZE_PAID')`, [actorId, periodId]);
                yield client.query('COMMIT');
                return { success: true, message: 'Payroll Finalized' };
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    static getPeriods() {
        return __awaiter(this, void 0, void 0, function* () {
            return (yield (0, db_1.query)('SELECT * FROM payroll_periods ORDER BY start_date DESC')).rows;
        });
    }
    static getPayslips(periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            return (yield (0, db_1.query)(`SELECT r.*, e.first_name, e.last_name, e.job_title, e.department, e.status as employee_status, u.email
       FROM payroll_records r
       JOIN employees e ON r.employee_id = e.id
       JOIN users u ON e.user_id = u.id
       WHERE r.payroll_period_id = $1
       ORDER BY e.first_name ASC`, [periodId])).rows;
        });
    }
    /**
     * Get Draft Payroll Stats (Estimated)
     */
    static getPayrollDraft() {
        return __awaiter(this, void 0, void 0, function* () {
            const res = yield (0, db_1.query)(`SELECT COUNT(*) as count, SUM(base_salary) as total 
             FROM employees 
             WHERE deleted_at IS NULL`);
            const { count, total } = res.rows[0];
            // Format Month: "January 2026"
            const date = new Date();
            const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });
            return {
                month,
                employees: parseInt(count || '0'),
                total: parseFloat(total || '0')
            };
        });
    }
}
exports.PayrollService = PayrollService;
