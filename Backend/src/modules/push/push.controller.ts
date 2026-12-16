import { Request, Response } from 'express';
import { PushService } from './push.service';

export const getVapidPublicKey = async (_req: Request, res: Response): Promise<void> => {
    const publicKey = PushService.getPublicKey();
    res.json({
        success: true,
        data: {
            configured: Boolean(publicKey),
            publicKey,
        },
    });
};

export const subscribePush = async (req: Request, res: Response): Promise<void> => {
    try {
        const subscription = req.body?.subscription || req.body;
        const userAgent =
            typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
        const saved = await PushService.upsertSubscription(subscription, req.user?.id, userAgent);
        res.status(201).json({
            success: true,
            data: {
                id: saved._id,
                endpoint: saved.endpoint,
            },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to save push subscription';
        res.status(400).json({ success: false, message });
    }
};

export const unsubscribePush = async (req: Request, res: Response): Promise<void> => {
    try {
        const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
        const removed = await PushService.removeSubscription(endpoint);
        res.json({ success: true, data: { removed } });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to unsubscribe device';
        res.status(400).json({ success: false, message });
    }
};

export const sendTestPush = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!PushService.isConfigured()) {
            res.status(503).json({
                success: false,
                message: 'Web Push VAPID keys are not configured on the server.',
            });
            return;
        }
        const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
        const result = await PushService.broadcastNotification({
            title: 'MasterOS Alerts Active',
            body: 'Background push notifications are working on this device.',
            url: '/inventory?tab=floor_orders',
            tag: `masteros-test-push-${Date.now()}`,
        });

        res.json({
            success: true,
            data: {
                ...result,
                targetedEndpoint: Boolean(endpoint),
            },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to send test notification';
        res.status(500).json({ success: false, message });
    }
};
