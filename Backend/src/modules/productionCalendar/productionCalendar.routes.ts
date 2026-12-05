import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
    createFactoryHoliday,
    createProductionOrder,
    deleteFactoryHoliday,
    deleteProductionOrder,
    getProductionOverview,
    updateProductionOrder
} from './productionCalendar.controller';

const router = Router();

router.use(protect);

router.get('/overview', getProductionOverview);
router.post('/orders', createProductionOrder);
router.patch('/orders/:id', updateProductionOrder);
router.delete('/orders/:id', deleteProductionOrder);
router.post('/holidays', createFactoryHoliday);
router.delete('/holidays/:id', deleteFactoryHoliday);

export default router;
