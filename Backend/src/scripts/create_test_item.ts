
// MOCK ENV VARS TO PASS VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'temp_secret_for_verification';

import pool from '../db';
import { InventoryService } from '../modules/inventory/inventory.service';

async function createTestItem() {
    console.log('--- CREATING TEST INVENTORY ITEM ---');
    try {
        // 1. Get a random user ID for "Actor"
        const userRes = await pool.query('SELECT id FROM users LIMIT 1');
        if (userRes.rowCount === 0) {
            console.error('CRITICAL: No users found. Cannot create item without actor.');
            process.exit(1);
        }
        const actorId = userRes.rows[0].id;

        // 2. Create Item
        const newItem = await InventoryService.createItem(actorId, {
            name: 'TEST ITEM - DATA TRACE',
            description: 'Created by verify script to test data flow',
            unit_price: 99.99,
            reorder_level: 10,
            // SKU should be auto-generated
        });

        console.log('SUCCESS: Item Created');
        console.log(newItem);

    } catch (err) {
        console.error('CREATION FAILED:', err);
    } finally {
        await pool.end();
    }
}

createTestItem();
