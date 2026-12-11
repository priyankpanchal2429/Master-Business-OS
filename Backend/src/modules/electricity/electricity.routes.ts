import { Router } from 'express';
import {
    getMeters,
    createMeter,
    updateMeter,
    logNewBill,
    markBillPaid,
    markBillUnpaid,
    deleteHistoryBill,
    deleteMeter
} from './electricity.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

router.get('/', getMeters);
router.post('/', createMeter);
router.put('/:id', updateMeter);
router.post('/:id/bill', logNewBill);
router.patch('/:id/pay', markBillPaid);
router.patch('/:id/unpay', markBillUnpaid);
router.delete('/:id/history/:billId', deleteHistoryBill);
router.delete('/:id', deleteMeter);

export default router;
