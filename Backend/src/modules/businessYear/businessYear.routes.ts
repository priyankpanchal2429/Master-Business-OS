import { Router } from 'express';
import {
    getAllYears,
    getActiveYear,
    createYear,
    updateYear,
    activateYear,
    checkFreezeStatus,
} from './businessYear.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Routes require authentication
router.use(protect);

router.get('/', getAllYears);
router.get('/active', getActiveYear);
router.get('/freeze-status', checkFreezeStatus);
router.post('/', createYear);
router.put('/:id', updateYear);
router.post('/:id/activate', activateYear);

export default router;
