import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
    getVapidPublicKey,
    sendTestPush,
    subscribePush,
    unsubscribePush,
} from './push.controller';

const router = Router();

router.use(protect);

router.get('/vapid-public-key', getVapidPublicKey);
router.post('/subscribe', subscribePush);
router.post('/unsubscribe', unsubscribePush);
router.post('/test', sendTestPush);

export default router;
