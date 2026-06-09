import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import { 
    getSheets, 
    getSheetById, 
    createSheet, 
    updateSheet, 
    deleteSheet 
} from './customerParts.controller';

const router = Router();

router.use(protect);

router.route('/')
    .get(getSheets)
    .post(createSheet);

router.route('/:id')
    .get(getSheetById)
    .put(updateSheet)
    .delete(deleteSheet);

export default router;
