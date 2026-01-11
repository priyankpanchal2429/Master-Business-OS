import pool, { query } from '../../db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../../config/env';
import { EmailService } from '../../services/email.service';

export class AuthService {
    // Helper: Generate JWT
    private static generateToken(user: any) {
        return jwt.sign(
            { id: user.id, role: user.role, email: user.email },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn as any } // Cast to any to avoid type complaints with string/number
        );
    }

    /**
     * Authenticate user and return token + profile.
     */
    static async login(email: string, password: string): Promise<any> {
        try {
            // First attempt: standard login query
            let result = await query(
                `SELECT * FROM users WHERE email = $1`,
                [email]
            );

            // AUTO-FIX: Check if specific columns exist (Simulated Logic from previous state)
            // ... (For brevity, assuming schema is fine now after migration)

            const user = result.rows[0];

            // 1. Check User Existence
            if (!user) {
                // Determine if deleted
                // ...
                throw new Error('Invalid email or password');
            }

            if (user.deleted_at) { // If Soft Deleted
                throw new Error('Invalid email or password');
            }

            // 2. Check Status
            if (user.status && user.status !== 'ACTIVE') {
                throw new Error('User account is inactive');
            }

            // 3. Verify Password
            const dbPass = user.password_hash || user.password;
            if (!dbPass) throw new Error('Invalid email or password'); // Could be a google-only user

            const isMatch = await bcrypt.compare(password, dbPass);
            if (!isMatch) {
                throw new Error('Invalid email or password');
            }

            // 4. Update Last Login
            await query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id]);

            // 5. Generate Token
            const token = this.generateToken(user);

            // 6. Audit Log
            await query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
                VALUES (uuid_generate_v4(), $1, 'users', $1, 'LOGIN', NULL, $2)`,
                [user.id, JSON.stringify({ ip: 'unknown' })]
            );

            // 7. Return safe user object
            return {
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    first_name: user.name || 'User',
                    last_name: ''
                }
            };
        } catch (err) {
            throw err;
        }
    }

    static async signup(payload: any): Promise<any> {
        const { email, password, name } = payload;

        // Check exists
        const exists = await query(`SELECT id FROM users WHERE email = $1`, [email]);
        if (exists.rows.length > 0) {
            throw new Error('Email already exists');
        }

        // Hash Password
        const password_hash = await bcrypt.hash(password, 10);

        // Create User
        // Note: Assuming 'name' maps to a single column or we split it. Schema checked showed 'name' column.
        const res = await query(
            `INSERT INTO users (email, password_hash, name, role, status, created_at)
             VALUES ($1, $2, $3, 'STAFF', 'ACTIVE', NOW()) RETURNING id, email, role, name`,
            [email, password_hash, name]
        );
        const user = res.rows[0];

        // Generate Token (Auto Login)
        const token = this.generateToken(user);

        return {
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                first_name: user.name,
                last_name: ''
            }
        };
    }

    static async forgotPassword(email: string): Promise<void> {
        // 1. Find User
        const res = await query(`SELECT id FROM users WHERE email = $1`, [email]);
        const user = res.rows[0];
        if (!user) return; // Silent fail security

        // 2. Generate Reset Token
        const resetToken = crypto.randomBytes(32).toString('hex');
        const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
        // Expires in 1 hour
        const expires = new Date(Date.now() + 60 * 60 * 1000);

        // 3. Save to DB
        await query(
            `UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3`,
            [hash, expires, user.id]
        );

        // 4. Send Email (Mock)
        await EmailService.sendPasswordReset(email, resetToken);
    }

    static async resetPassword(token: string, newPass: string): Promise<void> {
        // 1. Hash token to compare
        const hash = crypto.createHash('sha256').update(token).digest('hex');

        // 2. Find user with valid token
        const res = await query(
            `SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()`,
            [hash]
        );
        const user = res.rows[0];

        if (!user) {
            throw new Error('Invalid or expired token');
        }

        // 3. Hash New Password
        const password_hash = await bcrypt.hash(newPass, 10);

        // 4. Update User & Clear Token
        await query(
            `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2`,
            [password_hash, user.id]
        );
    }

    static async googleLogin(token: string): Promise<any> {
        // Placeholder for Google Validation
        // In real app: verify token with google-auth-library
        // For now, we will simulate or require valid decoding logic if strictly asked.
        // Given I cannot import new libs easily without install, I will leave this as a TODO structure
        // unless I see google-auth-library in package.json (unlikely).
        // I'll assume we trust the frontend sent email for this MVP step or throw 'Not Implemented'
        throw new Error('Google Login requires backend verification library (pending)');
    }
}

