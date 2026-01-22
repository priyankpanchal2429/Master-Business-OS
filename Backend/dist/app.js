"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const env_1 = require("./config/env");
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const employee_routes_1 = __importDefault(require("./modules/employees/employee.routes"));
const payroll_routes_1 = __importDefault(require("./modules/payroll/payroll.routes"));
const inventory_routes_1 = __importDefault(require("./modules/inventory/inventory.routes"));
const reports_routes_1 = __importDefault(require("./modules/reports/reports.routes"));
const vendor_routes_1 = __importDefault(require("./modules/vendor/vendor.routes"));
const app = (0, express_1.default)();
app.use((req, res, next) => {
    console.log(`[DEBUG] Incoming Request: ${req.method} ${req.url}`);
    next();
});
// Security: Rate Limiting (DDoS Protection)
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5000, // Relaxed limit to support dashboard data fetching (was 100)
    message: 'Too many requests from this IP, please try again after 15 minutes',
});
// Middleware
app.use(limiter);
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// Helper for Network Range (must be defined before CORS middleware uses it)
const isLocalNetworkOrigin = (origin) => {
    // Regex for 192.168.x.x or 10.x.x.x or 172.16.x.x
    return /https?:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
};
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin)
            return callback(null, true);
        const allowedOrigins = [
            'http://localhost:5173', 'http://127.0.0.1:5173',
            'https://master-business-os.vercel.app', 'https://master-business-os.onrender.com'
        ];
        // Allow Localhost, Local IPs (192.168.x.x, 10.x.x.x), and Explicit Allow List
        if (allowedOrigins.indexOf(origin) !== -1 ||
            origin.includes('localhost') ||
            origin.includes('127.0.0.1') ||
            isLocalNetworkOrigin(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use((0, helmet_1.default)());
app.use((0, cookie_parser_1.default)());
app.use((0, morgan_1.default)(env_1.config.env === 'development' ? 'dev' : 'combined'));
// Health Check
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'UP',
        timestamp: new Date().toISOString(),
        environment: env_1.config.env,
        db: env_1.config.db.validate ? 'connected' : 'skipped'
    });
});
// Root Route
app.get('/', (req, res) => {
    res.json({ message: 'Backend is running 🚀', status: 'OK' });
});
// Routes
app.use('/api/auth', auth_routes_1.default);
app.use('/api/employees', employee_routes_1.default);
app.use('/api/payroll', payroll_routes_1.default);
app.use('/api/inventory', inventory_routes_1.default);
app.use('/api/reports', reports_routes_1.default);
app.use('/api/vendors', vendor_routes_1.default);
// 404 Handler
app.use((req, res) => {
    res.status(404).json({ message: `Not Found: ${req.originalUrl} (Method: ${req.method})` });
});
// Global Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    // DEBUG MODE: Show actual error in production to debug 500
    res.status(500).json({
        message: err.message,
        stack: env_1.config.env === 'development' ? err.stack : undefined
    });
});
exports.default = app;
