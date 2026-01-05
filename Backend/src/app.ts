import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { config } from './config/env';
import authRoutes from './modules/auth/auth.routes';
import employeeRoutes from './modules/employees/employee.routes';
import payrollRoutes from './modules/payroll/payroll.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import reportRoutes from './modules/reports/reports.routes';
import vendorRoutes from './modules/vendor/vendor.routes';

const app: Application = express();

// ... (middleware)

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/vendors', vendorRoutes);

// 404 Handler
app.use((req: Request, res: Response) => {
    res.status(404).json({ error: 'Not Found' });
});

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error(err.stack);
    // DEBUG MODE: Show actual error in production to debug 500
    res.status(500).json({
        error: err.message,
        stack: config.env === 'development' ? err.stack : undefined
    });
});

export default app;
