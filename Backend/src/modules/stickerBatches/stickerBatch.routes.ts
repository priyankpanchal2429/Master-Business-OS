import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import { 
    getBatches, 
    getBatchById, 
    createBatch, 
    updateBatch, 
    deleteBatch 
} from './stickerBatch.controller';

const router = Router();

router.use(protect);

router.route('/')
    .get(getBatches)
    .post(createBatch);

router.route('/:id')
    .get(getBatchById)
    .put(updateBatch)
    .delete(deleteBatch);

export default router;
