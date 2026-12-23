import express, { Application, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import path from 'path';
import { config } from './config/env';
import authRoutes from './modules/auth/auth.routes';
import employeeRoutes from './modules/employees/employee.routes';
import payrollRoutes from './modules/payroll/payroll.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import reportRoutes from './modules/reports/reports.routes';
import vendorRoutes from './modules/vendor/vendor.routes';
import machineRoutes from './modules/machines/machine.routes';
import customerPartsRoutes from './modules/customerParts/customerParts.routes';
import stickerBatchRoutes from './modules/stickerBatches/stickerBatch.routes';
import priceListRoutes from './modules/priceLists/priceList.routes';
import aiAuditorRoutes from './modules/aiAuditor/aiAuditor.routes';
import factoryLogRoutes from './modules/factoryLog/factoryLog.routes';
import attendanceRoutes from './modules/attendance/attendance.routes';
import biometricRoutes from './modules/biometric/biometric.routes';
import dailyCashRoutes from './modules/dailyCash/dailyCash.routes';
import courierRoutes from './modules/courier/courier.routes';
import businessYearRoutes from './modules/businessYear/businessYear.routes';
import vehicleRoutes from './modules/vehicles/vehicle.routes';
import insurancePolicyRoutes from './modules/insurancePolicies/insurancePolicy.routes';
import electricityRoutes from './modules/electricity/electricity.routes';
import floorOrderRoutes from './modules/floorOrders/floorOrder.routes';
import quotationRoutes from './modules/quotations/quotation.routes';
import productionCalendarRoutes from './modules/productionCalendar/productionCalendar.routes';
import pushRoutes from './modules/push/push.routes';
import { AppError } from './errors/AppError';

const app: Application = express();

// Security: Rate Limiting (DDoS Protection)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5000, // Relaxed limit to support dashboard data fetching (was 100)
    message: 'Too many requests from this IP, please try again after 15 minutes',
});

// Middleware
app.use(compression());
app.use(limiter);
app.use(express.text({ limit: '10mb', type: ['text/*', 'plain/*', 'application/octet-stream'] }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files (like attendance photos)
app.use('/public', express.static(path.join(process.cwd(), 'public')));

// Helper for Network Range (must be defined before CORS middleware uses it)
const isLocalNetworkOrigin = (origin: string): boolean => {
    // Regex for 192.168.x.x or 10.x.x.x or 172.16.x.x
    return /https?:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
};

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        const allowedOrigins = [
            'http://localhost:5173', 'http://127.0.0.1:5173',
            'https://master-business-os.vercel.app', 'https://master-business-os-ubqy.onrender.com'
        ];

        // Allow Localhost, Local IPs (192.168.x.x, 10.x.x.x), and Explicit Allow List
        if (allowedOrigins.indexOf(origin) !== -1 ||
            origin.includes('localhost') ||
            origin.includes('127.0.0.1') ||
            isLocalNetworkOrigin(origin)
        ) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(helmet());
app.use(cookieParser());
app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));

// Health Check
const healthHandler = (req: Request, res: Response) => {
    const dbState = !config.db.validate
        ? 'skipped'
        : mongoose.connection.readyState === 1
          ? 'connected'
          : 'disconnected';

    res.status(200).json({
        status: 'UP',
        timestamp: new Date().toISOString(),
        environment: config.env,
        db: dbState
    });
};
app.get('/api/health', healthHandler);
app.get('/health', healthHandler);

// Root Route
app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Backend is running 🚀', status: 'OK' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/machines', machineRoutes);
app.use('/api/customer-parts', customerPartsRoutes);
app.use('/api/sticker-batches', stickerBatchRoutes);
app.use('/api/price-lists', priceListRoutes);
app.use('/api/ai-auditor', aiAuditorRoutes);
app.use('/api/factory-log', factoryLogRoutes);
app.use('/api/daily-cash', dailyCashRoutes);
app.use('/api/courier', courierRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/business-years', businessYearRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/insurance-policies', insurancePolicyRoutes);
app.use('/api/electricity', electricityRoutes);
app.use('/api/floor-orders', floorOrderRoutes);
app.use('/api/quotations', quotationRoutes);
app.use('/api/production-calendar', productionCalendarRoutes);
app.use('/api/push', pushRoutes);
// eSSL / ZK ADMS Biometric Hardware Push Protocol Routes (Standard /iclock root path)
app.use('/iclock', biometricRoutes);
app.use('/cdata', biometricRoutes);
app.use('/api/biometric', biometricRoutes);
// 404 Handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: `Route not found: ${req.method} ${req.originalUrl}`
        }
    });
});

// Global Error Handler
app.use((err: Error | AppError, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details
            }
        });
    }

    console.error(`[Unhandled Server Error] ${req.method} ${req.originalUrl}:`, err);

    const isDev = config.env === 'development';
    return res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: isDev ? err.message : 'An unexpected internal error occurred on the server.',
            stack: isDev ? err.stack : undefined
        }
    });
});

export default app;
