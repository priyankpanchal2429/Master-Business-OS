import { Router } from 'express';
import {
    getEmployeeReport,
    getPayrollSummary,
    getEmployeePayrollHistory,
    getInventoryReport,
    getAuditLogs,
    getDashboardStats
} from './reports.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Reports
router.get('/dashboard', getDashboardStats);
router.get('/employees', getEmployeeReport);
router.get('/payroll', getPayrollSummary);
router.get('/payroll/:employeeId', getEmployeePayrollHistory);
router.get('/inventory', getInventoryReport);
router.get('/audit', getAuditLogs);

export default router;
