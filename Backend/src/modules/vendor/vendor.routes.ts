import { Router } from 'express';
import { getVendors, createVendor, lookupGST, updateVendor, deleteVendor } from './vendor.controller';
import pool from '../../db';

const router = Router();
console.log('Vendor routes module loaded');

// Initialize vendor table (Keep generic init here or move to db.ts, keeping here for now)
const initTable = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS vendors (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                contact_person VARCHAR(150),
                phone VARCHAR(50),
                email VARCHAR(150),
                address TEXT,
                tax_id VARCHAR(50),
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
    } catch (err) {
        console.error('Failed to init vendors table:', err);
    }
};
initTable();

router.get('/lookup/:gstIN', lookupGST);
router.get('/', getVendors);
router.post('/', createVendor);
router.put('/:id', updateVendor);
router.delete('/:id', deleteVendor);

export default router;
