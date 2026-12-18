/* MasterOS Service Worker for background Web Push notifications & icon badge updates */

self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
    let payload = {
        title: 'New Floor Order Placed',
        body: 'A new workshop floor order has been submitted.',
        url: '/inventory?tab=floor_orders',
        tag: 'floor-order-alert',
        unreadCount: undefined,
    };

    if (event.data) {
        try {
            const parsed = event.data.json();
            if (parsed && typeof parsed === 'object') {
                payload = { ...payload, ...parsed };
            }
        } catch {
            try {
                const text = event.data.text();
                if (text) payload.body = text;
            } catch {
                // Keep default fallback payload
            }
        }
    }

    const notifyTask = (async () => {
        if (typeof self.navigator !== 'undefined' && typeof self.navigator.setAppBadge === 'function') {
            try {
                if (typeof payload.unreadCount === 'number' && payload.unreadCount > 0) {
                    await self.navigator.setAppBadge(payload.unreadCount);
                }
            } catch {
                // Ignore unsupported app badge errors
            }
        }

        // Notify open clients immediately so their in-app bell refreshes without waiting for poll
        const clientList = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
        });

        let hasFocusedVisibleApp = false;
        for (const client of clientList) {
            try {
                client.postMessage({ type: 'FLOOR_ORDERS_PUSH', payload });
                if (client.focused && client.visibilityState === 'visible') {
                    hasFocusedVisibleApp = true;
                }
            } catch {
                // Ignore client messaging failures
            }
        }

        // Avoid redundant OS banner when user is actively looking at MasterOS in focus;
        // always show native OS notification when bookmark/tab is closed or unfocused.
        if (hasFocusedVisibleApp && !(payload.tag || '').startsWith('masteros-test-push')) {
            return;
        }

        await self.registration.showNotification(payload.title, {
            body: payload.body,
            icon: '/quick-order-icon-192.png',
            badge: '/pwa-icon-192.png',
            tag: payload.tag || `floor-order-alert-${Date.now()}`,
            renotify: true,
            data: { url: payload.url || '/inventory?tab=floor_orders' },
        });
    })();

    event.waitUntil(notifyTask);
});

const PUSH_PREFS_CACHE = 'masteros-push-prefs';
const PUSH_TARGET_KEY = '/__push_target_url__';

async function resolveNotificationTargetPath(fallbackPath) {
    try {
        const cache = await caches.open(PUSH_PREFS_CACHE);
        const match = await cache.match(PUSH_TARGET_KEY);
        if (match) {
            const saved = (await match.text()).trim();
            if (saved && saved.startsWith('/')) {
                return saved;
            }
        }
    } catch {
        // Ignore cache read failures
    }
    return fallbackPath || '/inventory?tab=floor_orders';
}

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const fallbackPath = (event.notification.data && event.notification.data.url) || '/inventory?tab=floor_orders';

    const focusOrOpen = (async () => {
        const clientList = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
        });

        const hasQuickOrderClient = clientList.some((c) => c.url.includes('/quick-order'));
        const preferredPath = hasQuickOrderClient
            ? '/quick-order?tab=pending'
            : await resolveNotificationTargetPath(fallbackPath);
        const targetUrl = new URL(preferredPath, self.location.origin).href;

        for (const client of clientList) {
            if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                try {
                    if ('navigate' in client) {
                        await client.navigate(targetUrl);
                    }
                } catch {
                    // Fallback to focus only if navigation throws
                }
                return client.focus();
            }
        }

        if (self.clients.openWindow) {
            return self.clients.openWindow(targetUrl);
        }
        return undefined;
    })();

    event.waitUntil(focusOrOpen);
});
