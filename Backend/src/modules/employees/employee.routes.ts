import { Router } from 'express';
import {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deleteEmployee
} from './employee.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

// Apply Auth to all
router.use(protect);

// Routes
router.post('/', authorize('OWNER', 'ADMIN'), createEmployee);
router.get('/', getEmployees); // Controller handles filtering
router.get('/:id', getEmployeeById);

router.put('/:id', authorize('OWNER', 'ADMIN'), updateEmployee);
router.delete('/:id', authorize('OWNER', 'ADMIN'), deleteEmployee);

export default router;
