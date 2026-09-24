import { Router } from 'express';
import {
    getEntries,
    getStats,
    getReminders,
    getEntryById,
    createEntry,
    updateEntry,
    updateStatus,
    deleteEntry,
} from './factoryLog.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// All routes require authentication
router.use(protect);

// Aggregate / special routes (must come before /:id to avoid conflicts)
router.get('/stats', getStats);
router.get('/reminders', getReminders);

// Standard CRUD
router.get('/', getEntries);
router.get('/:id', getEntryById);
router.post('/', createEntry);
router.put('/:id', updateEntry);
router.patch('/:id/status', updateStatus);
router.put('/:id/status', updateStatus);
router.delete('/:id', deleteEntry);

export default router;
