// MOCK ENV VARS FOR VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = 'mock_secret';
process.env.JWT_EXPIRES_IN = '1d';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import pool from '../db';

async function listInventory() {
    console.log('--- INVENTORY DEBUG ---');
    try {
        const res = await pool.query('SELECT * FROM inventory_items ORDER BY id ASC');
        console.table(res.rows);
        console.log(`Total Count: ${res.rowCount}`);
    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

listInventory();
