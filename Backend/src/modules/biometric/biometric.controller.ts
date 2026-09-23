import { Request, Response } from 'express';
import { biometricService } from './biometric.service';
import logger from '../../utils/logger';

export class BiometricController {
  /**
   * GET /iclock/cdata or GET /iclock/getrequest
   * Handshake & command polling endpoint for eSSL / ZK ADMS devices.
   */
  async handleHandshake(req: Request, res: Response): Promise<void> {
    try {
      const deviceSn = (req.query.SN || req.query.sn) as string || 'UNKNOWN';
      logger.info(`[Biometric Handshake] Device SN: ${deviceSn}, URL: ${req.originalUrl}`);
      res.setHeader('Content-Type', 'text/plain');
      // Response required by ZK/eSSL ADMS protocol
      res.status(200).send(`OK`);
    } catch (error) {
      logger.error('Error handling biometric handshake:', error);
      res.status(200).send('OK');
    }
  }

  /**
   * POST /iclock/cdata
   * Receives real-time attendance log push from eSSL AiFace Mars device.
   */
  async handleLogPush(req: Request, res: Response): Promise<void> {
    try {
      const deviceSn = (req.query.SN || req.query.sn) as string || 'UNKNOWN';
      let rawText = '';

      if (typeof req.body === 'string') {
        rawText = req.body;
      } else if (Buffer.isBuffer(req.body)) {
        rawText = req.body.toString('utf-8');
      } else if (req.body && typeof req.body === 'object') {
        // If express.urlencoded parsed first line as object key
        const keys = Object.keys(req.body);
        if (keys.length > 0 && keys[0].includes('\t')) {
          rawText = keys[0];
        } else {
          rawText = JSON.stringify(req.body);
        }
      }

      logger.info(`[Biometric Push] Device SN: ${deviceSn}, Received ${rawText.length} bytes`);
      const count = await biometricService.processAdmsLogPush(rawText, deviceSn);

      res.setHeader('Content-Type', 'text/plain');
      res.status(200).send(`OK: ${count}`);
    } catch (error) {
      logger.error('Error handling biometric log push:', error);
      res.setHeader('Content-Type', 'text/plain');
      res.status(200).send('OK');
    }
  }
}

export const biometricController = new BiometricController();
