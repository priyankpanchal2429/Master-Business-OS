
// MOCK ENV VARS
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = 'mock_secret';
process.env.JWT_EXPIRES_IN = '1d';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import pool from '../db';

async function fixSchema() {
    console.log('--- FIXING SCHEMA ---');
    try {
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'ACTIVE'`);
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP`);

        // Fix Password
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)`);

        // Migrate old passwords if they exist (assuming 'password' column exists and has plain text or hash)
        // Note: In a real scenario, we'd check if 'password' column exists. 
        // For now, let's just add the column. The logic in auth.service will handle the rest or we can seed.

        console.log('✅ Schema Updated: added status, deleted_at, last_login, password_hash');
    } catch (err) {
        console.error('Migration Failed:', err);
    } finally {
        await pool.end();
    }
}

fixSchema();
