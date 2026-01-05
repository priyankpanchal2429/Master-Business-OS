import { Router } from 'express';
<<<<<<< Updated upstream
import pool from '../../db';

const router = Router();

// Initialize Payroll Table
const initPayroll = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS payroll_runs (
                id SERIAL PRIMARY KEY,
                run_month VARCHAR(7) NOT NULL,
                status VARCHAR(50) DEFAULT 'DRAFT',
                total_amount NUMERIC(12, 2) DEFAULT 0,
                employees_count INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
    } catch (err) {
        console.error('Failed to initialize Payroll table:', err);
    }
};

initPayroll();

// GET all payroll runs (History)
router.get('/', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM payroll_runs ORDER BY run_month DESC');
        res.json(result.rows);
    } catch (error: any) {
        res.status(500).json({ message: 'Error fetching payroll history' });
    }
});

// GET Draft for a specific month (or create if not exists mock logic)
router.get('/draft', async (req, res) => {
    // For simplicity, just return a mock response format but ready for DB usage
    // In a real app, this would calculate from Employees table
    try {
        // Calculate potential payroll from active employees
        const empResult = await pool.query("SELECT COUNT(*) as count, SUM(salary) as total FROM employees WHERE status = 'Active'");
        const { count, total } = empResult.rows[0];

        res.json({
            status: 'DRAFT',
            month: new Date().toISOString().slice(0, 7), // Current YYYY-MM
            total: parseFloat(total) || 0,
            employees: parseInt(count) || 0
        });
    } catch (error: any) {
        res.status(500).json({ message: 'Error calculating draft payroll' });
    }
});

// POST Finalize Payroll
router.post('/finalize', async (req, res) => {
    try {
        const { month, total, employees } = req.body;

        // Save to DB
        const result = await pool.query(
            `INSERT INTO payroll_runs (run_month, status, total_amount, employees_count) 
             VALUES ($1, 'FINALIZED', $2, $3) RETURNING *`,
            [month || new Date().toISOString().slice(0, 7), total || 0, employees || 0]
        );

        res.json({
            status: 'FINALIZED',
            transactionId: 'TXN-' + result.rows[0].id,
            data: result.rows[0]
        });
    } catch (error: any) {
        console.error('Error finalizing payroll:', error);
        res.status(500).json({ message: 'Error finalizing payroll' });
    }
});
=======
import {
    createPeriod,
    calculateRun,
    finalizeRun,
    getPeriods,
    getPayslips,
    updatePayslip
} from './payroll.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Only Routes
router.post('/periods', authorize('OWNER', 'ADMIN'), createPeriod);
router.get('/periods', authorize('OWNER', 'ADMIN'), getPeriods);

router.post('/runs/calculate', authorize('OWNER', 'ADMIN'), calculateRun);
router.post('/runs/:id/finalize', authorize('OWNER', 'ADMIN'), finalizeRun);
router.get('/runs/:periodId', authorize('OWNER', 'ADMIN'), getPayslips);

router.put('/payslip/:id', authorize('OWNER', 'ADMIN'), updatePayslip);

// TODO: Staff route to view *own* payslips (not in current scope list but good to have)
// router.get('/my-payslips', ...)
>>>>>>> Stashed changes

export default router;
