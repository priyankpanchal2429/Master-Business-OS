import { Router } from 'express';
import {
    createPeriod,
    calculateRun,
    finalizeRun,
    getPayslips,
    saveTimesheet,
    updatePayslip,
    getDraft,
    getPeriods,
    ensureRecord,
    getDashboardStats,
    getPayrollEmployees,
    getAttendanceLogs,
    getBonusStats,
    getBonusByEmployee,
    getUnpaidObligations
} from './payroll.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Only Routes
router.post('/periods', createPeriod);
router.get('/periods', getPeriods);
router.get('/draft', getDraft);
router.get('/dashboard-stats', getDashboardStats);
router.get('/stats/bonus', getBonusStats);
router.get('/stats/bonus/employees', getBonusByEmployee);
router.get('/unpaid-obligations', getUnpaidObligations);

// Optimized Data Fetching
router.get('/employees', getPayrollEmployees);
router.get('/attendance', getAttendanceLogs);

router.post('/runs/calculate', calculateRun);
router.post('/runs/:id/finalize', finalizeRun);
router.get('/runs/:periodId', getPayslips);

router.post('/record/ensure', ensureRecord);
router.put('/payslip/:id', updatePayslip);
router.post('/payslip/:id/timesheet', saveTimesheet);

export default router;
