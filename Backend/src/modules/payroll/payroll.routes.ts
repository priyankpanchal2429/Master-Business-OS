import { Router } from 'express';
import {
    createPeriod,
    calculateRun,
    finalizeRun,
    getPayslips,
    updatePayslip,
    getDraft,
    getPeriods
} from './payroll.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Only Routes
router.post('/periods', authorize('OWNER', 'ADMIN'), createPeriod);
router.get('/periods', authorize('OWNER', 'ADMIN'), getPeriods);
router.get('/draft', authorize('OWNER', 'ADMIN'), getDraft);

router.post('/runs/calculate', authorize('OWNER', 'ADMIN'), calculateRun);
router.post('/runs/:id/finalize', authorize('OWNER', 'ADMIN'), finalizeRun);
router.get('/runs/:periodId', authorize('OWNER', 'ADMIN'), getPayslips);

router.put('/payslip/:id', authorize('OWNER', 'ADMIN'), updatePayslip);

export default router;
