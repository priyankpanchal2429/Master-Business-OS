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
    getEmployeeAttendanceHistory,
    getEmployeePayslipsHistory,
    getPayrollRecord
} from './payroll.controller';
// Middleware
import { protect } from '../../middlewares/auth.middleware';
import { checkResignedLock } from '../../middlewares/lockResigned.middleware';
import { getSettlement } from '../settlement/settlement.controller';

const router = Router();

router.use(protect);

// Admin / Owner Only Routes
router.post('/periods', createPeriod);
router.get('/periods', getPeriods);
router.get('/draft', getDraft);
router.get('/dashboard-stats', getDashboardStats);


// Optimized Data Fetching
router.get('/employees', getPayrollEmployees);
router.get('/attendance', getAttendanceLogs);
router.get('/employees/:id/attendance-history', getEmployeeAttendanceHistory);
router.get('/employees/:id/payslips-history', getEmployeePayslipsHistory);
router.get('/record/:id', getPayrollRecord);

router.post('/runs/calculate', calculateRun);
router.post('/runs/:id/finalize', finalizeRun);
router.get('/runs/:periodId', getPayslips);

// Routes from Settlement Module

// Block creation/updates for Resigned Employees
router.get('/settlement/:employeeId', getSettlement);
router.post('/record/ensure', checkResignedLock, ensureRecord);
router.put('/payslip/:id', checkResignedLock, updatePayslip);
router.post('/payslip/:id/timesheet', checkResignedLock, saveTimesheet);

export default router;
