import { Router, text } from 'express';
import { biometricController } from './biometric.controller';

const router = Router();

// Middleware: Parse all incoming ADMS payloads as raw text
router.use(text({ type: '*/*', limit: '10mb' }));

// eSSL / ZK ADMS HTTP Push Protocol Standard Endpoints (supports .aspx / .php extensions)
router.get('/cdata*', biometricController.handleHandshake);
router.get('/getrequest*', biometricController.handleHandshake);
router.get('/devicecmd*', biometricController.handleHandshake);
router.get('/fdata*', biometricController.handleHandshake);

router.post('/cdata*', biometricController.handleLogPush);
router.post('/devicecmd*', biometricController.handleHandshake);
router.post('/fdata*', biometricController.handleLogPush);
router.post('/push*', biometricController.handleLogPush);

export default router;
