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
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

// Items
router.post('/items', createItem);
router.get('/items', getItems); // All read
router.put('/items/:id', updateItem);
router.delete('/items/:id', deleteItem);

// Stock & Movements
router.post('/movements', createMovement);
router.get('/movements', getMovements); // All read
router.get('/stock/:id', getItemStock);

export default router;
