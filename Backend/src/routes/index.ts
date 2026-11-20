import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import employeeRoutes from '../modules/employees/employee.routes';
import payrollRoutes from '../modules/payroll/payroll.routes';
import inventoryRoutes from '../modules/inventory/inventory.routes';
import reportsRoutes from '../modules/reports/reports.routes';
import vendorRoutes from '../modules/vendor/vendor.routes';
import machineRoutes from '../modules/machines/machine.routes';
import customerPartsRoutes from '../modules/customerParts/customerParts.routes';
import stickerBatchRoutes from '../modules/stickerBatches/stickerBatch.routes';
import priceListRoutes from '../modules/priceLists/priceList.routes';
import aiAuditorRoutes from '../modules/aiAuditor/aiAuditor.routes';
import factoryLogRoutes from '../modules/factoryLog/factoryLog.routes';
import dailyCashRoutes from '../modules/dailyCash/dailyCash.routes';
import businessYearRoutes from '../modules/businessYear/businessYear.routes';
import vehicleRoutes from '../modules/vehicles/vehicle.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/employees', employeeRoutes);
router.use('/payroll', payrollRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/reports', reportsRoutes);
router.use('/vendors', vendorRoutes);
router.use('/machines', machineRoutes);
router.use('/customer-parts', customerPartsRoutes);
router.use('/sticker-batches', stickerBatchRoutes);
router.use('/price-lists', priceListRoutes);
router.use('/ai-auditor', aiAuditorRoutes);
router.use('/factory-log', factoryLogRoutes);
router.use('/daily-cash', dailyCashRoutes);
router.use('/business-years', businessYearRoutes);
router.use('/vehicles', vehicleRoutes);

export default router;

