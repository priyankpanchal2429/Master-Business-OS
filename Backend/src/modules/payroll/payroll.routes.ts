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
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Admin / Owner Only Routes
router.post('/periods', createPeriod);
router.get('/periods', getPeriods);
router.get('/draft', getDraft);

router.post('/runs/calculate', calculateRun);
router.post('/runs/:id/finalize', finalizeRun);
router.get('/runs/:periodId', getPayslips);

router.put('/payslip/:id', updatePayslip);

export default router;
