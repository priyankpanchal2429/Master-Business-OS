import { Router } from 'express';
import {
    createItem,
    createMovement,
    getItems,
    updateItem,
    deleteItem,
    getItemStock,
    getMovements
} from './inventory.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Items
router.post('/items', authorize('OWNER', 'ADMIN'), createItem);
router.get('/items', getItems); // All read
router.put('/items/:id', authorize('OWNER', 'ADMIN'), updateItem);
router.delete('/items/:id', authorize('OWNER', 'ADMIN'), deleteItem);

// Stock & Movements
router.post('/movements', authorize('OWNER', 'ADMIN'), createMovement);
router.get('/movements', getMovements); // All read
router.get('/stock/:id', getItemStock);

export default router;
