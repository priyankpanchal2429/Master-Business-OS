import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import rateLimit from 'express-rate-limit';

const app = express();

// Security: Rate Limiting (DDoS Protection)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again after 15 minutes',
    standardHeaders: true,
    legacyHeaders: false,
});

// Middleware Stack
app.use(limiter);
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());

// Routes
import apiRoutes from './routes';
app.use('/api', apiRoutes);
app.get('/', (req, res) => {
    res.send('Backend is running!');
});

app.get('/health', async (req, res) => {
    try {
        const { testConnection } = await import('./db');
        await testConnection();
        res.json({ status: 'ok', db: 'ok', timestamp: new Date().toISOString() });
    } catch (error: any) {
        res.status(503).json({
            status: 'degraded',
            db: 'error',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled Error:', err.stack);
    res.status(500).json({
        status: 'error',
        message: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
    });
});

export default app;
