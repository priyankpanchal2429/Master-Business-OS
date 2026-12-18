import mongoose from 'mongoose';
import webpush from 'web-push';
import { config } from '../../config/env';
import FloorOrder, { IFloorOrder } from '../../models/FloorOrder';
import PushSubscription, { IPushSubscription } from '../../models/PushSubscription';

export interface PushSubscriptionInput {
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
}

export interface PushNotificationPayload {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    unreadCount?: number;
}

let vapidInitializedKey: string | null = null;

const formatRequesterLabel = (raw?: string | null): string => {
    const cleaned = (raw || '').trim();
    if (!cleaned || cleaned.includes('@')) return 'Unknown';
    return cleaned;
};

/**
 * Formats a concise native push notification payload for one or more newly created floor orders.
 */
export function formatFloorOrderPushPayload(
    orders: Array<Pick<IFloorOrder, 'item_name' | 'quantity' | 'requested_by'>>,
    unreadCount?: number
): PushNotificationPayload {
    const tag = `floor-order-alert-${Date.now()}`;
    const url = '/inventory?tab=floor_orders';

    if (!orders || orders.length === 0) {
        return {
            title: 'New Floor Order Placed',
            body: 'A new floor order has been submitted.',
            url,
            tag,
            unreadCount,
        };
    }

    if (orders.length === 1) {
        const order = orders[0];
        const qty = Number(order.quantity) || 1;
        const requester = formatRequesterLabel(order.requested_by);
        return {
            title: 'New Floor Order Placed',
            body: `${order.item_name} (Qty ${qty}) · By ${requester}`,
            url,
            tag,
            unreadCount,
        };
    }

    const totalQty = orders.reduce((sum, o) => sum + (Number(o.quantity) || 0), 0);
    const previewNames = orders
        .slice(0, 2)
        .map(o => o.item_name)
        .filter(Boolean)
        .join(', ');
    const extraCount = orders.length - 2;
    const summaryList = extraCount > 0 ? `${previewNames} +${extraCount} more` : previewNames;
    const batchRequester = formatRequesterLabel(
        orders.find(o => {
            const cleaned = (o.requested_by || '').trim();
            return Boolean(cleaned && !cleaned.includes('@'));
        })?.requested_by
    );

    return {
        title: `${orders.length} New Floor Orders Placed`,
        body: `${summaryList} (Total Qty ${totalQty}) · By ${batchRequester}`,
        url,
        tag,
        unreadCount,
    };
}

/**
 * Service managing Web Push (VAPID) subscriptions and background push notification dispatch.
 */
export class PushService {
    static isConfigured(): boolean {
        return Boolean(config.push.publicKey && config.push.privateKey);
    }

    static getPublicKey(): string | null {
        return this.isConfigured() ? config.push.publicKey : null;
    }

    private static ensureVapidConfigured(): boolean {
        if (!this.isConfigured()) {
            return false;
        }
        const keySignature = `${config.push.subject}|${config.push.publicKey}`;
        if (vapidInitializedKey !== keySignature) {
            webpush.setVapidDetails(
                config.push.subject,
                config.push.publicKey,
                config.push.privateKey
            );
            vapidInitializedKey = keySignature;
        }
        return true;
    }

    static async upsertSubscription(
        input: PushSubscriptionInput,
        userId?: string,
        userAgent = ''
    ): Promise<IPushSubscription> {
        const endpoint = (input?.endpoint || '').trim();
        const p256dh = (input?.keys?.p256dh || '').trim();
        const auth = (input?.keys?.auth || '').trim();

        if (!endpoint || !p256dh || !auth) {
            throw new Error('Valid push subscription endpoint and encryption keys are required.');
        }

        const validUserId =
            userId && mongoose.Types.ObjectId.isValid(userId)
                ? new mongoose.Types.ObjectId(userId)
                : null;

        const doc = await PushSubscription.findOneAndUpdate(
            { endpoint },
            {
                $set: {
                    user_id: validUserId,
                    endpoint,
                    keys: { p256dh, auth },
                    user_agent: (userAgent || '').slice(0, 300),
                },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return doc!;
    }

    static async removeSubscription(endpoint: string): Promise<boolean> {
        const trimmed = (endpoint || '').trim();
        if (!trimmed) return false;
        const result = await PushSubscription.deleteOne({ endpoint: trimmed });
        return result.deletedCount > 0;
    }

    static async sendToSubscriptions(
        subscriptions: IPushSubscription[],
        payload: PushNotificationPayload
    ): Promise<{ total: number; sent: number; removed: number; failed: number; errors: string[] }> {
        if (!this.ensureVapidConfigured() || subscriptions.length === 0) {
            return { total: subscriptions.length, sent: 0, removed: 0, failed: 0, errors: [] };
        }

        const serialized = JSON.stringify(payload);
        const expiredEndpoints: string[] = [];
        const succeededIds: mongoose.Types.ObjectId[] = [];
        const errors: string[] = [];
        let sent = 0;
        let failed = 0;

        await Promise.all(
            subscriptions.map(async sub => {
                try {
                    await webpush.sendNotification(
                        {
                            endpoint: sub.endpoint,
                            keys: {
                                p256dh: sub.keys.p256dh,
                                auth: sub.keys.auth,
                            },
                        },
                        serialized,
                        { TTL: 86400 }
                    );
                    sent++;
                    succeededIds.push(sub._id as mongoose.Types.ObjectId);
                } catch (err: unknown) {
                    const statusCode =
                        typeof err === 'object' && err !== null && 'statusCode' in err
                            ? Number((err as { statusCode?: unknown }).statusCode)
                            : 0;
                    const bodyText =
                        typeof err === 'object' && err !== null && 'body' in err
                            ? String((err as { body?: unknown }).body || '').trim()
                            : '';
                    const msgText = err instanceof Error ? err.message : 'Push delivery failed';
                    const detail = statusCode
                        ? `HTTP ${statusCode}${bodyText ? `: ${bodyText.slice(0, 120)}` : ''}`
                        : msgText;

                    if (statusCode === 404 || statusCode === 410) {
                        expiredEndpoints.push(sub.endpoint);
                        errors.push(`Expired device token (${detail})`);
                    } else {
                        failed++;
                        errors.push(detail);
                        console.warn('[PushService] Delivery error:', err);
                    }
                }
            })
        );

        if (expiredEndpoints.length > 0) {
            await PushSubscription.deleteMany({ endpoint: { $in: expiredEndpoints } });
        }
        if (succeededIds.length > 0) {
            await PushSubscription.updateMany(
                { _id: { $in: succeededIds } },
                { $set: { last_notified_at: new Date() } }
            );
        }

        return { total: subscriptions.length, sent, removed: expiredEndpoints.length, failed, errors };
    }

    static async broadcastNotification(
        payload: PushNotificationPayload,
        excludeEndpoint?: string
    ): Promise<{ total: number; sent: number; removed: number; failed: number; errors: string[] }> {
        if (!this.ensureVapidConfigured()) {
            return { total: 0, sent: 0, removed: 0, failed: 0, errors: ['Server VAPID keys missing'] };
        }
        const query = excludeEndpoint ? { endpoint: { $ne: excludeEndpoint } } : {};
        const subscriptions = await PushSubscription.find(query);
        return this.sendToSubscriptions(subscriptions, payload);
    }

    static async notifyFloorOrderCreated(
        orders: IFloorOrder[],
        excludeEndpoint?: string
    ): Promise<void> {
        if (!this.isConfigured() || !orders || orders.length === 0) {
            return;
        }
        try {
            const pendingCount = await FloorOrder.countDocuments({ status: 'PENDING' });
            const payload = formatFloorOrderPushPayload(orders, pendingCount);
            await this.broadcastNotification(payload, excludeEndpoint);
        } catch (err) {
            console.warn('[PushService] Failed to dispatch floor order push:', err);
        }
    }
}
