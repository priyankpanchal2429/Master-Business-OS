import { Router } from 'express';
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
});

export default router;
