"use strict";
<<<<<<< Updated upstream
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../../db"));
const router = (0, express_1.Router)();
const SECRET_KEY = process.env.JWT_SECRET || 'dev-secret-key-change-in-prod';
// Initialize Users Table & Seed Admin
const initAuth = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                name VARCHAR(255),
                role VARCHAR(50) DEFAULT 'USER',
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        // Check if admin exists
        const adminCheck = yield db_1.default.query('SELECT * FROM users WHERE email = $1', ['admin@master.com']);
        if (adminCheck.rowCount === 0) {
            const hashedPassword = yield bcryptjs_1.default.hash('password', 10);
            yield db_1.default.query('INSERT INTO users (email, password, name, role) VALUES ($1, $2, $3, $4)', ['admin@master.com', hashedPassword, 'Admin User', 'OWNER']);
            console.log('✓ Default admin user created');
        }
    }
    catch (err) {
        console.error('Failed to initialize Auth:', err);
    }
});
initAuth();
router.post('/login', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        // Find user
        const result = yield db_1.default.query('SELECT * FROM users WHERE email = $1', [email]);
        const user = result.rows[0];
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        // Verify password
        const validPassword = yield bcryptjs_1.default.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        // Generate Token
        const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role, email: user.email }, SECRET_KEY, { expiresIn: '24h' });
        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
                email: user.email
            }
        });
    }
    catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}));
router.post('/logout', (req, res) => {
    res.json({ message: 'Logged out successfully' });
=======
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// Public
router.post('/login', auth_controller_1.login);
// Protected
router.post('/logout', auth_middleware_1.protect, auth_controller_1.logout);
router.get('/me', auth_middleware_1.protect, auth_controller_1.getMe);
// Admin Test
router.get('/admin-only', auth_middleware_1.protect, (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), (req, res) => {
    res.json({ message: 'Welcome Admin' });
>>>>>>> Stashed changes
});
exports.default = router;
