import { Router, text } from 'express';
import { biometricController } from './biometric.controller';

const router = Router();

// Middleware: Parse all incoming ADMS payloads as raw text
router.use(text({ type: '*/*', limit: '10mb' }));

// eSSL / ZK ADMS HTTP Push Protocol Standard Endpoints
router.get('/cdata', biometricController.handleHandshake);
router.get('/getrequest', biometricController.handleHandshake);
router.post('/cdata', biometricController.handleLogPush);
router.post('/devicecmd', biometricController.handleHandshake);

export default router;
