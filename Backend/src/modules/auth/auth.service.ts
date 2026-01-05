import pool, { query } from '../../db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env';

export class AuthService {
    /**
     * Authenticate user and return token + profile.
     * STRICT: Logs to audit_logs.
     */
    static async login(email: string, password: string): Promise<any> {
        const result = await query(
            `SELECT * FROM users WHERE email = $1 AND deleted_at IS NULL`,
            [email]
        );

        const user = result.rows[0];

        // 1. Check User Existence
        if (!user) {
            throw new Error('Invalid email or password');
        }

        // 2. Check Status
        if (user.status !== 'ACTIVE') {
            throw new Error('User account is inactive');
        }

        // 3. Verify Password
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            throw new Error('Invalid email or password');
        }

        // 4. Update Last Login (Async, don't block)
        query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id]);

        // 5. Generate Token
        const token = jwt.sign(
            { id: user.id, role: user.role, email: user.email },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn as any } // Cast to any to avoid TS overload issue with string | number
        );

        // 6. Audit Log (STRICT Requirement)
        await query(
            `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
       VALUES (uuid_generate_v4(), $1, 'users', $1, 'LOGIN', NULL, $2)`,
            [user.id, JSON.stringify({ ip: 'unknown' })] // TODO: Capture IP from controller
        );

        // 7. Return safe user object
        return {
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                first_name: 'User', // Placeholder until joined with Employees
                last_name: ''
            }
        };
    }
}
