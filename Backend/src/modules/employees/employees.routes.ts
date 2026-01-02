import { Router } from 'express';
import pool from '../../db';

const router = Router();

// Initialize Employees Table
const initEmployees = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS employees (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                role VARCHAR(100),
                department VARCHAR(100),
                status VARCHAR(50) DEFAULT 'Active',
                email VARCHAR(255),
                phone VARCHAR(50),
                salary NUMERIC(10, 2),
                joining_date DATE DEFAULT CURRENT_DATE,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
    } catch (err) {
        console.error('Failed to initialize Employees table:', err);
    }
};

initEmployees();

// GET all employees
router.get('/', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM employees ORDER BY id');
        res.json(result.rows);
    } catch (error: any) {
        res.status(500).json({ message: 'Error fetching employees' });
    }
});

// GET single employee
router.get('/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
        if (result.rowCount === 0) return res.status(404).json({ message: 'Employee not found' });
        res.json(result.rows[0]);
    } catch (error: any) {
        res.status(500).json({ message: 'Error fetching employee' });
    }
});

// POST create employee
router.post('/', async (req, res) => {
    try {
        const { name, role, department, status, email, phone, salary } = req.body;
        const result = await pool.query(
            `INSERT INTO employees (name, role, department, status, email, phone, salary) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [name, role, department, status || 'Active', email, phone, salary]
        );
        res.status(201).json(result.rows[0]);
    } catch (error: any) {
        console.error('Error creating employee:', error);
        res.status(500).json({ message: 'Error creating employee' });
    }
});

// PUT update employee
router.put('/:id', async (req, res) => {
    try {
        const { name, role, department, status, email, phone, salary } = req.body;
        const result = await pool.query(
            `UPDATE employees 
             SET name = COALESCE($1, name), 
                 role = COALESCE($2, role), 
                 department = COALESCE($3, department), 
                 status = COALESCE($4, status),
                 email = COALESCE($5, email),
                 phone = COALESCE($6, phone),
                 salary = COALESCE($7, salary)
             WHERE id = $8 RETURNING *`,
            [name, role, department, status, email, phone, salary, req.params.id]
        );

        if (result.rowCount === 0) return res.status(404).json({ message: 'Employee not found' });
        res.json(result.rows[0]);
    } catch (error: any) {
        res.status(500).json({ message: 'Error updating employee' });
    }
});

export default router;
