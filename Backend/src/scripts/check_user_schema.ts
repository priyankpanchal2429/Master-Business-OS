
// MOCK ENV VARS TO PASS VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'temp_secret_for_verification';

import pool from '../db';

async function checkSchema() {
    console.log('--- CHECKING USERS SCHEMA ---');
    try {
        const res = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'users' AND column_name = 'id'
        `);
        console.log('Users ID Type:', res.rows[0]);

        const sample = await pool.query('SELECT id FROM users LIMIT 1');
        console.log('Sample User ID:', sample.rows[0]);

    } catch (err) {
        console.error('SCHEMA CHECK FAILED:', err);
    } finally {
        await pool.end();
    }
}

checkSchema();
