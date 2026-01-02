import { Router } from 'express';
import pool from '../../db';

const router = Router();

// Initialize inventory table if it doesn't exist
const initTable = async () => {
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
};

// Initialize table on module load
initTable().catch(err => console.error('Failed to initialize inventory table:', err));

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
        const { name, stock, value } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }

        const result = await pool.query(
            'INSERT INTO inventory (name, stock, value) VALUES ($1, $2, $3) RETURNING *',
            [name, stock || 0, value || 0]
        );

        res.status(201).json(result.rows[0]);
    } catch (error: any) {
        console.error('Error adding inventory item:', error);
        res.status(500).json({ error: 'Failed to add item', details: error.message });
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

export default router;
