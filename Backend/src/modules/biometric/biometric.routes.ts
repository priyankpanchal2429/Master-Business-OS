import { Router, text } from 'express';
import { biometricController } from './biometric.controller';

const router = Router();

// Middleware: Parse all incoming ADMS payloads as raw text
router.use(text({ type: '*/*', limit: '10mb' }));

// eSSL / ZK ADMS HTTP Push Protocol Standard Endpoints
const cdataPaths = ['/', '/cdata', '/cdata.aspx', '/cdata.php'];
const getrequestPaths = ['/', '/getrequest', '/getrequest.aspx', '/getrequest.php'];
const devicecmdPaths = ['/', '/devicecmd', '/devicecmd.aspx', '/devicecmd.php'];
const fdataPaths = ['/', '/fdata', '/fdata.aspx', '/fdata.php'];
const pushPaths = ['/', '/push', '/push.aspx', '/push.php'];

router.get(cdataPaths, biometricController.handleHandshake);
router.get(getrequestPaths, biometricController.handleHandshake);
router.get(devicecmdPaths, biometricController.handleHandshake);
router.get(fdataPaths, biometricController.handleHandshake);

router.post(cdataPaths, biometricController.handleLogPush);
router.post(devicecmdPaths, biometricController.handleHandshake);
router.post(fdataPaths, biometricController.handleLogPush);
router.post(pushPaths, biometricController.handleLogPush);

export default router;
