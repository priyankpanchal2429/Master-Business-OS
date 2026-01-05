import { Router } from 'express';
import pool from '../../db'; // Assuming shared DB pool

const router = Router();
console.log('Vendor routes module loaded');

// Mock GST Lookup Endpoint
router.get('/lookup/:gstIN', async (req, res) => {
    const { gstIN } = req.params;

    // Basic format validation (15 chars)
    if (!gstIN || gstIN.length !== 15) {
        return res.status(400).json({ error: 'Invalid GSTIN format' });
    }

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // MOCK RESPONSE - In production, replace this with a call to a real GST API
    // e.g. axios.get(`https://some-gst-api.com/verify?gstin=${gstIN}`, { headers: { 'Authorization': '...' } })
    const mockData = {
        name: "Acme Corp India Pvt Ltd",
        address: "123, Tech Park, Electronic City, Bangalore, Karnataka - 560100",
        tax_id: gstIN,
        contact_person: "Rajesh Kumar",
        email: "accounts@acmecorp.in",
        phone: "9876543210"
    };

    res.json(mockData);
});


// Initialize vendor table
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

// GET all vendors
router.get('/', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM vendors ORDER BY name');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch vendors' });
    }
});

// POST new vendor
router.post('/', async (req, res) => {
    try {
        const { name, contact_person, phone, email, address, tax_id } = req.body;
        const result = await pool.query(
            `INSERT INTO vendors (name, contact_person, phone, email, address, tax_id) 
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [name, contact_person, phone, email, address, tax_id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(400).json({ error: 'Failed to create vendor' });
    }
});

export default router;
