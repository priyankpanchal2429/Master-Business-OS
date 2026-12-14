import { Router } from 'express';
import {
    getPolicies,
    getPolicy,
    createPolicy,
    updatePolicy,
    logRenewal,
    deletePolicy,
} from './insurancePolicy.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

router.get('/', getPolicies);
router.post('/', createPolicy);
router.get('/:id', getPolicy);
router.put('/:id', updatePolicy);
router.post('/:id/renew', logRenewal);
router.delete('/:id', deletePolicy);

export default router;
