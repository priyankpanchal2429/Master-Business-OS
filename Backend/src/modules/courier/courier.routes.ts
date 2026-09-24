import { Router } from 'express';
import {
    checkCourierRate,
    getCourierSettings,
    updateCourierSettings,
    getCourierPincodes,
    saveCourierPincode,
} from './courier.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Protect all courier routes with JWT authentication
router.use(protect);

router.get('/check', checkCourierRate);
router.get('/settings', getCourierSettings);
router.put('/settings', updateCourierSettings);
router.get('/pincodes', getCourierPincodes);
router.post('/pincodes', saveCourierPincode);

export default router;
