import { Router } from 'express';
import { getVendors, createVendor, lookupGST, updateVendor, deleteVendor } from './vendor.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();
console.log('Vendor routes module loaded');

// Apply Auth to all
router.use(protect);

router.get('/lookup/:gstIN', lookupGST);
router.get('/', getVendors);
router.post('/', createVendor);
router.put('/:id', updateVendor);
router.delete('/:id', deleteVendor);

export default router;
