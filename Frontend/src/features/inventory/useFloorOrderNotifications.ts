import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    FLOOR_ORDER_BROADCAST_CHANNEL,
    FLOOR_ORDER_UPDATED_EVENT,
    FloorOrder,
    broadcastFloorOrdersChanged,
    getFloorOrders
} from './floorOrder.service';
import { syncAppBadgeCount } from './pushNotifications.service';

export interface FloorOrderAlertMessage {
    title: string;
    body: string;
}

export interface FloorOrderSnapshotEntry {
    quantity: number;
    version: string;
}

export type BrowserNotificationSupportState = NotificationPermission | 'unsupported';

export const FLOOR_ORDER_SEEN_STORAGE_KEY = 'floor_order_seen_versions_v1';
const DEFAULT_POLL_INTERVAL_MS = 10000;

/**
 * Generates a deterministic version token per floor order capturing quantity, notes,
 * and last update timestamp so consolidated quantity increases are also detected.
 */
export function getFloorOrderVersionKey(
    order: Pick<FloorOrder, '_id' | 'quantity' | 'notes' | 'updatedAt' | 'createdAt'>
): string {
    const qty = Number(order.quantity) || 0;
    const notes = (order.notes || '').trim();
    const ts = order.updatedAt || order.createdAt || '';
    return `${qty}|${notes}|${ts}`;
}

/**
 * Builds an in-memory snapshot map for poll-to-poll new activity detection.
 */
export function buildFloorOrderSnapshotMap(orders: FloorOrder[]): Map<string, FloorOrderSnapshotEntry> {
    const map = new Map<string, FloorOrderSnapshotEntry>();
    for (const order of orders) {
        if (!order?._id) continue;
        map.set(order._id, {
            quantity: Number(order.quantity) || 0,
            version: getFloorOrderVersionKey(order)
        });
    }
    return map;
}

/**
 * Returns newly added pending floor orders OR existing pending orders whose quantity increased
 * since the previous snapshot (handling backend duplicate consolidation).
 */
export function detectNewFloorOrders(
    previousSnapshot: ReadonlySet<string> | ReadonlyMap<string, FloorOrderSnapshotEntry>,
    latestOrders: FloorOrder[]
): FloorOrder[] {
    if (!Array.isArray(latestOrders) || latestOrders.length === 0) {
        return [];
    }

    if (previousSnapshot instanceof Set) {
        return latestOrders.filter(order => Boolean(order?._id) && !previousSnapshot.has(order._id));
    }

    const snapshotMap = previousSnapshot as ReadonlyMap<string, FloorOrderSnapshotEntry>;
    return latestOrders.filter(order => {
        if (!order?._id) return false;
        const prev = snapshotMap.get(order._id);
        if (!prev) return true;
        const nextQty = Number(order.quantity) || 0;
        if (nextQty > prev.quantity) return true;
        return false;
    });
}

/**
 * Returns pending floor orders whose current version has not yet been marked as seen by the user.
 */
export function getUnreadFloorOrders(
    orders: FloorOrder[],
    seenVersions: Readonly<Record<string, string>>
): FloorOrder[] {
    if (!Array.isArray(orders) || orders.length === 0) {
        return [];
    }
    return orders.filter(order => {
        if (!order?._id) return false;
        return seenVersions[order._id] !== getFloorOrderVersionKey(order);
    });
}

/**
 * Builds a pruned map recording the current versions of all visible pending orders as seen.
 */
export function buildSeenVersionsForOrders(orders: FloorOrder[]): Record<string, string> {
    const next: Record<string, string> = {};
    for (const order of orders) {
        if (!order?._id) continue;
        next[order._id] = getFloorOrderVersionKey(order);
    }
    return next;
}

function readSeenFloorOrderVersions(): Record<string, string> {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.localStorage.getItem(FLOOR_ORDER_SEEN_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, string>;
        }
    } catch {
        // Ignore storage errors
    }
    return {};
}

function writeSeenFloorOrderVersions(seenMap: Record<string, string>): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(FLOOR_ORDER_SEEN_STORAGE_KEY, JSON.stringify(seenMap));
    } catch {
        // Ignore quota / private browsing errors
    }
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
        const requester = (order.requested_by || '').trim();
        const requesterSuffix = requester ? ` · By ${requester}` : '';
        return {
            title: 'New Floor Order Placed',
            body: `${order.item_name} (Qty ${qty})${requesterSuffix}`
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
    const batchRequester = (newOrders.find(o => o.requested_by?.trim())?.requested_by || '').trim();
    const batchRequesterSuffix = batchRequester ? ` · By ${batchRequester}` : '';

    return {
        title: `${newOrders.length} New Floor Orders Placed`,
        body: `${summaryList} (Total Qty ${totalQty})${batchRequesterSuffix}`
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
 * Omits ServiceWorker-only options (e.g. renotify) so desktop browsers do not reject it.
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
            tag: `floor-order-alert-${Date.now()}`
        });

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
    autoMarkSeen?: boolean;
    onNewOrders?: (newOrders: FloorOrder[]) => void;
}

export interface UseFloorOrderNotificationsResult {
    pendingOrders: FloorOrder[];
    unreadOrders: FloorOrder[];
    unreadCount: number;
    loading: boolean;
    error: string | null;
    refreshNow: () => Promise<void>;
    markAllSeen: (ordersOverride?: FloorOrder[]) => void;
}

/**
 * Polls pending Floor Orders globally (including background tabs and cross-tab broadcasts),
 * detects both brand-new orders and quantity increases on existing pending orders,
 * and persists read/seen versions cleanly so viewing clears the badge.
 */
export function useFloorOrderNotifications({
    pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
    enabled = true,
    autoMarkSeen = false,
    onNewOrders
}: UseFloorOrderNotificationsOptions = {}): UseFloorOrderNotificationsResult {
    const [pendingOrders, setPendingOrders] = useState<FloorOrder[]>([]);
    const [seenVersions, setSeenVersions] = useState<Record<string, string>>(() =>
        readSeenFloorOrderVersions()
    );
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const hasSeededBaselineRef = useRef<boolean>(false);
    const previousSnapshotRef = useRef<Map<string, FloorOrderSnapshotEntry>>(new Map());
    const inFlightRef = useRef<boolean>(false);
    const onNewOrdersRef = useRef(onNewOrders);
    const autoMarkSeenRef = useRef(autoMarkSeen);
    const baseTitleRef = useRef<string | null>(null);

    useEffect(() => {
        onNewOrdersRef.current = onNewOrders;
    }, [onNewOrders]);

    useEffect(() => {
        autoMarkSeenRef.current = autoMarkSeen;
    }, [autoMarkSeen]);

    const markAllSeen = useCallback(
        (ordersOverride?: FloorOrder[]) => {
            const targetOrders = ordersOverride ?? pendingOrders;
            const nextSeen = buildSeenVersionsForOrders(targetOrders);
            setSeenVersions(nextSeen);
            writeSeenFloorOrderVersions(nextSeen);
        },
        [pendingOrders]
    );

    const fetchPendingOrders = useCallback(async () => {
        if (!enabled || inFlightRef.current) {
            return;
        }
        inFlightRef.current = true;
        try {
            const orders = await getFloorOrders('PENDING');
            const latestSnapshot = buildFloorOrderSnapshotMap(orders);

            if (!hasSeededBaselineRef.current) {
                hasSeededBaselineRef.current = true;
                previousSnapshotRef.current = latestSnapshot;
            } else {
                const newlyArrived = detectNewFloorOrders(previousSnapshotRef.current, orders);
                previousSnapshotRef.current = latestSnapshot;
                if (newlyArrived.length > 0 && !autoMarkSeenRef.current) {
                    onNewOrdersRef.current?.(newlyArrived);
                }
            }

            if (autoMarkSeenRef.current) {
                const nextSeen = buildSeenVersionsForOrders(orders);
                setSeenVersions(nextSeen);
                writeSeenFloorOrderVersions(nextSeen);
            } else {
                // Prune resolved orders from seen storage so storage never grows indefinitely
                setSeenVersions(prev => {
                    const pruned: Record<string, string> = {};
                    let changed = false;
                    for (const order of orders) {
                        if (order?._id && prev[order._id]) {
                            pruned[order._id] = prev[order._id];
                        }
                    }
                    if (Object.keys(pruned).length !== Object.keys(prev).length) {
                        changed = true;
                    }
                    if (changed) {
                        writeSeenFloorOrderVersions(pruned);
                        return pruned;
                    }
                    return prev;
                });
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

    // Immediately mark pending orders as seen when the user navigates onto Floor Orders tab
    useEffect(() => {
        if (autoMarkSeen && pendingOrders.length > 0) {
            markAllSeen(pendingOrders);
        }
    }, [autoMarkSeen, pendingOrders, markAllSeen]);

    useEffect(() => {
        if (!enabled) {
            setLoading(false);
            return;
        }

        void fetchPendingOrders();

        // Poll even when tab is hidden so desktop notifications trigger reliably in background tabs
        const intervalId = window.setInterval(() => {
            void fetchPendingOrders();
        }, pollIntervalMs);

        const handleFocus = () => {
            void fetchPendingOrders();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                void fetchPendingOrders();
            }
        };

        const handleStorageSync = (event: StorageEvent) => {
            if (event.key === FLOOR_ORDER_SEEN_STORAGE_KEY) {
                setSeenVersions(readSeenFloorOrderVersions());
            }
        };

        const handleLocalOrderEvent = () => {
            void fetchPendingOrders();
        };

        let broadcastChannel: BroadcastChannel | null = null;
        try {
            if (typeof BroadcastChannel !== 'undefined') {
                broadcastChannel = new BroadcastChannel(FLOOR_ORDER_BROADCAST_CHANNEL);
                broadcastChannel.onmessage = () => {
                    void fetchPendingOrders();
                };
            }
        } catch {
            broadcastChannel = null;
        }

        const handleServiceWorkerMessage = (event: MessageEvent) => {
            if (event.data?.type === 'FLOOR_ORDERS_PUSH') {
                broadcastFloorOrdersChanged();
                void fetchPendingOrders();
            }
        };

        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
        }

        window.addEventListener('focus', handleFocus);
        window.addEventListener('storage', handleStorageSync);
        window.addEventListener(FLOOR_ORDER_UPDATED_EVENT, handleLocalOrderEvent);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.clearInterval(intervalId);
            if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
            }
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener('storage', handleStorageSync);
            window.removeEventListener(FLOOR_ORDER_UPDATED_EVENT, handleLocalOrderEvent);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            if (broadcastChannel) {
                broadcastChannel.close();
            }
        };
    }, [enabled, pollIntervalMs, fetchPendingOrders]);

    const unreadOrders = useMemo(
        () => getUnreadFloorOrders(pendingOrders, seenVersions),
        [pendingOrders, seenVersions]
    );

    const unreadCount = unreadOrders.length;

    // Reflect unread count in browser tab title cleanly while preserving the clean base title
    useEffect(() => {
        if (typeof document === 'undefined') return;
        if (baseTitleRef.current === null) {
            baseTitleRef.current = document.title.replace(/^\(\d+\)\s+/, '');
        }
        const cleanTitle = baseTitleRef.current;
        document.title = unreadCount > 0 ? `(${unreadCount}) ${cleanTitle}` : cleanTitle;
        syncAppBadgeCount(unreadCount);

        return () => {
            if (baseTitleRef.current !== null) {
                document.title = baseTitleRef.current;
            }
        };
    }, [unreadCount]);

    return {
        pendingOrders,
        unreadOrders,
        unreadCount,
        loading,
        error,
        refreshNow: fetchPendingOrders,
        markAllSeen
    };
}
