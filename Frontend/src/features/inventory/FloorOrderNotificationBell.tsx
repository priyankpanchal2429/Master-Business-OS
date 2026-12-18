import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { FloorOrder, normalizeVendorName } from './floorOrder.service';
import {
    BrowserNotificationSupportState,
    formatFloorOrderAlertMessage,
    getBrowserNotificationPermission,
    triggerBrowserFloorOrderNotification,
    useFloorOrderNotifications
} from './useFloorOrderNotifications';
import {
    enableWebPushNotifications,
    runTestPushWithAutoRecovery,
    syncPushSubscriptionIfGranted
} from './pushNotifications.service';
import { sanitizeRequesterLabel } from './floorOrderRequester';

function formatRelativeOrderTime(dateInput?: string): string {
    if (!dateInput) return '';
    const timestamp = new Date(dateInput).getTime();
    if (Number.isNaN(timestamp)) return '';

    const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (diffSeconds < 60) return 'Just now';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(timestamp).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short'
    });
}

export const FloorOrderNotificationBell: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const { showToast } = useToast();
    const containerRef = useRef<HTMLDivElement | null>(null);

    const [isOpen, setIsOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [highlightedOrderIds, setHighlightedOrderIds] = useState<Set<string>>(() => new Set());
    const [permissionState, setPermissionState] = useState<BrowserNotificationSupportState>(() =>
        getBrowserNotificationPermission()
    );
    const [pushSubscribed, setPushSubscribed] = useState(false);
    const [pushTesting, setPushTesting] = useState(false);

    useEffect(() => {
        let mounted = true;
        syncPushSubscriptionIfGranted()
            .then(status => {
                if (mounted) {
                    setPermissionState(status.permission);
                    setPushSubscribed(status.subscribed);
                }
            })
            .catch(() => {});
        return () => {
            mounted = false;
        };
    }, []);

    const isViewingFloorOrdersTab =
        location.pathname === '/inventory' && searchParams.get('tab') === 'floor_orders';

    const handleNewOrders = useCallback(
        (newOrders: FloorOrder[]) => {
            const { title, body } = formatFloorOrderAlertMessage(newOrders);
            showToast(`${title}: ${body}`, 'info');
            if (!pushSubscribed) {
                triggerBrowserFloorOrderNotification(title, body, () => {
                    navigate('/inventory?tab=floor_orders');
                });
            }
        },
        [navigate, pushSubscribed, showToast]
    );

    const { pendingOrders, unreadOrders, unreadCount, loading, refreshNow, markAllSeen } =
        useFloorOrderNotifications({
            autoMarkSeen: isViewingFloorOrdersTab,
            onNewOrders: handleNewOrders
        });

    const openFloorOrdersTab = useCallback(() => {
        markAllSeen();
        setIsOpen(false);
        navigate('/inventory?tab=floor_orders');
    }, [markAllSeen, navigate]);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideClick = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen]);

    const handleToggleOpen = () => {
        setPermissionState(getBrowserNotificationPermission());
        setIsOpen(prev => {
            const nextOpen = !prev;
            if (nextOpen) {
                // Preserve NEW indicator for this open session, then immediately clear unread badge
                setHighlightedOrderIds(new Set(unreadOrders.map(o => o._id)));
                markAllSeen();
            } else {
                setHighlightedOrderIds(new Set());
            }
            return nextOpen;
        });
    };

    const handleRefreshClick = async () => {
        setRefreshing(true);
        try {
            await refreshNow();
        } finally {
            setRefreshing(false);
        }
    };

    const handleEnableDesktopAlerts = async () => {
        const status = await enableWebPushNotifications('/inventory?tab=floor_orders');
        setPermissionState(status.permission);
        setPushSubscribed(status.subscribed);
        if (status.permission === 'granted' && status.subscribed) {
            showToast('Background & lock-screen notifications enabled on this device.', 'success');
        } else if (status.permission === 'granted') {
            showToast('Browser notifications enabled (open-tab mode).', 'success');
        } else if (status.permission === 'denied') {
            showToast('Notifications were blocked in browser settings.', 'warning');
        }
    };

    const handleSendTestPush = async () => {
        setPushTesting(true);
        try {
            const outcome = await runTestPushWithAutoRecovery('/inventory?tab=floor_orders');
            setPermissionState(outcome.permission);
            setPushSubscribed(outcome.subscribed);
            showToast(outcome.message, outcome.ok ? 'success' : 'warning');
        } catch {
            showToast('Could not send test push notification.', 'error');
        } finally {
            setPushTesting(false);
        }
    };

    const pendingCount = pendingOrders.length;
    const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={handleToggleOpen}
                aria-label={
                    unreadCount > 0
                        ? `Floor Order Notifications (${unreadCount} unread)`
                        : `Floor Order Notifications (${pendingCount} pending)`
                }
                aria-expanded={isOpen}
                title={
                    unreadCount > 0
                        ? `${unreadCount} unread floor order alert${unreadCount === 1 ? '' : 's'}`
                        : pendingCount > 0
                          ? `${pendingCount} pending floor order${pendingCount === 1 ? '' : 's'} (seen)`
                          : 'Floor Order Notifications'
                }
                className="relative w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-dark-bg dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all border border-slate-100 dark:border-dark-border shrink-0"
            >
                <Icons.Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-dark-card">
                        {badgeLabel}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-dark-border flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-dark-bg/50">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-bold text-slate-800 dark:text-white truncate">
                                Floor Orders
                            </span>
                            <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    pendingCount > 0
                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                        : 'bg-slate-200/80 text-slate-600 dark:bg-dark-hover dark:text-dark-muted'
                                }`}
                            >
                                {pendingCount} pending
                            </span>
                        </div>
                        <div className="flex items-center gap-1">
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => markAllSeen()}
                                    className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                >
                                    Mark read
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleRefreshClick}
                                disabled={refreshing}
                                title="Check for new floor orders"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 dark:text-dark-muted dark:hover:text-white dark:hover:bg-dark-hover transition-colors disabled:opacity-50"
                            >
                                <Icons.RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                    </div>

                    {/* Browser / Background Push Notification Opt-in Banner */}
                    {permissionState === 'default' && (
                        <div className="px-4 py-2.5 bg-blue-50/80 dark:bg-blue-500/10 border-b border-blue-100 dark:border-blue-500/20 flex items-center justify-between gap-3">
                            <p className="text-xs text-blue-800 dark:text-blue-200 leading-snug">
                                Get alerts even when the tab or bookmark is closed.
                            </p>
                            <button
                                type="button"
                                onClick={handleEnableDesktopAlerts}
                                className="shrink-0 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                            >
                                Enable
                            </button>
                        </div>
                    )}

                    {/* Pending Orders List */}
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-border">
                        {loading && pendingOrders.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-dark-muted">
                                Checking floor orders...
                            </div>
                        ) : pendingOrders.length === 0 ? (
                            <div className="px-4 py-7 text-center">
                                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    No pending floor orders
                                </p>
                                <p className="text-[11px] text-slate-400 dark:text-dark-muted mt-1">
                                    New orders submitted from Quick Order will notify you here.
                                </p>
                            </div>
                        ) : (
                            pendingOrders.slice(0, 8).map(order => {
                                const vendor = normalizeVendorName(order.vendor_name);
                                const timeLabel = formatRelativeOrderTime(order.updatedAt || order.createdAt);
                                const isNewlySeen = highlightedOrderIds.has(order._id);
                                return (
                                    <button
                                        key={order._id}
                                        type="button"
                                        onClick={openFloorOrdersTab}
                                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors flex items-start justify-between gap-3 ${
                                            isNewlySeen ? 'bg-blue-50/40 dark:bg-blue-500/5' : ''
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                {isNewlySeen && (
                                                    <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                                                )}
                                                <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                                                    {order.item_name}
                                                </p>
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-dark-muted truncate mt-0.5">
                                                {vendor} · By {sanitizeRequesterLabel(order.requested_by)}
                                            </p>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                                                Qty {Number(order.quantity) || 1}
                                            </span>
                                            {timeLabel && (
                                                <p className="text-[10px] text-slate-400 dark:text-dark-muted mt-1">
                                                    {timeLabel}
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    {/* Footer CTA */}
                    <div className="px-4 py-2.5 border-t border-slate-100 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg/50 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] text-slate-400 dark:text-dark-muted truncate">
                                {permissionState === 'granted'
                                    ? pushSubscribed
                                        ? 'Background alerts on'
                                        : 'Desktop alerts on'
                                    : permissionState === 'denied'
                                      ? 'Alerts blocked'
                                      : 'In-app alerts active'}
                            </span>
                            {permissionState === 'granted' && pushSubscribed && (
                                <button
                                    type="button"
                                    onClick={handleSendTestPush}
                                    disabled={pushTesting}
                                    className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-dark-hover text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-50"
                                >
                                    {pushTesting ? 'Sending...' : 'Test'}
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={openFloorOrdersTab}
                            className="text-xs font-bold text-brand-primary dark:text-blue-400 hover:underline shrink-0"
                        >
                            View Floor Orders →
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
