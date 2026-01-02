import { Router } from 'express';
import pool from '../../db';

const router = Router();

router.get('/dashboard', async (req, res) => {
    try {
        // Aggregate Real Data from Tables
        const [empRes, invRes] = await Promise.all([
            pool.query('SELECT COUNT(*) as count FROM employees WHERE status = \'Active\''),
            pool.query('SELECT SUM(stock * value) as total_value FROM inventory'),
        ]);

        const employeesCount = parseInt(empRes.rows[0].count) || 0;
        const inventoryValue = parseFloat(invRes.rows[0].total_value) || 0;

        // Mocking revenue for now as we don't have sales table yet
        // But Inventory and Employees are REAL

        res.json({
            revenue: 54000, // Revenue still mocked until Sales module exists
            employees: employeesCount,
            inventory_value: inventoryValue,
            pending_tasks: 5 // Mocked until Tasks module exists
        });
    } catch (error: any) {
        console.error('Error fetching dashboard reports:', error);
        res.status(500).json({ message: 'Error fetching reports' });
    }
});

export default router;
