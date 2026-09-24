import { Router } from 'express';
import {
    checkCourierRate,
    getCourierSettings,
    updateCourierSettings,
    getCourierPincodes,
    saveCourierPincode,
    getNearestOffice,
    getCourierOffices,
} from './courier.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Protect all courier routes with JWT authentication
router.use(protect);

router.get('/check', checkCourierRate);
router.get('/nearest-office', getNearestOffice);
router.get('/offices', getCourierOffices);
router.get('/settings', getCourierSettings);
router.put('/settings', updateCourierSettings);
router.get('/pincodes', getCourierPincodes);
router.post('/pincodes', saveCourierPincode);

export default router;
