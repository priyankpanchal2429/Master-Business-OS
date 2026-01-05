import { Router } from 'express';
<<<<<<< Updated upstream
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../../db';

const router = Router();
const SECRET_KEY = process.env.JWT_SECRET || 'dev-secret-key-change-in-prod';

// Initialize Users Table & Seed Admin
const initAuth = async () => {
    try {
        await pool.query(`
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
        const adminCheck = await pool.query('SELECT * FROM users WHERE email = $1', ['admin@master.com']);
        if (adminCheck.rowCount === 0) {
            const hashedPassword = await bcrypt.hash('password', 10);
            await pool.query(
                'INSERT INTO users (email, password, name, role) VALUES ($1, $2, $3, $4)',
                ['admin@master.com', hashedPassword, 'Admin User', 'OWNER']
            );
            console.log('✓ Default admin user created');
        }
    } catch (err) {
        console.error('Failed to initialize Auth:', err);
    }
};

initAuth();

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find user
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate Token
        const token = jwt.sign(
            { id: user.id, role: user.role, email: user.email },
            SECRET_KEY,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
                email: user.email
            }
        });
    } catch (error: any) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

router.post('/logout', (req, res) => {
    res.json({ message: 'Logged out successfully' });
=======
import { login, logout, getMe } from './auth.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

// Public
router.post('/login', login);

// Protected
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

// Admin Test
router.get('/admin-only', protect, authorize('OWNER', 'ADMIN'), (req, res) => {
    res.json({ message: 'Welcome Admin' });
>>>>>>> Stashed changes
});

export default router;
