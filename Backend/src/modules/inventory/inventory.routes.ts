import { Router } from 'express';
<<<<<<< Updated upstream
import pool from '../../db';

const router = Router();

// Initialize inventory table if it doesn't exist
const initTable = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS inventory (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                stock INTEGER DEFAULT 0,
                value NUMERIC(10, 2) DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);

        // Phase 1: Schema Extension (Safe Migration)
        const alterQueries = [
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS category VARCHAR(100)`,
            // Change in_use to VARCHAR. If it exists as boolean, this might error without the ALTER logic below.
            // For fresh installs:
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS in_use VARCHAR(255) DEFAULT ''`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(50)`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS vendor_name VARCHAR(150)`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS description TEXT`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS image_url TEXT`
        ];

        for (const query of alterQueries) {
            await pool.query(query);
        }

        // Phase 2: Explicit Migration for existing Boolean `in_use` columns
        // We use a separate catch block or check to handle the migration gracefully
        try {
            await pool.query(`
                ALTER TABLE inventory 
                ALTER COLUMN in_use TYPE VARCHAR(255) 
                USING CASE 
                    WHEN in_use::text = 'true' THEN 'In Use' 
                    WHEN in_use::text = 'false' THEN ''
                    ELSE in_use::text 
                END
            `);
            await pool.query(`ALTER TABLE inventory ALTER COLUMN in_use SET DEFAULT ''`);
        } catch (e) {
            // Ignore error if it's already varchar or other minor issues, 
            // verifying it's varchar is enough usually, but this 'try' covers the transition.
        }

        console.log('Inventory table schema verified/updated.');
    } catch (err) {
        console.error('Failed to initialize inventory table:', err);
    }
};

// Initialize table on module load
initTable();

// GET all inventory items
router.get('/', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM inventory ORDER BY id');
        res.json(result.rows);
    } catch (error: any) {
        console.error('Error fetching inventory:', error);
        res.status(500).json({ error: 'Failed to fetch inventory', details: error.message });
    }
});

// POST create new inventory item
router.post('/', async (req, res) => {
    try {
        const { name, stock, value, category, in_use, hsn_code, vendor_name, description, image_url } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }

        const result = await pool.query(
            `INSERT INTO inventory 
            (name, stock, value, category, in_use, hsn_code, vendor_name, description, image_url) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
            RETURNING *`,
            [
                name,
                stock || 0,
                value || 0,
                category || null,
                in_use || '', // Default to empty string
                hsn_code || null,
                vendor_name || null,
                description || null,
                image_url || null
            ]
        );

        res.status(201).json(result.rows[0]);
    } catch (error: any) {
        console.error('Error adding inventory item:', error);
        res.status(500).json({ error: 'Failed to add item', details: error.message });
    }
});

// PUT update inventory item
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, category, in_use, hsn_code, vendor_name, description, image_url } = req.body;

        const result = await pool.query(
            `UPDATE inventory SET 
                name = COALESCE($1, name),
                category = COALESCE($2, category),
                in_use = COALESCE($3, in_use),
                hsn_code = COALESCE($4, hsn_code),
                vendor_name = COALESCE($5, vendor_name),
                description = COALESCE($6, description),
                image_url = COALESCE($7, image_url),
                updated_at = NOW()
            WHERE id = $8 RETURNING *`,
            [name, category, in_use, hsn_code, vendor_name, description, image_url, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }

        res.json(result.rows[0]);
    } catch (error: any) {
        console.error('Error updating inventory item:', error);
        res.status(500).json({ error: 'Failed to update item', details: error.message });
    }
});

// POST adjust stock
router.post('/adjust', async (req, res) => {
    try {
        const { id, quantity } = req.body;

        if (!id || quantity === undefined) {
            return res.status(400).json({ error: 'id and quantity are required' });
        }

        const result = await pool.query(
            'UPDATE inventory SET stock = stock + $1, updated_at = NOW() WHERE id = $2 RETURNING *',
            [quantity, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }

        res.json({ success: true, item: result.rows[0] });
    } catch (error: any) {
        console.error('Error adjusting stock:', error);
        res.status(500).json({ error: 'Failed to adjust stock', details: error.message });
    }
});

// DELETE inventory item
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM inventory WHERE id = $1 RETURNING *', [id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }

        res.json({ success: true, deleted: result.rows[0] });
    } catch (error: any) {
        console.error('Error deleting inventory item:', error);
        res.status(500).json({ error: 'Failed to delete item', details: error.message });
    }
});
=======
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

const router = Router();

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
>>>>>>> Stashed changes

export default router;
