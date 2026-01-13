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

// Security: Rate Limiting (DDoS Protection)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: config.env === 'development' ? 10000 : 100, // Disable/Relax in dev
    message: 'Too many requests from this IP, please try again after 15 minutes',
});

// Middleware
app.use(limiter);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
    origin: [
        'http://localhost:5173', 'http://127.0.0.1:5173',
        'http://localhost:5174', 'http://127.0.0.1:5174',
        'http://localhost:5175', 'http://127.0.0.1:5175',
        'http://localhost:5176', 'http://127.0.0.1:5176',
        'https://master-business-os.vercel.app', 'https://master-business-os.onrender.com'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(helmet());
app.use(cookieParser());
app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));

// Health Check
app.get('/health', (req: Request, res: Response) => {
    res.status(200).json({
        status: 'UP',
        timestamp: new Date().toISOString(),
        environment: config.env,
        db: config.db.validate ? 'connected' : 'skipped'
    });
});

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
