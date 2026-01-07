
import dotenv from 'dotenv';
import path from 'path';
import { Pool } from 'pg';

// Expecting to run from Backend/ folder
dotenv.config({ path: path.join(process.cwd(), '.env'), override: true });

const url = process.env.DATABASE_URL || '';
try {
    const parsed = new URL(url);
    console.log('DEBUG Hostname:', parsed.hostname);
} catch (e) {
    console.log('DEBUG: Invalid URL');
}

const pool = new Pool({
    connectionString: url,
    ssl: { rejectUnauthorized: false }
});

const migrateInventory = async () => {
    try {
        console.log('🔄 Starting Inventory Migration...');
        console.log('DB URL:', process.env.DATABASE_URL ? 'Loaded' : 'Missing');

        // Add columns if they don't exist
        const columns = [
            'ADD COLUMN IF NOT EXISTS image_url TEXT',
            'ADD COLUMN IF NOT EXISTS category TEXT DEFAULT \'General\'',
            'ADD COLUMN IF NOT EXISTS vendor_name TEXT',
            'ADD COLUMN IF NOT EXISTS hsn_code TEXT',
            'ADD COLUMN IF NOT EXISTS in_use TEXT'
        ];

        for (const col of columns) {
            await pool.query(`ALTER TABLE inventory_items ${col}`);
            console.log(`✅ Executed: ${col}`);
        }

        console.log('🎉 Migration Completed Successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration Failed:', err);
        process.exit(1);
    }
};

migrateInventory();
