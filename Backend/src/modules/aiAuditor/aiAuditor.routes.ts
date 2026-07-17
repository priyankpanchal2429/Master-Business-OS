import { Router } from 'express';
import {
    scanCodebase,
    getIssues,
    autoFixIssue,
    approveChange,
    rejectChange,
    getDocumentation
} from './aiAuditor.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Secure all routes with JWT protect middleware
router.use(protect);

router.post('/scan', scanCodebase);
router.get('/issues', getIssues);
router.post('/issues/:id/auto-fix', autoFixIssue);
router.post('/issues/:id/approve', approveChange);
router.post('/issues/:id/reject', rejectChange);
router.get('/documentation', getDocumentation);

export default router;
