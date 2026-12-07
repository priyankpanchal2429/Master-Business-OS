import { Router } from 'express';
import { login, logout, getMe, signup, forgotPassword, resetPassword, googleLogin, refresh } from './auth.controller';
import { protect } from '../../middlewares/auth.middleware';
import { authLimiter } from '../../middlewares/rateLimit.middleware';

const router = Router();

// PublicRoutes (rate-limited against brute-force attacks)
router.post('/login', authLimiter, login);
router.post('/signup', authLimiter, signup);
router.post('/refresh', authLimiter, refresh);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/google', authLimiter, googleLogin);

// Protected
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

// Admin Test
router.get('/admin-only', protect, (req, res) => {
    res.json({ message: 'Welcome User' });
});

export default router;
