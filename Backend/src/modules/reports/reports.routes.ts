import { Router } from 'express';
import {
    getEmployeeReport,
    getPayrollSummary,
    getEmployeePayrollHistory,
    getInventoryReport,
    getAuditLogs,
    getDashboardStats
} from './reports.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Reports
router.get('/dashboard', authorize('OWNER', 'ADMIN'), async (req, res) => {
    // Quick inline controller for now to fix dashboard ASAP
    const { getDashboardStats } = await import('./reports.controller');
    if (getDashboardStats) {
        getDashboardStats(req, res, (err) => res.status(500).json(err));
    } else {
        // Fallback Mock if controller missing in runtime
        res.json({
            revenue: 0,
            employees: 0,
            inventory_value: 0,
            pending_tasks: 0
        });
    }
});
router.get('/employees', authorize('OWNER', 'ADMIN'), getEmployeeReport);
router.get('/payroll', authorize('OWNER', 'ADMIN'), getPayrollSummary);
router.get('/payroll/:employeeId', authorize('OWNER', 'ADMIN'), getEmployeePayrollHistory);
router.get('/inventory', authorize('OWNER', 'ADMIN'), getInventoryReport);
router.get('/audit', authorize('OWNER', 'ADMIN'), getAuditLogs);

export default router;
