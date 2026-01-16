import { Router } from 'express';
import {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deleteEmployee
} from './employee.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Apply Auth to all
router.use(protect);

// Routes
router.post('/', createEmployee);
router.get('/', getEmployees); // Controller handles filtering
router.get('/:id', getEmployeeById);

router.put('/:id', updateEmployee);
router.delete('/:id', deleteEmployee);

export default router;
