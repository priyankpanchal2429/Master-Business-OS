"use strict";
<<<<<<< Updated upstream
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = __importDefault(require("../../db"));
const router = (0, express_1.Router)();
// Initialize Payroll Table
const initPayroll = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS payroll_runs (
                id SERIAL PRIMARY KEY,
                run_month VARCHAR(7) NOT NULL,
                status VARCHAR(50) DEFAULT 'DRAFT',
                total_amount NUMERIC(12, 2) DEFAULT 0,
                employees_count INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
    }
    catch (err) {
        console.error('Failed to initialize Payroll table:', err);
    }
});
initPayroll();
// GET all payroll runs (History)
router.get('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.default.query('SELECT * FROM payroll_runs ORDER BY run_month DESC');
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ message: 'Error fetching payroll history' });
    }
}));
// GET Draft for a specific month (or create if not exists mock logic)
router.get('/draft', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    // For simplicity, just return a mock response format but ready for DB usage
    // In a real app, this would calculate from Employees table
    try {
        // Calculate potential payroll from active employees
        const empResult = yield db_1.default.query("SELECT COUNT(*) as count, SUM(salary) as total FROM employees WHERE status = 'Active'");
        const { count, total } = empResult.rows[0];
        res.json({
            status: 'DRAFT',
            month: new Date().toISOString().slice(0, 7), // Current YYYY-MM
            total: parseFloat(total) || 0,
            employees: parseInt(count) || 0
        });
    }
    catch (error) {
        res.status(500).json({ message: 'Error calculating draft payroll' });
    }
}));
// POST Finalize Payroll
router.post('/finalize', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { month, total, employees } = req.body;
        // Save to DB
        const result = yield db_1.default.query(`INSERT INTO payroll_runs (run_month, status, total_amount, employees_count) 
             VALUES ($1, 'FINALIZED', $2, $3) RETURNING *`, [month || new Date().toISOString().slice(0, 7), total || 0, employees || 0]);
        res.json({
            status: 'FINALIZED',
            transactionId: 'TXN-' + result.rows[0].id,
            data: result.rows[0]
        });
    }
    catch (error) {
        console.error('Error finalizing payroll:', error);
        res.status(500).json({ message: 'Error finalizing payroll' });
    }
}));
=======
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const payroll_controller_1 = require("./payroll.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Admin / Owner Only Routes
router.post('/periods', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.createPeriod);
router.get('/periods', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.getPeriods);
router.post('/runs/calculate', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.calculateRun);
router.post('/runs/:id/finalize', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.finalizeRun);
router.get('/runs/:periodId', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.getPayslips);
router.put('/payslip/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.updatePayslip);
// TODO: Staff route to view *own* payslips (not in current scope list but good to have)
// router.get('/my-payslips', ...)
>>>>>>> Stashed changes
exports.default = router;
