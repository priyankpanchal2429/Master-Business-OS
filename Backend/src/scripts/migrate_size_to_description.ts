/**
 * Migration Script: Move InventoryItem `size` text into `description` and clear `size`.
 *
 * Run with: npx ts-node src/scripts/migrate_size_to_description.ts
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });
dotenv.config({ path: path.join(__dirname, '../../../.env') });

import { InventoryService } from '../modules/inventory/inventory.service';

async function migrate() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        throw new Error('MONGODB_URI not found in environment');
    }

    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    const summary = await InventoryService.migrateSizeToDescription();
    console.log(`Size-to-description migration complete:`, summary);

    await mongoose.disconnect();
}

migrate().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
