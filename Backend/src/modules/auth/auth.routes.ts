import { Router } from 'express';
import { login, logout, getMe, signup, forgotPassword, resetPassword, googleLogin, refresh } from './auth.controller';
import { protect, authorize } from '../../middlewares/auth.middleware';

const router = Router();

// PublicRoutes
router.post('/login', login);
router.post('/signup', signup);
router.post('/refresh', refresh);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/google', googleLogin);

// Protected
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

// Admin Test
router.get('/admin-only', protect, authorize('OWNER', 'ADMIN'), (req, res) => {
    res.json({ message: 'Welcome Admin' });
});

export default router;
