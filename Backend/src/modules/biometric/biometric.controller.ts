import { Request, Response } from 'express';
import { biometricService } from './biometric.service';

export class BiometricController {
  /**
   * GET /iclock/cdata or GET /iclock/getrequest
   * Handshake & command polling endpoint for eSSL / ZK ADMS devices.
   */
  async handleHandshake(req: Request, res: Response): Promise<void> {
    try {
      const deviceSn = req.query.SN as string || 'UNKNOWN';
      res.setHeader('Content-Type', 'text/plain');
      // Response required by ZK/eSSL ADMS protocol
      res.status(200).send(`OK`);
    } catch (error) {
      console.error('Error handling biometric handshake:', error);
      res.status(200).send('OK');
    }
  }

  /**
   * POST /iclock/cdata
   * Receives real-time attendance log push from eSSL AiFace Mars device.
   */
  async handleLogPush(req: Request, res: Response): Promise<void> {
    try {
      const deviceSn = req.query.SN as string || 'UNKNOWN';
      const rawText = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

      const count = await biometricService.processAdmsLogPush(rawText, deviceSn);

      res.setHeader('Content-Type', 'text/plain');
      res.status(200).send(`OK: ${count}`);
    } catch (error) {
      console.error('Error handling biometric log push:', error);
      res.setHeader('Content-Type', 'text/plain');
      res.status(200).send('OK');
    }
  }
}

export const biometricController = new BiometricController();
