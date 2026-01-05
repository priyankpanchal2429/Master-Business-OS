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
router.get('/dashboard', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Aggregate Real Data from Tables
        const [empRes, invRes] = yield Promise.all([
            db_1.default.query('SELECT COUNT(*) as count FROM employees WHERE status = \'Active\''),
            db_1.default.query('SELECT SUM(stock * value) as total_value FROM inventory'),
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
    }
    catch (error) {
        console.error('Error fetching dashboard reports:', error);
        res.status(500).json({ message: 'Error fetching reports' });
    }
}));
=======
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const reports_controller_1 = require("./reports.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Admin / Owner Reports
router.get('/employees', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), reports_controller_1.getEmployeeReport);
router.get('/payroll', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), reports_controller_1.getPayrollSummary);
router.get('/payroll/:employeeId', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), reports_controller_1.getEmployeePayrollHistory);
router.get('/inventory', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), reports_controller_1.getInventoryReport);
router.get('/audit', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), reports_controller_1.getAuditLogs);
>>>>>>> Stashed changes
exports.default = router;
