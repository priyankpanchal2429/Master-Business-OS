import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
    getPriceLists,
    getPriceListById,
    createPriceList,
    updatePriceList,
    deletePriceList
} from './priceList.controller';

const router = Router();

router.use(protect);

router.route('/')
    .get(getPriceLists)
    .post(createPriceList);

router.route('/:id')
    .get(getPriceListById)
    .put(updatePriceList)
    .delete(deletePriceList);

export default router;
