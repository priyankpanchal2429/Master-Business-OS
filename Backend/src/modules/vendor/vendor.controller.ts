import { Request, Response } from 'express';
import pool from '../../db';

export const lookupGST = async (req: Request, res: Response) => {
    const { gstIN } = req.params;

    if (!gstIN || gstIN.length !== 15) {
        return res.status(400).json({ success: false, error: 'Invalid GSTIN format' });
    }

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    const mockData = {
        name: "Acme Corp India Pvt Ltd",
        address: "123, Tech Park, Electronic City, Bangalore, Karnataka - 560100",
        tax_id: gstIN,
        contact_person: "Rajesh Kumar",
        email: "accounts@acmecorp.in",
        phone: "9876543210"
    };

    res.status(200).json({ success: true, data: mockData });
};

export const getVendors = async (req: Request, res: Response) => {
    try {
        const result = await pool.query('SELECT * FROM vendors ORDER BY name');
        res.status(200).json({ success: true, data: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to fetch vendors' });
    }
};

export const createVendor = async (req: Request, res: Response) => {
    try {
        const { name, contact_person, phone, email, address, tax_id } = req.body;
        const result = await pool.query(
            `INSERT INTO vendors (name, contact_person, phone, email, address, tax_id) 
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [name, contact_person, phone, email, address, tax_id]
        );
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(400).json({ success: false, error: 'Failed to create vendor' });
    }
};

export const updateVendor = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { name, contact_person, phone, email, address, tax_id } = req.body;
        const result = await pool.query(
            `UPDATE vendors 
             SET name = $1, contact_person = $2, phone = $3, email = $4, address = $5, tax_id = $6 
             WHERE id = $7 RETURNING *`,
            [name, contact_person, phone, email, address, tax_id, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, error: 'Vendor not found' });
        }

        res.status(200).json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to update vendor' });
    }
};

export const deleteVendor = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM vendors WHERE id = $1 RETURNING *', [id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, error: 'Vendor not found' });
        }

        res.status(200).json({ success: true, message: 'Vendor deleted successfully', data: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to delete vendor' });
    }
};
