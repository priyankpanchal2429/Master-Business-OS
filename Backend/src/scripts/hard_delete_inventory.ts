
// MOCK ENV VARS FOR VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = 'mock_secret';
process.env.JWT_EXPIRES_IN = '1d';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import pool from '../db';

async function hardDeleteInventory() {
    console.log('--- HARD DELETE INVENTORY ---');
    try {
        const checkRes = await pool.query('SELECT COUNT(*) FROM inventory_items WHERE deleted_at IS NOT NULL');
        console.log(`Found ${checkRes.rows[0].count} items to delete.`);

        if (parseInt(checkRes.rows[0].count) > 0) {
            const res = await pool.query('DELETE FROM inventory_items WHERE deleted_at IS NOT NULL');
            console.log(`Successfully deleted ${res.rowCount} items.`);
        } else {
            console.log('No items to delete.');
        }
    } catch (err) {
        console.error('Delete Failed:', err);
    } finally {
        await pool.end();
    }
}

hardDeleteInventory();
