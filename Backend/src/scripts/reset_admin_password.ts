
// MOCK ENV VARS
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = 'mock_secret';
process.env.JWT_EXPIRES_IN = '1d';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import pool from '../db';
import bcrypt from 'bcryptjs';

async function resetPassword() {
    console.log('--- RESETTING ADMIN PASSWORD ---');
    try {
        const email = 'admin@master.com';
        const newPassword = 'password';
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        const res = await pool.query(
            `UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id, email`,
            [hash, email]
        );

        if ((res.rowCount || 0) > 0) {
            console.log(`✅ Password for ${email} has been reset to: '${newPassword}'`);
        } else {
            console.log(`❌ User ${email} not found.`);
        }

    } catch (err) {
        console.error('Reset Failed:', err);
    } finally {
        await pool.end();
    }
}

resetPassword();
