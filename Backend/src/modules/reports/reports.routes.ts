import { Router } from 'express';
import {
    getEmployeeReport,
    getPayrollSummary,
    getEmployeePayrollHistory,
    getInventoryReport,
    getAuditLogs
} from './reports.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Reports
router.get('/employees', authorize('OWNER', 'ADMIN'), getEmployeeReport);
router.get('/payroll', authorize('OWNER', 'ADMIN'), getPayrollSummary);
router.get('/payroll/:employeeId', authorize('OWNER', 'ADMIN'), getEmployeePayrollHistory);
router.get('/inventory', authorize('OWNER', 'ADMIN'), getInventoryReport);
router.get('/audit', authorize('OWNER', 'ADMIN'), getAuditLogs);

export default router;
