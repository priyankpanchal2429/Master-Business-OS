import { Router } from 'express';
import {
    getTodayRegister,
    getRegisterByDate,
    setOpeningBalance,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    setClosingBalance,
    reopenDay,
    getMonthlySummary,
} from './dailyCash.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// All daily cash routes require authentication
router.use(protect);

router.get('/today', getTodayRegister);
router.get('/summary', getMonthlySummary);
router.get('/date/:date', getRegisterByDate);
router.post('/opening', setOpeningBalance);
router.post('/transaction', addTransaction);
router.put('/transaction/:transactionId', updateTransaction);
router.delete('/transaction/:transactionId', deleteTransaction);
router.post('/closing', setClosingBalance);
router.post('/reopen', reopenDay);

export default router;
