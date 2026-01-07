
// MOCK ENV VARS TO PASS VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'temp_secret_for_verification';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

import pool from '../db';
import { query } from '../db';

async function verifyCounts() {
    const tables = ['inventory_items', 'employees', 'payroll_periods', 'vendors'];

    console.log('--- DATABASE VERIFICATION PHASE ---');
    console.log('DB URL (First 30 chars):', (process.env.DATABASE_URL || 'UNDEFINED').substring(0, 30));

    try {
        for (const table of tables) {
            // Check if table exists first to avoid crashing on missing tables
            const tableExists = await pool.query(`SELECT to_regclass('public.${table}')`);
            if (!tableExists.rows[0].to_regclass) {
                console.log(`Table '${table}': DOES NOT EXIST`);
                continue;
            }

            const countRes = await pool.query(`SELECT COUNT(*) FROM ${table}`);
            const sampleRes = await pool.query(`SELECT * FROM ${table} LIMIT 3`);

            console.log(`Table: ${table}`);
            console.log(`Row Count: ${countRes.rows[0].count}`);
            if (sampleRes.rows.length > 0) {
                console.log('Sample IDs:', sampleRes.rows.map(r => r.id).join(', '));
            } else {
                console.log('Sample Data: NONE');
            }
            console.log('-----------------------------------');
        }
    } catch (err) {
        console.error('Database Verification Failed:', err);
    } finally {
        await pool.end();
    }
}

verifyCounts();
