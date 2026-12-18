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

const PUSH_PREFS_CACHE = 'masteros-push-prefs';
const PUSH_TARGET_KEY = '/__push_target_url__';

/**
 * Stores which route this device should open when a background push notification is tapped.
 */
export async function setPreferredPushTargetRoute(routePath: string): Promise<void> {
    if (typeof window === 'undefined' || typeof caches === 'undefined') return;
    if (!routePath || !routePath.startsWith('/')) return;
    try {
        const cache = await caches.open(PUSH_PREFS_CACHE);
        await cache.put(PUSH_TARGET_KEY, new Response(routePath));
    } catch {
        // Ignore storage errors in restricted contexts
    }
}

/**
 * Detects whether the current window is running inside an installed Home Screen / standalone PWA.
 */
export function isStandalonePwa(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & { standalone?: boolean };
    return (
        Boolean(nav.standalone) || window.matchMedia?.('(display-mode: standalone)').matches === true
    );
}

/**
 * Detects mobile iPhone/iPad browsers that are not yet installed to the Home Screen.
 * Apple iOS requires "Add to Home Screen" before Web Push notifications can be enabled.
 */
export function isIosSafariNotInstalled(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIosDevice =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIosDevice) return false;

    return !isStandalonePwa();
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
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        return await navigator.serviceWorker.ready;
    } catch (err) {
        console.warn('[MasterOS] Service worker registration failed:', err);
        return null;
    }
}

function subscriptionMatchesVapidKey(
    subscription: PushSubscription,
    expectedKey: Uint8Array<ArrayBuffer>
): boolean {
    const rawKey = subscription.options?.applicationServerKey;
    if (!rawKey) return true;
    const existingBytes = new Uint8Array(rawKey);
    if (existingBytes.length !== expectedKey.length) return false;
    for (let i = 0; i < existingBytes.length; i++) {
        if (existingBytes[i] !== expectedKey[i]) return false;
    }
    return true;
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

        const expectedKey = urlBase64ToUint8Array(publicKey);
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
            if (subscriptionMatchesVapidKey(existing, expectedKey)) {
                await saveSubscriptionToServer(existing);
                return { supported: true, configured: true, subscribed: true, permission };
            }
            await existing.unsubscribe().catch(() => false);
        }

        const created = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: expectedKey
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
export async function enableWebPushNotifications(
    preferredRoutePath?: string
): Promise<PushSyncStatus> {
    if (preferredRoutePath) {
        await setPreferredPushTargetRoute(preferredRoutePath);
    }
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

export interface PushTestResult {
    total: number;
    sent: number;
    removed: number;
    failed: number;
    errors: string[];
}

export async function sendTestPushNotification(): Promise<PushTestResult> {
    const res = await api.post('/push/test');
    const data = res.data?.data || {};
    return {
        total: Number(data.total) || 0,
        sent: Number(data.sent) || 0,
        removed: Number(data.removed) || 0,
        failed: Number(data.failed) || 0,
        errors: Array.isArray(data.errors) ? data.errors.map(String) : []
    };
}

/**
 * Sends a test push notification; if stale or missing on the backend, re-syncs this device
 * and retries once automatically while surfacing exact upstream push errors.
 */
export async function runTestPushWithAutoRecovery(preferredRoutePath: string): Promise<{
    ok: boolean;
    message: string;
    subscribed: boolean;
    permission: BrowserNotificationSupportState;
}> {
    let res = await sendTestPushNotification();
    if (res.sent > 0) {
        return {
            ok: true,
            message: 'Test notification sent!',
            subscribed: true,
            permission: getBrowserNotificationPermission()
        };
    }

    // Re-sync / re-subscribe cleanly if backend had 0 active rows or pruned a stale token
    const syncStatus = await enableWebPushNotifications(preferredRoutePath);
    if (syncStatus.subscribed && (res.total === 0 || res.removed > 0)) {
        res = await sendTestPushNotification();
        if (res.sent > 0) {
            return {
                ok: true,
                message: 'Device re-synced and test notification sent!',
                subscribed: true,
                permission: syncStatus.permission
            };
        }
    }

    const reason = res.errors[0];
    return {
        ok: false,
        message: reason
            ? `Push failed: ${reason}`
            : res.total === 0
              ? 'No subscribed background device found yet.'
              : 'Push delivery failed on upstream notification server.',
        subscribed: syncStatus.subscribed,
        permission: syncStatus.permission
    };
}
