import api from '../../services/api';
import {
    BrowserNotificationSupportState,
    getBrowserNotificationPermission,
    requestFloorOrderNotificationPermission
} from './useFloorOrderNotifications';

export interface PushSyncStatus {
    supported: boolean;
    configured: boolean;
    subscribed: boolean;
    permission: BrowserNotificationSupportState;
    error?: string;
}

/**
 * Checks whether Service Worker + Web Push (`PushManager`) are supported by this browser context.
 */
export function isWebPushSupported(): boolean {
    return (
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        typeof Notification !== 'undefined'
    );
}

/**
 * Converts a URL-safe Base64 VAPID public key into a Uint8Array backed by a concrete ArrayBuffer.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; i++) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Updates or clears the installed PWA / Dock icon numeric badge safely.
 */
export function syncAppBadgeCount(count: number): void {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
        setAppBadge?: (contents?: number) => Promise<void>;
        clearAppBadge?: () => Promise<void>;
    };
    try {
        if (count > 0 && typeof nav.setAppBadge === 'function') {
            void nav.setAppBadge(count).catch(() => {});
        } else if (count <= 0 && typeof nav.clearAppBadge === 'function') {
            void nav.clearAppBadge().catch(() => {});
        }
    } catch {
        // Ignore unsupported badge API errors
    }
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (!isWebPushSupported()) return null;
    try {
        const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        return registration;
    } catch (err) {
        console.warn('[MasterOS] Service worker registration failed:', err);
        return null;
    }
}

async function fetchServerVapidPublicKey(): Promise<{ configured: boolean; publicKey: string | null }> {
    const res = await api.get('/push/vapid-public-key');
    const data = res.data?.data;
    return {
        configured: Boolean(data?.configured && data?.publicKey),
        publicKey: data?.publicKey || null
    };
}

async function saveSubscriptionToServer(subscription: PushSubscription): Promise<void> {
    const json = subscription.toJSON();
    await api.post('/push/subscribe', {
        endpoint: json.endpoint,
        keys: json.keys
    });
}

/**
 * Ensures the browser holds an active PushSubscription synced with the backend when permission is granted.
 */
export async function syncPushSubscriptionIfGranted(): Promise<PushSyncStatus> {
    const permission = getBrowserNotificationPermission();
    const supported = isWebPushSupported();

    if (!supported) {
        return { supported: false, configured: false, subscribed: false, permission };
    }

    const registration = await registerPushServiceWorker();
    if (!registration) {
        return { supported: true, configured: false, subscribed: false, permission };
    }

    if (permission !== 'granted') {
        return { supported: true, configured: false, subscribed: false, permission };
    }

    try {
        const { configured, publicKey } = await fetchServerVapidPublicKey();
        if (!configured || !publicKey) {
            return { supported: true, configured: false, subscribed: false, permission };
        }

        const existing = await registration.pushManager.getSubscription();
        if (existing) {
            await saveSubscriptionToServer(existing);
            return { supported: true, configured: true, subscribed: true, permission };
        }

        const created = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey)
        });
        await saveSubscriptionToServer(created);
        return { supported: true, configured: true, subscribed: true, permission };
    } catch (err) {
        return {
            supported: true,
            configured: true,
            subscribed: false,
            permission,
            error: err instanceof Error ? err.message : 'Unable to sync push notifications'
        };
    }
}

/**
 * Prompts notification permission (if needed) and registers this device for closed-tab Web Push.
 */
export async function enableWebPushNotifications(): Promise<PushSyncStatus> {
    const permission = await requestFloorOrderNotificationPermission();
    if (permission !== 'granted') {
        return {
            supported: isWebPushSupported(),
            configured: false,
            subscribed: false,
            permission
        };
    }
    return syncPushSubscriptionIfGranted();
}

export async function sendTestPushNotification(): Promise<{ sent: number; failed: number }> {
    const res = await api.post('/push/test');
    const data = res.data?.data || {};
    return {
        sent: Number(data.sent) || 0,
        failed: Number(data.failed) || 0
    };
}
