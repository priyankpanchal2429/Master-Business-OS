import { Router } from 'express';
import {
    searchCatalog,
    getFrequentCatalogItems,
    listFloorOrders,
    createFloorOrderBatch,
    updateFloorOrder,
    completeFloorOrders,
    markVendorOrdered,
    deleteFloorOrder,
    bulkDeleteFloorOrders
} from './floorOrder.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

router.get('/catalog', searchCatalog);
router.get('/frequent', getFrequentCatalogItems);
router.get('/', listFloorOrders);
router.post('/batch', createFloorOrderBatch);
router.post('/bulk-delete', bulkDeleteFloorOrders);
router.patch('/vendor-ordered', markVendorOrdered);
router.patch('/complete', completeFloorOrders);
router.patch('/:id', updateFloorOrder);
router.delete('/:id', deleteFloorOrder);

export default router;
