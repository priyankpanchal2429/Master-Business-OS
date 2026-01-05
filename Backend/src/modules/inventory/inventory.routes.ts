import { Router } from 'express';
import {
    createItem,
    createMovement,
    getItems,
    updateItem,
    deleteItem,
    getItemStock,
    getMovements
} from './inventory.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

import pool from '../../db';

const router = Router();

// Initialize Inventory Tables
const initInventoryTables = async () => {
    try {
        // 1. Inventory Items
        await pool.query(`
            CREATE TABLE IF NOT EXISTS inventory_items (
                id SERIAL PRIMARY KEY,
                sku VARCHAR(100) UNIQUE NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                current_stock INTEGER DEFAULT 0,
                unit_price NUMERIC(10, 2) DEFAULT 0,
                reorder_level INTEGER DEFAULT 5,
                category VARCHAR(100),
                image_url TEXT,
                deleted_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);

        // 2. Inventory Transactions
        await pool.query(`
            CREATE TABLE IF NOT EXISTS inventory_transactions (
                id SERIAL PRIMARY KEY,
                item_id INTEGER REFERENCES inventory_items(id),
                transaction_type VARCHAR(20) NOT NULL, -- IN, OUT, ADJUSTMENT
                quantity INTEGER NOT NULL,
                reference_id VARCHAR(100),
                notes TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        console.log('✓ Inventory tables initialized');
    } catch (err) {
        console.error('Failed to init inventory tables:', err);
    }
};

initInventoryTables();

router.use(protect);

// Items
router.post('/items', authorize('OWNER', 'ADMIN'), createItem);
router.get('/items', getItems); // All read
router.put('/items/:id', authorize('OWNER', 'ADMIN'), updateItem);
router.delete('/items/:id', authorize('OWNER', 'ADMIN'), deleteItem);

// Stock & Movements
router.post('/movements', authorize('OWNER', 'ADMIN'), createMovement);
router.get('/movements', getMovements); // All read
router.get('/stock/:id', getItemStock);

export default router;
