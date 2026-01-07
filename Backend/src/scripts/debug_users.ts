
// MOCK ENV VARS
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = 'mock_secret';

import pool from '../db';
import bcrypt from 'bcryptjs';

async function listUsers() {
    console.log('--- USER DEBUG ---');
    try {
        const res = await pool.query('SELECT id, email, role, status, password_hash FROM users');
        console.table(res.rows.map(u => ({ ...u, password_hash: u.password_hash ? 'HASHED' : 'NULL' })));

        // Verify default admin password
        const admin = res.rows.find(u => u.email === 'admin@master.com');
        if (admin) {
            const isMatch = await bcrypt.compare('password', admin.password_hash);
            console.log(`Password check for admin@master.com (expect 'password'): ${isMatch ? 'MATCH ✅' : 'FAIL ❌'}`);
        }

    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

listUsers();
