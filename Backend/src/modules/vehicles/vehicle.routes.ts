import { Router } from 'express';
import {
    getVehicles,
    getVehicle,
    createVehicle,
    updateVehicle,
    logRenewal,
    deleteVehicle
} from './vehicle.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Protect all vehicle routes
router.use(protect);

router.get('/', getVehicles);
router.post('/', createVehicle);
router.get('/:id', getVehicle);
router.put('/:id', updateVehicle);
router.post('/:id/renew', logRenewal);
router.delete('/:id', deleteVehicle);

export default router;
