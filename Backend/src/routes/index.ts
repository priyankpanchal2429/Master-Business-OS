import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import employeeRoutes from '../modules/employees/employees.routes';
import payrollRoutes from '../modules/payroll/payroll.routes';
import inventoryRoutes from '../modules/inventory/inventory.routes';
import reportsRoutes from '../modules/reports/reports.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/employees', employeeRoutes);
router.use('/payroll', payrollRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/reports', reportsRoutes);

export default router;
