import pool, { query } from '../../db';
import { CreateEmployeeDTO, UpdateEmployeeDTO } from './employee.types';
import bcrypt from 'bcryptjs';

export class EmployeeService {
    /**
     * Create User + Employee Transactionally
     * Logs to audit_logs
     */
    static async createEmployee(actorId: string, data: CreateEmployeeDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Create User
            const salt = await bcrypt.genSalt(10);
            const hash = await bcrypt.hash(data.password, salt);

            const userRes = await client.query(
                `INSERT INTO users (email, password_hash, role, status)
         VALUES ($1, $2, $3, 'ACTIVE')
         RETURNING id`,
                [data.email, hash, data.role]
            );
            const userId = userRes.rows[0].id;

            // 2. Create Employee
            const empRes = await client.query(
                `INSERT INTO employees (user_id, first_name, last_name, job_title, department, base_salary)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
                [userId, data.first_name, data.last_name, data.job_title, data.department, data.base_salary]
            );
            const employee = empRes.rows[0];

            // 3. Audit Log
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'CREATE', $3)`,
                [actorId, employee.id, JSON.stringify(data)]
            );

            await client.query('COMMIT');
            return employee;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Get All Employees (Paginated ideally, but simple list for now)
     */
    static async getAllEmployees() {
        try {
            console.log('[TRACE] Executing Employee Query: SELECT e.*, u.email... WHERE deleted_at IS NULL');
            const result = await query(
                `SELECT e.*, u.email, u.role, u.status 
           FROM employees e
           JOIN users u ON e.user_id = u.id
           WHERE e.deleted_at IS NULL AND u.deleted_at IS NULL`
            );
            console.log(`[TRACE] Found ${result.rowCount} Employees`);
            return result.rows;
        } catch (err: any) {
            // Auto-migration for missing deleted_at
            if (err.message.includes('column e.deleted_at does not exist') || err.message.includes('column "deleted_at" does not exist')) {
                await query(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
                await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
                // Retry
                const result = await query(
                    `SELECT e.*, u.email, u.role, u.status 
                    FROM employees e
                    JOIN users u ON e.user_id = u.id`
                );
                return result.rows;
            }
            throw err;
        }
    }

    /**
     * Get Single Employee by ID
     */
    static async getEmployeeById(id: string) {
        const result = await query(
            `SELECT e.*, u.email, u.role, u.status 
       FROM employees e
       JOIN users u ON e.user_id = u.id
       WHERE e.id = $1 AND e.deleted_at IS NULL`,
            [id]
        );
        return result.rows[0];
    }

    /**
     * Update Employee
     * Logs to audit_logs
     */
    static async updateEmployee(actorId: string, id: string, data: UpdateEmployeeDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Get Old Values
            const oldRes = await client.query(`SELECT * FROM employees WHERE id = $1`, [id]);
            if (oldRes.rowCount === 0) throw new Error('Employee not found');
            const oldData = oldRes.rows[0];

            // 2. Update
            const fields: string[] = [];
            const values: any[] = [];
            let idx = 1;

            if (data.first_name) { fields.push(`first_name = $${idx++}`); values.push(data.first_name); }
            if (data.last_name) { fields.push(`last_name = $${idx++}`); values.push(data.last_name); }
            if (data.job_title) { fields.push(`job_title = $${idx++}`); values.push(data.job_title); }
            if (data.department) { fields.push(`department = $${idx++}`); values.push(data.department); }
            if (data.base_salary !== undefined) { fields.push(`base_salary = $${idx++}`); values.push(data.base_salary); }

            values.push(id); // ID is last param

            const result = await client.query(
                `UPDATE employees SET ${fields.join(', ')}, updated_at = NOW() 
         WHERE id = $${idx} RETURNING *`,
                values
            );
            const newData = result.rows[0];

            // 3. Audit Log
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'UPDATE', $3, $4)`,
                [actorId, id, JSON.stringify(oldData), JSON.stringify(newData)]
            );

            await client.query('COMMIT');
            return newData;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Soft Delete Employee
     * Logs to audit_logs
     */
    static async deleteEmployee(actorId: string, id: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Mark Employee Deleted
            const res = await client.query(
                `UPDATE employees SET deleted_at = NOW() WHERE id = $1 RETURNING user_id`,
                [id]
            );
            if (res.rowCount === 0) throw new Error('Employee not found');

            const userId = res.rows[0].user_id;

            // 2. Mark User Deleted (Cascade Soft Delete)
            await client.query(
                `UPDATE users SET deleted_at = NOW(), status = 'INACTIVE' WHERE id = $1`,
                [userId]
            );

            // 3. Audit Log
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'SOFT_DELETE')`,
                [actorId, id]
            );

            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }
}
