import pool, { query } from '../../db';
import { CreatePeriodDTO, UpdateRecordDTO } from './payroll.types';

export class PayrollService {
    /**
     * Create a new Payroll Period (e.g., "Jan 2025")
     */
    static async createPeriod(actorId: string, data: CreatePeriodDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `INSERT INTO payroll_periods (start_date, end_date) 
         VALUES ($1, $2) 
         RETURNING *`,
                [data.start_date, data.end_date]
            );
            const period = res.rows[0];

            // Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'CREATE', $3)`,
                [actorId, period.id, JSON.stringify(data)]
            );

            await client.query('COMMIT');
            return period;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     * - Pulls all active employees.
     */
    static async calculatePayrollRun(actorId: string, periodId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Verify Period Logic
            const periodRes = await client.query(`SELECT * FROM payroll_periods WHERE id = $1`, [periodId]);
            if (periodRes.rowCount === 0) throw new Error('Payroll Period not found');
            const period = periodRes.rows[0];

            if (period.status === 'PAID') throw new Error('Cannot recalculate a PAID period');

            // 2. Get Active Employees
            const empRes = await client.query(`SELECT * FROM employees WHERE deleted_at IS NULL`);
            const employees = empRes.rows;

            // 3. Generate Records
            for (const emp of employees) {
                // Logic: Net = Base + 0 - 0 (MVP V1)
                // In V2, pull attendance and calc deductions
                const base = parseFloat(emp.base_salary);
                const additions = 0;
                const deductions = 0;
                const net = base + additions - deductions;

                if (net < 0) throw new Error(`Negative Net Pay calculated for employee ${emp.id}`);

                // Upsert Record (Recalculate)
                await client.query(
                    `INSERT INTO payroll_records (payroll_period_id, employee_id, base_salary, total_additions, total_deductions, net_pay, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'DRAFT')
           ON CONFLICT (payroll_period_id, employee_id) 
           DO UPDATE SET 
             base_salary = EXCLUDED.base_salary,
             total_additions = EXCLUDED.total_additions,
             total_deductions = EXCLUDED.total_deductions,
             net_pay = EXCLUDED.net_pay,
             updated_at = NOW()`,
                    [periodId, emp.id, base, additions, deductions, net]
                );
            }

            // Audit as a Batch Action
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'CALCULATE_RUN', $3)`,
                [actorId, periodId, JSON.stringify({ employee_count: employees.length })]
            );

            await client.query('COMMIT');
            return { message: 'Payroll calculated', count: employees.length };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Update specific Payslip (Adjustments)
     * Only allowed if Period is OPEN/LOCKED, not PAID.
     */
    static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Get Record & Period Status
            const recRes = await client.query(
                `SELECT r.*, p.status as period_status 
         FROM payroll_records r
         JOIN payroll_periods p ON r.payroll_period_id = p.id
         WHERE r.id = $1`,
                [recordId]
            );
            if (recRes.rowCount === 0) throw new Error('Payslip not found');
            const record = recRes.rows[0];

            if (record.period_status === 'PAID') throw new Error('Cannot edit a PAID payslip');

            // 2. Recalculate
            const base = parseFloat(record.base_salary);
            const currentAdds = parseFloat(record.total_additions);
            const currentDeds = parseFloat(record.total_deductions);

            const newAdds = data.total_additions !== undefined ? data.total_additions : currentAdds;
            const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
            const newNet = base + newAdds - newDeds;

            if (newNet < 0) throw new Error('Net Pay cannot be negative');

            // 3. Update
            const updateRes = await client.query(
                `UPDATE payroll_records 
         SET total_additions = $1, total_deductions = $2, net_pay = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
                [newAdds, newDeds, newNet, recordId]
            );
            const updated = updateRes.rows[0];

            // 4. Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'payroll_records', $2, 'UPDATE', $3, $4)`,
                [actorId, recordId, JSON.stringify(record), JSON.stringify(updated)]
            );

            await client.query('COMMIT');
            return updated;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - IMMUTABLE POINT
     */
    static async finalizeRun(actorId: string, periodId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const periodRes = await client.query(`SELECT * FROM payroll_periods WHERE id = $1`, [periodId]);
            if (periodRes.rowCount === 0) throw new Error('Period not found');
            if (periodRes.rows[0].status === 'PAID') throw new Error('Already PAID');

            // 1. Lock Period
            await client.query(
                `UPDATE payroll_periods SET status = 'PAID' WHERE id = $1`,
                [periodId]
            );

            // 2. Lock Records
            await client.query(
                `UPDATE payroll_records SET status = 'PAID' WHERE payroll_period_id = $1`,
                [periodId]
            );

            // 3. Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'payroll_periods', $2, 'FINALIZE_PAID')`,
                [actorId, periodId]
            );

            await client.query('COMMIT');
            return { success: true, message: 'Payroll Finalized' };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    static async getPeriods() {
        return (await query('SELECT * FROM payroll_periods ORDER BY start_date DESC')).rows;
    }

    static async getPayslips(periodId: string) {
        return (await query(
            `SELECT r.*, e.first_name, e.last_name, e.job_title, e.department, e.status as employee_status, u.email
       FROM payroll_records r
       JOIN employees e ON r.employee_id = e.id
       JOIN users u ON e.user_id = u.id
       WHERE r.payroll_period_id = $1
       ORDER BY e.first_name ASC`,
            [periodId]
        )).rows;
    }

    /**
     * Get Draft Payroll Stats (Estimated)
     */
    static async getPayrollDraft() {
        const res = await query(
            `SELECT COUNT(*) as count, SUM(base_salary) as total 
             FROM employees 
             WHERE deleted_at IS NULL`
        );
        const { count, total } = res.rows[0];

        // Format Month: "January 2026"
        const date = new Date();
        const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });

        return {
            month,
            employees: parseInt(count || '0'),
            total: parseFloat(total || '0')
        };
    }
}
