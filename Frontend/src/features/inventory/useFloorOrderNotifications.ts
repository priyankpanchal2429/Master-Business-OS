import { useCallback, useEffect, useRef, useState } from 'react';
import { FloorOrder, getFloorOrders, normalizeVendorName } from './floorOrder.service';

export interface FloorOrderAlertMessage {
    title: string;
    body: string;
}

export type BrowserNotificationSupportState = NotificationPermission | 'unsupported';

const DEFAULT_POLL_INTERVAL_MS = 15000;

/**
 * Returns newly added pending floor orders whose IDs were not present in the previous snapshot.
 */
export function detectNewFloorOrders(
    previousIds: ReadonlySet<string>,
    latestOrders: FloorOrder[]
): FloorOrder[] {
    if (!Array.isArray(latestOrders) || latestOrders.length === 0) {
        return [];
    }
    return latestOrders.filter(order => Boolean(order?._id) && !previousIds.has(order._id));
}

/**
 * Formats a concise alert title and body summarizing one or more newly placed floor orders.
 */
export function formatFloorOrderAlertMessage(newOrders: FloorOrder[]): FloorOrderAlertMessage {
    if (!newOrders || newOrders.length === 0) {
        return {
            title: 'Floor Order Update',
            body: 'New floor order activity detected.'
        };
    }

    if (newOrders.length === 1) {
        const order = newOrders[0];
        const qty = Number(order.quantity) || 1;
        const vendor = normalizeVendorName(order.vendor_name);
        const requester = (order.requested_by || '').trim();
        const requesterSuffix = requester ? ` by ${requester}` : '';
        return {
            title: 'New Floor Order Placed',
            body: `${order.item_name} (Qty ${qty}) · ${vendor}${requesterSuffix}`
        };
    }

    const totalQty = newOrders.reduce((sum, order) => sum + (Number(order.quantity) || 0), 0);
    const previewNames = newOrders
        .slice(0, 2)
        .map(order => order.item_name)
        .filter(Boolean)
        .join(', ');
    const extraCount = newOrders.length - 2;
    const summaryList = extraCount > 0 ? `${previewNames} +${extraCount} more` : previewNames;

    return {
        title: `${newOrders.length} New Floor Orders Placed`,
        body: `${summaryList} (Total Qty ${totalQty})`
    };
}

/**
 * Checks the current browser desktop notification permission state safely.
 */
export function getBrowserNotificationPermission(): BrowserNotificationSupportState {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
        return 'unsupported';
    }
    return Notification.permission;
}

/**
 * Requests desktop notification permission from the browser when supported.
 */
export async function requestFloorOrderNotificationPermission(): Promise<BrowserNotificationSupportState> {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
        return 'unsupported';
    }
    if (Notification.permission === 'granted' || Notification.permission === 'denied') {
        return Notification.permission;
    }
    try {
        return await Notification.requestPermission();
    } catch {
        return Notification.permission;
    }
}

/**
 * Fires a browser desktop notification when permission has already been granted.
 */
export function triggerBrowserFloorOrderNotification(
    title: string,
    body: string,
    onClick?: () => void
): boolean {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
        return false;
    }
    if (Notification.permission !== 'granted') {
        return false;
    }

    try {
        const notification = new Notification(title, {
            body,
            tag: 'floor-order-alert',
            renotify: true
        } as NotificationOptions);

        notification.onclick = () => {
            try {
                window.focus();
            } catch {
                // Ignore focus errors in restricted frames
            }
            notification.close();
            onClick?.();
        };
        return true;
    } catch {
        return false;
    }
}

export interface UseFloorOrderNotificationsOptions {
    pollIntervalMs?: number;
    enabled?: boolean;
    onNewOrders?: (newOrders: FloorOrder[]) => void;
}

export interface UseFloorOrderNotificationsResult {
    pendingOrders: FloorOrder[];
    loading: boolean;
    error: string | null;
    refreshNow: () => Promise<void>;
}

/**
 * Polls pending Floor Orders globally, seeding baseline IDs silently on first load
 * and notifying subscribers whenever unseen pending floor orders arrive.
 */
export function useFloorOrderNotifications({
    pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
    enabled = true,
    onNewOrders
}: UseFloorOrderNotificationsOptions = {}): UseFloorOrderNotificationsResult {
    const [pendingOrders, setPendingOrders] = useState<FloorOrder[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const hasSeededBaselineRef = useRef<boolean>(false);
    const knownPendingIdsRef = useRef<Set<string>>(new Set());
    const inFlightRef = useRef<boolean>(false);
    const onNewOrdersRef = useRef(onNewOrders);

    useEffect(() => {
        onNewOrdersRef.current = onNewOrders;
    }, [onNewOrders]);

    const fetchPendingOrders = useCallback(async () => {
        if (!enabled || inFlightRef.current) {
            return;
        }
        inFlightRef.current = true;
        try {
            const orders = await getFloorOrders('PENDING');
            const latestIds = new Set(orders.map(order => order._id).filter(Boolean));

            if (!hasSeededBaselineRef.current) {
                hasSeededBaselineRef.current = true;
                knownPendingIdsRef.current = latestIds;
            } else {
                const newlyArrived = detectNewFloorOrders(knownPendingIdsRef.current, orders);
                knownPendingIdsRef.current = latestIds;
                if (newlyArrived.length > 0) {
                    onNewOrdersRef.current?.(newlyArrived);
                }
            }

            setPendingOrders(orders);
            setError(null);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unable to check floor orders';
            setError(message);
        } finally {
            inFlightRef.current = false;
            setLoading(false);
        }
    }, [enabled]);

    useEffect(() => {
        if (!enabled) {
            setLoading(false);
            return;
        }

        void fetchPendingOrders();

        const intervalId = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                void fetchPendingOrders();
            }
        }, pollIntervalMs);

        const handleFocus = () => {
            void fetchPendingOrders();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                void fetchPendingOrders();
            }
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.clearInterval(intervalId);
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [enabled, pollIntervalMs, fetchPendingOrders]);

    return {
        pendingOrders,
        loading,
        error,
        refreshNow: fetchPendingOrders
    };
}
