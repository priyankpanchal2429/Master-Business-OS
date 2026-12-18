import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Icons } from '../../components/Icons';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import { buildWhatsAppChatUrl, openWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
import {
    CatalogSearchItem,
    FloorOrder,
    FloorOrderCreateInput,
    QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
    buildVendorWhatsAppOrderMessage,
    collectFloorVendorOptions,
    extractApiErrorMessage,
    formatModelAndSize,
    getFloorOrders,
    groupFloorOrdersByVendor,
    matchesNormalizedQuery,
    normalizeVendorName,
    searchFloorCatalog,
    submitFloorOrderBatch
} from './floorOrder.service';
import {
    applyHydratedImageMap,
    getInventoryItemImages,
    mergeCompactWithHydratedImages,
    readInventorySnapshot,
    writeInventorySnapshot
} from './inventory.service';
import { useProgressiveImageHydration } from './useProgressiveImageHydration';
import { CartEntry, QuickOrderCartList } from './QuickOrderCartList';
import { PendingFloorOrdersDrawer } from './PendingFloorOrdersDrawer';
import { getVendors, type Vendor } from '../vendors/vendor.service';
import { getEmployees } from '../employees/employee.service';
import {
    extractActiveEmployeeNames,
    readSavedRequesterName,
    resolveFallbackRequesterName,
    sanitizeRequesterLabel,
    writeSavedRequesterName
} from './floorOrderRequester';
import {
    BrowserNotificationSupportState,
    getBrowserNotificationPermission
} from './useFloorOrderNotifications';
import {
    enableWebPushNotifications,
    isIosSafariNotInstalled,
    runTestPushWithAutoRecovery,
    setPreferredPushTargetRoute,
    syncAppBadgeCount,
    syncPushSubscriptionIfGranted
} from './pushNotifications.service';

const CUSTOM_VENDOR_SENTINEL = '__CUSTOM_VENDOR__';

const QUICK_NOTE_CHIPS = ['Urgent', 'Lathe', 'Welding', 'Store'] as const;
const INITIAL_VISIBLE_COUNT = 30;
const VISIBLE_BATCH_SIZE = 30;
const PWA_IMAGE_HYDRATION_BATCH_SIZE = 20;

const resolveCatalogModelTitle = (item: CatalogSearchItem): string => {
    const spec = formatModelAndSize(item);
    return spec !== '-' ? spec : item.name;
};

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface QuickOrderMobileProps {
    embedded?: boolean;
    catalogRevision?: number;
    onSubmitted?: () => void;
}

export const QuickOrderMobile: React.FC<QuickOrderMobileProps> = ({
    embedded = false,
    catalogRevision = 0,
    onSubmitted
}) => {
    const { showToast } = useToast();
    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);

    useEffect(() => {
        if (!embedded) {
            applyThemePreference(isDarkMode);
        }
    }, [isDarkMode, embedded]);

    const [query, setQuery] = useState('');
    const [catalog, setCatalog] = useState<CatalogSearchItem[]>(
        () => readInventorySnapshot<CatalogSearchItem>(QUICK_ORDER_CATALOG_SNAPSHOT_KEY) || []
    );
    const [loadingCatalog, setLoadingCatalog] = useState(() => catalog.length === 0);
    const catalogCountRef = useRef(catalog.length);
    catalogCountRef.current = catalog.length;
    const [catalogError, setCatalogError] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
    const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

    const [cart, setCart] = useState<CartEntry[]>([]);
    const [cartOpen, setCartOpen] = useState(false);
    const [noteTargetKey, setNoteTargetKey] = useState<string | null>(null);
    const [mobileTab, setMobileTab] = useState<'catalog' | 'pending' | 'custom'>(() => {
        if (embedded || typeof window === 'undefined') return 'catalog';
        const param = new URLSearchParams(window.location.search).get('tab');
        if (param === 'pending' || param === 'custom') return param;
        return 'catalog';
    });
    const [permissionState, setPermissionState] = useState<BrowserNotificationSupportState>(() =>
        getBrowserNotificationPermission()
    );
    const [pushSubscribed, setPushSubscribed] = useState(false);
    const [alertPanelOpen, setAlertPanelOpen] = useState(false);
    const [alertBannerDismissed, setAlertBannerDismissed] = useState(false);
    const [testingPush, setTestingPush] = useState(false);
    const iosNeedsHomeScreen = useMemo(() => isIosSafariNotInstalled(), []);
    const [employeeNames, setEmployeeNames] = useState<string[]>([]);
    const [savedRequesterName, setSavedRequesterName] = useState<string>(() => readSavedRequesterName());
    const [draftRequesterName, setDraftRequesterName] = useState<string>(() => readSavedRequesterName());
    const [isTypingCustomRequester, setIsTypingCustomRequester] = useState(false);
    const [customRequesterInput, setCustomRequesterInput] = useState('');
    const [showRequesterModal, setShowRequesterModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [showSendConfirm, setShowSendConfirm] = useState(false);
    const [pendingCartDelete, setPendingCartDelete] = useState<
        { mode: 'single'; entry: CartEntry } | { mode: 'clear' } | null
    >(null);
    const [orderSuccessPopup, setOrderSuccessPopup] = useState<{ itemCount: number; totalQty: number } | null>(null);

    const [recentOrders, setRecentOrders] = useState<FloorOrder[]>([]);
    const [showSyncedDrawer, setShowSyncedDrawer] = useState(false);

    const [showCustomForm, setShowCustomForm] = useState(false);
    const [customName, setCustomName] = useState('');
    const [customSpec, setCustomSpec] = useState('');
    const [customVendor, setCustomVendor] = useState('');
    const [isTypingCustomVendor, setIsTypingCustomVendor] = useState(false);
    const [registeredVendors, setRegisteredVendors] = useState<Vendor[]>([]);
    const [customQty, setCustomQty] = useState('1');
    const [customNotes, setCustomNotes] = useState('');
    const [zoomedImage, setZoomedImage] = useState<{ url: string; name: string } | null>(null);
    const [selectedDetailItem, setSelectedDetailItem] = useState<CatalogSearchItem | null>(null);
    const [detailQty, setDetailQty] = useState<number>(1);
    const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(() => new Set());

    const markImageFailed = useCallback((url?: string) => {
        if (!url) return;
        setFailedImageUrls(prev => {
            if (prev.has(url)) return prev;
            const next = new Set(prev);
            next.add(url);
            return next;
        });
    }, []);

    const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const detailDialogRef = useRef<HTMLDivElement>(null);
    const detailOpenerRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        if (!selectedDetailItem) return;
        detailOpenerRef.current = document.activeElement as HTMLElement | null;
        detailDialogRef.current?.focus();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (zoomedImage) {
                setZoomedImage(null);
            } else {
                setSelectedDetailItem(null);
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            detailOpenerRef.current?.focus?.();
        };
    }, [selectedDetailItem, zoomedImage]);

    useEffect(() => {
        const handler = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e as BeforeInstallPromptEvent);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => window.removeEventListener('beforeinstallprompt', handler);
    }, []);

    useEffect(() => {
        if (embedded || typeof document === 'undefined') return;

        const viewportMeta = document.querySelector('meta[name="viewport"]');
        const previousContent = viewportMeta?.getAttribute('content') || '';
        viewportMeta?.setAttribute(
            'content',
            'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
        );

        const preventGesture = (e: Event) => {
            e.preventDefault();
        };

        const preventPinchTouchMove = (e: TouchEvent) => {
            if (e.touches.length > 1) {
                e.preventDefault();
            }
        };

        document.addEventListener('gesturestart', preventGesture, { passive: false });
        document.addEventListener('gesturechange', preventGesture, { passive: false });
        document.addEventListener('touchmove', preventPinchTouchMove, { passive: false });

        return () => {
            if (viewportMeta && previousContent) {
                viewportMeta.setAttribute('content', previousContent);
            }
            document.removeEventListener('gesturestart', preventGesture);
            document.removeEventListener('gesturechange', preventGesture);
            document.removeEventListener('touchmove', preventPinchTouchMove);
        };
    }, [embedded]);

    const loadRecentPending = useCallback(async (throwOnError = false) => {
        try {
            const pending = await getFloorOrders('PENDING');
            setRecentOrders(pending);
        } catch (err) {
            if (throwOnError) throw err;
            // Non-blocking badge refresh
        }
    }, []);

    const loadVendors = useCallback(async () => {
        try {
            const list = await getVendors();
            setRegisteredVendors(Array.isArray(list) ? list : []);
        } catch {
            // Non-blocking: catalog/recent order vendor names still populate options
        }
    }, []);

    const loadEmployeeNames = useCallback(async () => {
        try {
            const list = await getEmployees();
            setEmployeeNames(extractActiveEmployeeNames(list));
        } catch {
            // Non-blocking: falls back to custom requester input if offline
        }
    }, []);

    const loadCatalog = useCallback(async (throwOnError = false) => {
        setCatalogError(null);
        setLoadingCatalog(catalogCountRef.current === 0);
        try {
            const items = await searchFloorCatalog('', 1000, { compact: true });
            writeInventorySnapshot(items, QUICK_ORDER_CATALOG_SNAPSHOT_KEY);
            setCatalog(prev => mergeCompactWithHydratedImages(items, prev));
        } catch (err) {
            if (catalogCountRef.current === 0) {
                setCatalogError(extractApiErrorMessage(err, 'Unable to load inventory catalog'));
            }
            if (throwOnError) throw err;
        } finally {
            setLoadingCatalog(false);
        }
    }, []);

    const handleManualRefresh = useCallback(async () => {
        try {
            await Promise.all([loadCatalog(true), loadRecentPending(true), loadVendors()]);
            showToast('Updated catalog & pending orders', 'success');
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to refresh Floor Order data'), 'error');
        }
    }, [loadCatalog, loadRecentPending, loadVendors, showToast]);

    const {
        pullDistance,
        isPulling,
        isRefreshing,
        isReadyToRefresh,
        triggerRefresh,
        touchHandlers: pullTouchHandlers
    } = usePullToRefresh({
        onRefresh: handleManualRefresh,
        enabled:
            !embedded &&
            !zoomedImage &&
            !selectedDetailItem &&
            !cartOpen &&
            mobileTab !== 'custom' &&
            !noteTargetKey
    });

    useEffect(() => {
        loadCatalog();
        loadRecentPending();
        void loadVendors();
        void loadEmployeeNames();

        const handleFocusOrVisible = () => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                loadCatalog();
                void loadRecentPending();
            }
        };
        const handleSwMessage = (event: MessageEvent) => {
            if (event.data?.type === 'FLOOR_ORDERS_PUSH') {
                void loadRecentPending();
            }
        };
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', handleSwMessage);
        }
        window.addEventListener('focus', handleFocusOrVisible);
        document.addEventListener('visibilitychange', handleFocusOrVisible);
        return () => {
            if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                navigator.serviceWorker.removeEventListener('message', handleSwMessage);
            }
            window.removeEventListener('focus', handleFocusOrVisible);
            document.removeEventListener('visibilitychange', handleFocusOrVisible);
        };
    }, [loadCatalog, loadRecentPending, loadVendors, loadEmployeeNames]);

    useEffect(() => {
        if (embedded) return;
        let mounted = true;
        syncPushSubscriptionIfGranted()
            .then(status => {
                if (!mounted) return;
                setPermissionState(status.permission);
                setPushSubscribed(status.subscribed);
                if (status.subscribed) {
                    void setPreferredPushTargetRoute('/quick-order?tab=pending');
                }
            })
            .catch(() => {});
        return () => {
            mounted = false;
        };
    }, [embedded]);

    useEffect(() => {
        if (!embedded && mobileTab === 'pending') {
            syncAppBadgeCount(0);
        }
    }, [embedded, mobileTab, recentOrders.length]);

    const handleEnablePhoneAlerts = async () => {
        if (iosNeedsHomeScreen) {
            setAlertPanelOpen(true);
            showToast('On iPhone: tap Share → Add to Home Screen first.', 'info');
            return;
        }
        const status = await enableWebPushNotifications('/quick-order?tab=pending');
        setPermissionState(status.permission);
        setPushSubscribed(status.subscribed);
        if (status.permission === 'granted' && status.subscribed) {
            setAlertPanelOpen(false);
            setAlertBannerDismissed(true);
            showToast('App notifications enabled on this device.', 'success');
        } else if (status.permission === 'granted') {
            showToast('Notifications allowed, but background server VAPID keys are missing.', 'warning');
        } else if (status.permission === 'denied') {
            setAlertPanelOpen(true);
            showToast('Notifications are blocked in device browser settings.', 'warning');
        }
    };

    const handleTestPhoneAlert = async () => {
        setTestingPush(true);
        try {
            const outcome = await runTestPushWithAutoRecovery('/quick-order?tab=pending');
            setPermissionState(outcome.permission);
            setPushSubscribed(outcome.subscribed);
            showToast(outcome.message, outcome.ok ? 'success' : 'warning');
        } catch {
            showToast('Could not send test push notification.', 'error');
        } finally {
            setTestingPush(false);
        }
    };

    useEffect(() => {
        if (catalogRevision > 0) {
            loadCatalog();
        }
    }, [catalogRevision, loadCatalog]);

    const cartByCatalogId = useMemo(() => {
        const map = new Map<string, CartEntry>();
        for (const entry of cart) {
            if (entry.inventory_item_id) {
                map.set(entry.inventory_item_id, entry);
            }
        }
        return map;
    }, [cart]);

    const displayedCatalog = useMemo(() => {
        const hasQuery = query.trim().length > 0;
        if (!hasQuery) return catalog;
        return catalog.filter(item => matchesNormalizedQuery(item, query));
    }, [catalog, query]);

    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [query]);

    const visibleCatalog = useMemo(
        () => displayedCatalog.slice(0, visibleCount),
        [displayedCatalog, visibleCount]
    );

    const hasMoreCatalog = displayedCatalog.length > visibleCatalog.length;

    useEffect(() => {
        if (!hasMoreCatalog) return;
        const sentinel = loadMoreSentinelRef.current;
        if (!sentinel || typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) {
                    setVisibleCount(prev => prev + VISIBLE_BATCH_SIZE);
                }
            },
            { rootMargin: '250px' }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMoreCatalog, visibleCatalog.length]);

    const catalogImageMap = useMemo(() => {
        const map: Record<string, string> = {};
        for (const item of catalog) {
            if (item._id && item.image_url) {
                map[item._id] = item.image_url;
            }
        }
        return map;
    }, [catalog]);

    const prioritizedHydrationItems = useMemo(() => {
        const pendingIds = new Set(
            recentOrders.map(o => o.inventory_item_id).filter(Boolean) as string[]
        );
        const pendingCatalogItems =
            pendingIds.size > 0 ? catalog.filter(item => pendingIds.has(item._id)) : [];
        return [...pendingCatalogItems, ...visibleCatalog];
    }, [recentOrders, catalog, visibleCatalog]);

    const handleBatchImagesHydrated = useCallback((imageMap: Record<string, string>) => {
        setCatalog(prev => applyHydratedImageMap(prev, imageMap));
    }, []);

    useProgressiveImageHydration({
        enabled: true,
        prioritizedItems: prioritizedHydrationItems,
        allItems: catalog,
        onBatchHydrated: handleBatchImagesHydrated,
        batchSize: PWA_IMAGE_HYDRATION_BATCH_SIZE
    });

    const pendingVendorGroups = useMemo(
        () => groupFloorOrdersByVendor(recentOrders),
        [recentOrders]
    );

    const vendorOptions = useMemo(
        () =>
            collectFloorVendorOptions([
                ...registeredVendors.map(v => v.name),
                ...catalog.map(i => i.vendor_name),
                ...recentOrders.map(o => o.vendor_name),
            ]),
        [catalog, recentOrders, registeredVendors]
    );

    const totalCartQty = useMemo(
        () => cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
        [cart]
    );

    const resolveVendorPhone = useCallback(
        (vendorName: string): string | undefined => {
            const target = normalizeVendorName(vendorName).toLowerCase();
            return registeredVendors.find(
                v => v.name && v.name.trim().toLowerCase() === target
            )?.phone;
        },
        [registeredVendors]
    );

    const copyTextFallback = useCallback(async (text: string): Promise<boolean> => {
        if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
            return false;
        }
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            return false;
        }
    }, []);

    const handleCopyPendingVendorMessage = useCallback(
        async (vendorName: string, orders: FloorOrder[]) => {
            const message = buildVendorWhatsAppOrderMessage(vendorName, orders);
            const copied = await copyTextFallback(message);
            showToast(
                copied
                    ? `Copied ${normalizeVendorName(vendorName)} order text`
                    : 'Unable to copy automatically',
                copied ? 'success' : 'error'
            );
        },
        [copyTextFallback, showToast]
    );

    const handleSendPendingVendorWhatsApp = useCallback(
        async (vendorName: string, orders: FloorOrder[]) => {
            const message = buildVendorWhatsAppOrderMessage(vendorName, orders);
            const phone = resolveVendorPhone(vendorName);
            const whatsappUrl = buildWhatsAppChatUrl(message, phone);
            const opened = openWhatsAppChatUrl(whatsappUrl);
            if (!opened) {
                const copied = await copyTextFallback(message);
                showToast(
                    copied
                        ? 'WhatsApp popup blocked — order text copied to clipboard'
                        : 'Unable to open WhatsApp in this browser',
                    copied ? 'info' : 'error'
                );
            }
        },
        [copyTextFallback, resolveVendorPhone, showToast]
    );

    const setCatalogItemQuantity = (item: CatalogSearchItem, nextQty: number) => {
        const cleanQty = Math.max(1, Math.round(nextQty) || 1);
        setCart(prev => {
            const existingIdx = prev.findIndex(c => c.inventory_item_id === item._id);
            if (existingIdx >= 0) {
                return prev.map((c, idx) =>
                    idx === existingIdx ? { ...c, quantity: cleanQty } : c
                );
            }
            return [
                ...prev,
                {
                    localKey: `cat_${item._id}`,
                    inventory_item_id: item._id,
                    item_name: item.name,
                    sku: item.sku || '',
                    model_number: item.model_number || '',
                    size: item.size || '',
                    vendor_name: normalizeVendorName(item.vendor_name),
                    quantity: cleanQty,
                    notes: ''
                }
            ];
        });
    };

    const openItemDetails = (item: CatalogSearchItem) => {
        const existing = cartByCatalogId.get(item._id);
        setDetailQty(existing ? existing.quantity : 1);
        setSelectedDetailItem(item);
        if (item.has_inline_image && !item.image_url) {
            getInventoryItemImages([item._id])
                .then(imageMap => {
                    const imgUrl = imageMap[String(item._id)];
                    if (imgUrl) {
                        setSelectedDetailItem(prev =>
                            prev && prev._id === item._id ? { ...prev, image_url: imgUrl } : prev
                        );
                    }
                })
                .catch(() => {});
        }
    };

    const handleSaveDetailItem = () => {
        if (!selectedDetailItem) return;
        setCatalogItemQuantity(selectedDetailItem, detailQty);
        setSelectedDetailItem(null);
    };

    const handleTogglePending = () => {
        setShowSyncedDrawer(prev => !prev);
    };

    const addOrIncrementCatalogItem = (item: CatalogSearchItem) => {
        setCart(prev => {
            const existingIdx = prev.findIndex(c => c.inventory_item_id === item._id);
            if (existingIdx >= 0) {
                return prev.map((c, idx) =>
                    idx === existingIdx ? { ...c, quantity: c.quantity + 1 } : c
                );
            }
            return [
                ...prev,
                {
                    localKey: `cat_${item._id}`,
                    inventory_item_id: item._id,
                    item_name: item.name,
                    sku: item.sku || '',
                    model_number: item.model_number || '',
                    size: item.size || '',
                    vendor_name: normalizeVendorName(item.vendor_name),
                    quantity: 1,
                    notes: ''
                }
            ];
        });
    };

    const updateCartQty = (localKey: string, nextQty: number) => {
        if (nextQty <= 0) {
            const target = cart.find(c => c.localKey === localKey);
            if (target) {
                setPendingCartDelete({ mode: 'single', entry: target });
            }
            return;
        }
        setCart(prev =>
            prev.map(c => (c.localKey === localKey ? { ...c, quantity: Math.round(nextQty) } : c))
        );
    };

    const requestClearCart = () => {
        if (cart.length > 0) {
            setPendingCartDelete({ mode: 'clear' });
        }
    };

    const confirmCartDelete = () => {
        if (!pendingCartDelete) return;
        if (pendingCartDelete.mode === 'clear') {
            setCart([]);
            setNoteTargetKey(null);
            setCartOpen(false);
        } else {
            const targetKey = pendingCartDelete.entry.localKey;
            setCart(prev => prev.filter(c => c.localKey !== targetKey));
            setNoteTargetKey(prev => (prev === targetKey ? null : prev));
        }
        setPendingCartDelete(null);
    };

    const updateCartField = (localKey: string, field: 'notes' | 'vendor_name', value: string) => {
        setCart(prev => prev.map(c => (c.localKey === localKey ? { ...c, [field]: value } : c)));
    };

    const toggleQuickNote = (localKey: string, currentNotes: string | undefined, tag: string) => {
        const existingParts = (currentNotes || '')
            .split(';')
            .map(s => s.trim())
            .filter(Boolean);
        const idx = existingParts.findIndex(p => p.toLowerCase() === tag.toLowerCase());
        const nextParts =
            idx >= 0 ? existingParts.filter((_, i) => i !== idx) : [...existingParts, tag];
        updateCartField(localKey, 'notes', nextParts.join('; '));
    };

    const handleAddCustomItem = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedSpec = customSpec.trim();
        const trimmedName = customName.trim();
        const primaryItemName = trimmedName || trimmedSpec;
        if (!primaryItemName) {
            showToast('Enter model or part number first', 'warning');
            return;
        }
        const qty = Math.max(1, parseInt(customQty, 10) || 1);
        setCart(prev => [
            ...prev,
            {
                localKey: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                inventory_item_id: null,
                item_name: primaryItemName,
                model_number: trimmedSpec,
                vendor_name: normalizeVendorName(customVendor),
                quantity: qty,
                notes: customNotes.trim()
            }
        ]);
        setCustomName('');
        setCustomSpec('');
        setCustomVendor('');
        setIsTypingCustomVendor(false);
        setCustomQty('1');
        setCustomNotes('');
        setShowCustomForm(false);
        setMobileTab('catalog');
        showToast(`Added "${trimmedSpec || primaryItemName}" to order list`, 'success');
    };

    useEffect(() => {
        if (!orderSuccessPopup) return;
        const timer = setTimeout(() => setOrderSuccessPopup(null), 2600);
        return () => clearTimeout(timer);
    }, [orderSuccessPopup]);

    const syncDraftRequesterState = useCallback(
        (currentName: string) => {
            const trimmed = currentName.trim();
            if (trimmed && employeeNames.some(n => n.toLowerCase() === trimmed.toLowerCase())) {
                const matched = employeeNames.find(n => n.toLowerCase() === trimmed.toLowerCase()) || trimmed;
                setDraftRequesterName(matched);
                setIsTypingCustomRequester(false);
                setCustomRequesterInput('');
            } else if (trimmed) {
                setDraftRequesterName('');
                setIsTypingCustomRequester(true);
                setCustomRequesterInput(trimmed);
            } else if (employeeNames.length === 0) {
                setDraftRequesterName('');
                setIsTypingCustomRequester(true);
                setCustomRequesterInput('');
            } else {
                setDraftRequesterName('');
                setIsTypingCustomRequester(false);
                setCustomRequesterInput('');
            }
        },
        [employeeNames]
    );

    const requestSubmitOrder = () => {
        if (cart.length === 0 || submitting) return;
        syncDraftRequesterState(savedRequesterName);
        setShowSendConfirm(true);
    };

    const openRequesterSwitcher = () => {
        syncDraftRequesterState(savedRequesterName);
        setShowRequesterModal(true);
    };

    const activeResolvedRequester = useMemo(() => {
        const chosen = isTypingCustomRequester
            ? customRequesterInput.trim()
            : draftRequesterName.trim();
        return chosen;
    }, [customRequesterInput, draftRequesterName, isTypingCustomRequester]);

    const handleSaveDeviceRequester = () => {
        const resolved = sanitizeRequesterLabel(activeResolvedRequester);
        if (resolved === 'Unknown') return;
        writeSavedRequesterName(resolved);
        setSavedRequesterName(resolved);
        setShowRequesterModal(false);
        showToast(`Saved "${resolved}" for this phone`, 'success');
    };

    const handleSubmitOrder = async () => {
        if (cart.length === 0 || submitting) return;
        const resolvedRequester = savedRequesterName
            ? sanitizeRequesterLabel(savedRequesterName)
            : resolveFallbackRequesterName(activeResolvedRequester);
        if (resolvedRequester !== 'Unknown') {
            writeSavedRequesterName(resolvedRequester);
            setSavedRequesterName(resolvedRequester);
        }
        setShowSendConfirm(false);
        setSubmitting(true);
        try {
            const submittedQty = totalCartQty;
            const payload: FloorOrderCreateInput[] = cart.map(({ localKey: _k, ...rest }) => ({
                ...rest,
                vendor_name: normalizeVendorName(rest.vendor_name)
            }));
            const created = await submitFloorOrderBatch(payload, resolvedRequester);
            setCart([]);
            setCartOpen(false);
            setNoteTargetKey(null);
            setRecentOrders(prev => {
                const byId = new Map(prev.map(o => [o._id, o]));
                for (const item of created) {
                    byId.set(item._id, item);
                }
                return Array.from(byId.values()).sort(
                    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                );
            });
            setOrderSuccessPopup({ itemCount: created.length, totalQty: submittedQty });
            onSubmitted?.();
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to submit floor orders'), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleInstallApp = async () => {
        if (!installPrompt) return;
        await installPrompt.prompt();
        await installPrompt.userChoice;
        setInstallPrompt(null);
    };

    const renderSearchInput = () => (
        <div className="relative flex-1 min-w-0">
            <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search model no, part..."
                className="w-full min-w-0 h-10 pl-9 sm:pl-10 pr-8 sm:pr-9 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm font-semibold text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {query && (
                <button
                    type="button"
                    onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-200 dark:bg-dark-hover flex items-center justify-center text-slate-600 dark:text-slate-300"
                    aria-label="Clear search"
                >
                    <Icons.X className="w-3.5 h-3.5" />
                </button>
            )}
        </div>
    );

    const renderSearchToolbar = () => (
        <div className="flex items-center gap-2">
            {renderSearchInput()}
            <button
                type="button"
                onClick={() => setShowCustomForm(prev => !prev)}
                className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors shrink-0 ${
                    showCustomForm
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200 border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover'
                }`}
            >
                <Icons.Plus className="w-4 h-4" />
                <span>Custom</span>
            </button>
            {embedded && (
                <button
                    type="button"
                    onClick={handleTogglePending}
                    className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                        showSyncedDrawer
                            ? 'bg-primary text-white border-primary'
                            : 'bg-slate-100 dark:bg-dark-bg border-slate-200 dark:border-dark-border text-slate-800 dark:text-slate-200'
                    }`}
                >
                    <Icons.Clock className="w-3.5 h-3.5" />
                    <span>Pending: {recentOrders.length}</span>
                </button>
            )}
        </div>
    );

    const handlePendingOrderUpdated = useCallback(
        (updated: FloorOrder) => {
            setRecentOrders(prev => {
                if (updated.status !== 'PENDING') {
                    return prev.filter(o => o._id !== updated._id);
                }
                return prev.map(o => (o._id === updated._id ? updated : o));
            });
            onSubmitted?.();
        },
        [onSubmitted]
    );

    const handlePendingOrderDeleted = useCallback(
        (orderId: string) => {
            setRecentOrders(prev => prev.filter(o => o._id !== orderId));
            onSubmitted?.();
        },
        [onSubmitted]
    );

    const renderPendingDrawer = () =>
        showSyncedDrawer ? (
            <PendingFloorOrdersDrawer
                totalPendingCount={recentOrders.length}
                vendorGroups={pendingVendorGroups}
                itemImages={catalogImageMap}
                onClose={() => setShowSyncedDrawer(false)}
                onSendVendorWhatsApp={handleSendPendingVendorWhatsApp}
                onCopyVendorMessage={handleCopyPendingVendorMessage}
                onOrderUpdated={handlePendingOrderUpdated}
                onOrderDeleted={handlePendingOrderDeleted}
            />
        ) : null;

    const renderCustomPartForm = (isTabView = false) => (
        <form
            onSubmit={handleAddCustomItem}
            className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-4 shadow-sm space-y-3"
        >
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-dark-text">
                        Add Custom Part
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-dark-muted mt-0.5">
                        Add unlisted model directly to your draft.
                    </p>
                </div>
                {!isTabView && (
                    <button
                        type="button"
                        onClick={() => setShowCustomForm(false)}
                        className="text-slate-400 p-1"
                        aria-label="Close custom part form"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                )}
            </div>

            <div className="space-y-2.5">
                <input
                    type="text"
                    required
                    placeholder="Model / Part No. * (e.g. UCP 208)"
                    value={customSpec}
                    onChange={e => setCustomSpec(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm font-semibold text-slate-900 dark:text-dark-text"
                />
                <div className="grid grid-cols-3 gap-2">
                    {vendorOptions.length > 0 && !isTypingCustomVendor ? (
                        <select
                            aria-label="Vendor"
                            value={customVendor}
                            onChange={e => {
                                const val = e.target.value;
                                if (val === CUSTOM_VENDOR_SENTINEL) {
                                    setCustomVendor('');
                                    setIsTypingCustomVendor(true);
                                } else {
                                    setCustomVendor(val);
                                }
                            }}
                            className="col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        >
                            <option value="">Select Vendor (optional)</option>
                            {vendorOptions.map(vendorName => (
                                <option key={vendorName} value={vendorName}>
                                    {vendorName}
                                </option>
                            ))}
                            <option value={CUSTOM_VENDOR_SENTINEL}>+ Other / Type new vendor...</option>
                        </select>
                    ) : (
                        <div className="col-span-2 flex items-center gap-1.5 min-w-0">
                            <input
                                type="text"
                                aria-label="Custom vendor name"
                                placeholder="Type vendor name..."
                                value={customVendor}
                                onChange={e => setCustomVendor(e.target.value)}
                                autoFocus={isTypingCustomVendor}
                                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                            />
                            {vendorOptions.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsTypingCustomVendor(false);
                                        setCustomVendor('');
                                    }}
                                    className="h-10 px-2.5 rounded-xl bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0"
                                >
                                    List
                                </button>
                            )}
                        </div>
                    )}
                    <input
                        type="number"
                        min={1}
                        placeholder="Qty *"
                        value={customQty}
                        onChange={e => setCustomQty(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-sm font-bold text-center"
                    />
                </div>
                <input
                    type="text"
                    placeholder="Worker / Machine Note (optional)"
                    value={customNotes}
                    onChange={e => setCustomNotes(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-sm font-semibold"
                />
            </div>
            <button
                type="submit"
                className="w-full h-10 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs shadow-sm active:scale-[0.98] transition-all"
            >
                + Add to Draft Order
            </button>
        </form>
    );

    const renderQuickNotePopover = () => {
        if (!noteTargetKey) return null;
        const target = cart.find(c => c.localKey === noteTargetKey);
        if (!target) return null;
        const title = formatModelAndSize(target) !== '-' ? formatModelAndSize(target) : target.item_name;

        return (
            <div className="fixed inset-x-3 bottom-[84px] max-w-md mx-auto z-50 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-2xl p-3.5 space-y-2.5 animate-scale-in">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-dark-text truncate">
                        Note · {title}
                    </span>
                    <button
                        type="button"
                        onClick={() => setNoteTargetKey(null)}
                        className="text-xs font-bold text-primary dark:text-blue-400 px-2 py-0.5 rounded-lg"
                    >
                        Done
                    </button>
                </div>
                <input
                    type="text"
                    placeholder="Machine or urgent note..."
                    value={target.notes || ''}
                    onChange={e => updateCartField(target.localKey, 'notes', e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_NOTE_CHIPS.map(chip => {
                        const isSelected = (target.notes || '')
                            .toLowerCase()
                            .split(';')
                            .map(s => s.trim())
                            .includes(chip.toLowerCase());
                        return (
                            <button
                                key={chip}
                                type="button"
                                onClick={() => toggleQuickNote(target.localKey, target.notes, chip)}
                                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                                    isSelected
                                        ? 'bg-primary text-white'
                                        : 'bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {isSelected ? `✓ ${chip}` : `+ ${chip}`}
                            </button>
                        );
                    })}
                    {target.notes && (
                        <button
                            type="button"
                            onClick={() => updateCartField(target.localKey, 'notes', '')}
                            className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-500"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderCatalogFeed = () => {
        const catalogGridClass = embedded
            ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2'
            : 'grid grid-cols-3 gap-1.5';
        const skeletonIds = embedded ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [1, 2, 3, 4, 5, 6];

        return (
        <div className="space-y-3">
            {/* Collapsible Custom / Non-Catalog Part Form (embedded desktop toggle) */}
            {embedded && showCustomForm && renderCustomPartForm(false)}

            {/* Product Results */}
            {catalogError ? (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-2xl p-4 text-center space-y-2">
                    <p className="text-sm font-bold text-red-700 dark:text-red-300">{catalogError}</p>
                    <button
                        type="button"
                        onClick={() => void loadCatalog()}
                        className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                    >
                        Retry
                    </button>
                </div>
            ) : loadingCatalog && catalog.length === 0 ? (
                <div className={catalogGridClass}>
                    {skeletonIds.map(n => (
                        <div
                            key={n}
                            className="h-36 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border animate-pulse"
                        />
                    ))}
                </div>
            ) : displayedCatalog.length === 0 ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-8 text-center space-y-3">
                    <Icons.Search className="w-8 h-8 text-slate-300 mx-auto" />
                    <div>
                        <p className="text-sm font-bold text-slate-800 dark:text-dark-text">
                            No catalog match for &ldquo;{query}&rdquo;
                        </p>
                        <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
                            Try another model number or add it as a custom part.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setCustomSpec(query);
                            if (embedded) {
                                setShowCustomForm(true);
                            } else {
                                setMobileTab('custom');
                            }
                        }}
                        className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold"
                    >
                        + Add &ldquo;{query || 'New Part'}&rdquo; as Custom Part
                    </button>
                </div>
            ) : (
                <div className={catalogGridClass}>
                    {visibleCatalog.map(item => {
                        const inCart = cartByCatalogId.get(item._id);
                        const modelTitle = resolveCatalogModelTitle(item);
                        const isThreeCol = !embedded;

                        return (
                            <div
                                key={item._id}
                                onClick={() => openItemDetails(item)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={e => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        openItemDetails(item);
                                    }
                                }}
                                className={`group cursor-pointer select-none bg-white dark:bg-dark-card flex flex-col justify-between transition-all shadow-2xs border rounded-xl p-1.5 gap-1.5 ${
                                    inCart
                                        ? 'border-primary ring-2 ring-blue-500/15'
                                        : 'border-slate-200/80 dark:border-dark-border hover:border-slate-300 dark:hover:border-slate-600'
                                }`}
                            >
                                {/* Proportion-matched white studio tile */}
                                <div className="relative w-full bg-white border border-slate-200/70 dark:border-slate-700/80 overflow-hidden flex items-center justify-center p-0.5 aspect-[4/3] rounded-lg">
                                    {item.image_url && !failedImageUrls.has(item.image_url) ? (
                                        <img
                                            src={item.image_url}
                                            alt={modelTitle}
                                            loading="lazy"
                                            decoding="async"
                                            onError={() => markImageFailed(item.image_url)}
                                            className="w-full h-full object-contain"
                                        />
                                    ) : (
                                        <Icons.Inventory
                                            className={`w-6 h-6 text-slate-300 dark:text-slate-600 ${
                                                item.has_inline_image && !item.image_url
                                                    ? 'animate-pulse'
                                                    : ''
                                            }`}
                                        />
                                    )}

                                    {isThreeCol && inCart && (
                                        <button
                                            type="button"
                                            onClick={e => {
                                                e.stopPropagation();
                                                setNoteTargetKey(prev =>
                                                    prev === inCart.localKey
                                                        ? null
                                                        : inCart.localKey
                                                );
                                            }}
                                            title={
                                                inCart.notes
                                                    ? `Note: ${inCart.notes}`
                                                    : 'Add quick note'
                                            }
                                            aria-label={`Note for ${modelTitle}`}
                                            className={`absolute top-1 right-1 w-5 h-5 rounded-md border flex items-center justify-center shadow-2xs transition-colors ${
                                                inCart.notes
                                                    ? 'bg-amber-500 border-amber-500 text-white'
                                                    : 'bg-white/95 border-slate-200 text-slate-600'
                                            }`}
                                        >
                                            <Icons.Edit className="w-3 h-3" />
                                        </button>
                                    )}
                                </div>

                                {/* Model Number Only */}
                                <div
                                    className={`px-0.5 font-black tracking-tight text-slate-900 dark:text-dark-text text-xs ${
                                        isThreeCol
                                            ? 'leading-tight line-clamp-2 min-h-[30px]'
                                            : 'truncate'
                                    }`}
                                >
                                    {modelTitle}
                                </div>

                                {/* Compact Action Row */}
                                {inCart ? (
                                    <div
                                        onClick={e => e.stopPropagation()}
                                        className="flex items-center gap-1"
                                    >
                                        <div className="flex-1 bg-primary text-white flex items-center justify-between px-0.5 shadow-xs h-7 rounded-lg">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateCartQty(
                                                        inCart.localKey,
                                                        inCart.quantity - 1
                                                    )
                                                }
                                                className="hover:bg-white/15 font-black flex items-center justify-center active:scale-90 w-6 h-6 rounded text-xs"
                                                aria-label={`Decrease quantity for ${modelTitle}`}
                                            >
                                                −
                                            </button>
                                            <span className="text-xs font-black tabular-nums">
                                                {inCart.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateCartQty(
                                                        inCart.localKey,
                                                        inCart.quantity + 1
                                                    )
                                                }
                                                className="hover:bg-white/15 font-black flex items-center justify-center active:scale-90 w-6 h-6 rounded text-xs"
                                                aria-label={`Increase quantity for ${modelTitle}`}
                                            >
                                                +
                                            </button>
                                        </div>
                                        {!isThreeCol && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setNoteTargetKey(prev =>
                                                        prev === inCart.localKey
                                                            ? null
                                                            : inCart.localKey
                                                    )
                                                }
                                                title={
                                                    inCart.notes
                                                        ? `Note: ${inCart.notes}`
                                                        : 'Add quick note'
                                                }
                                                aria-label={`Note for ${modelTitle}`}
                                                className={`relative w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                                    inCart.notes
                                                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                                                        : 'bg-slate-100 dark:bg-dark-bg border-slate-200 dark:border-dark-border text-slate-500 dark:text-slate-300'
                                                }`}
                                            >
                                                <Icons.Edit className="w-3.5 h-3.5" />
                                                {inCart.notes && (
                                                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={e => {
                                            e.stopPropagation();
                                            addOrIncrementCatalogItem(item);
                                        }}
                                        className="w-full bg-slate-100 dark:bg-dark-bg hover:bg-primary hover:text-white border border-slate-200 dark:border-dark-border text-xs font-extrabold text-slate-900 dark:text-dark-text transition-colors active:scale-95 h-7 rounded-lg"
                                    >
                                        + Add
                                    </button>
                                )}
                            </div>
                        );
                    })}
                    {hasMoreCatalog && (
                        <div
                            ref={loadMoreSentinelRef}
                            className="col-span-full pt-2 flex justify-center"
                        >
                            <button
                                type="button"
                                onClick={() => setVisibleCount(prev => prev + VISIBLE_BATCH_SIZE)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                            >
                                Show More ({displayedCatalog.length - visibleCatalog.length}{' '}
                                remaining)
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
        );
    };

    const renderItemDetailPopup = () => {
        if (!selectedDetailItem) return null;
        const isInCart = Boolean(cartByCatalogId.get(selectedDetailItem._id));
        const spec = formatModelAndSize(selectedDetailItem);
        const whereUsedTags = (selectedDetailItem.in_use || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);

        const hasDescription =
            Boolean(selectedDetailItem.description?.trim()) &&
            selectedDetailItem.description!.trim().toLowerCase() !==
                selectedDetailItem.name.trim().toLowerCase();

        return (
            <div
                onClick={() => setSelectedDetailItem(null)}
                className="fixed inset-0 z-[105] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
            >
                <div
                    ref={detailDialogRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="quick-order-detail-title"
                    tabIndex={-1}
                    onClick={e => e.stopPropagation()}
                    className="relative w-full max-w-md max-h-[88dvh] overflow-y-auto bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-2xl p-5 sm:p-6 flex flex-col gap-4 animate-scale-in focus:outline-none"
                >
                    {/* Accessible Close Button (44px touch target) */}
                    <button
                        type="button"
                        onClick={() => setSelectedDetailItem(null)}
                        className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        aria-label="Close item details"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>

                    {/* Balanced Horizontal Product Header */}
                    <div className="flex items-center gap-3.5 pr-10">
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center p-2 overflow-hidden shadow-2xs shrink-0">
                            {selectedDetailItem.image_url && !failedImageUrls.has(selectedDetailItem.image_url) ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setZoomedImage({
                                            url: selectedDetailItem.image_url!,
                                            name: selectedDetailItem.name
                                        })
                                    }
                                    aria-label={`Zoom image for ${selectedDetailItem.name}`}
                                    className="w-full h-full flex items-center justify-center cursor-zoom-in rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                >
                                    <img
                                        src={selectedDetailItem.image_url}
                                        alt={selectedDetailItem.name}
                                        onError={() => markImageFailed(selectedDetailItem.image_url)}
                                        className="w-full h-full object-contain"
                                    />
                                </button>
                            ) : (
                                <Icons.Inventory className="w-8 h-8 text-slate-300" />
                            )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                            {selectedDetailItem.category && (
                                <span className="inline-flex px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/35 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50 text-[11px] font-bold tracking-wide">
                                    {selectedDetailItem.category}
                                </span>
                            )}
                            <h3
                                id="quick-order-detail-title"
                                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug break-words"
                            >
                                {selectedDetailItem.name}
                            </h3>
                        </div>
                    </div>

                    {/* Details Grid (Description, Specs, Where Used) */}
                    {(hasDescription || spec !== '-' || whereUsedTags.length > 0) && (
                        <div className="space-y-2.5 text-sm">
                            {hasDescription && (
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border space-y-1">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Description
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                                        {selectedDetailItem.description}
                                    </p>
                                </div>
                            )}

                            {spec !== '-' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {selectedDetailItem.model_number && selectedDetailItem.model_number !== '-' && (
                                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border">
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Model Number
                                            </div>
                                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                                                {selectedDetailItem.model_number}
                                            </div>
                                        </div>
                                    )}
                                    {selectedDetailItem.size && selectedDetailItem.size !== '-' && (
                                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border">
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Size / Spec
                                            </div>
                                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                                                {selectedDetailItem.size}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {whereUsedTags.length > 0 && (
                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border space-y-1.5">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Where Used
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {whereUsedTags.map(tag => (
                                            <span
                                                key={tag}
                                                className="px-2.5 py-0.5 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-700 dark:text-slate-200"
                                            >
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Quantity Selector + Full-Height Action Footer */}
                    <div className="pt-3 border-t border-slate-100 dark:border-dark-border flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Quantity
                            </span>
                            <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-2xl p-1">
                                <button
                                    type="button"
                                    disabled={detailQty <= 1}
                                    onClick={() => setDetailQty(q => Math.max(1, q - 1))}
                                    className="w-11 h-11 rounded-xl bg-white dark:bg-dark-card text-slate-800 dark:text-dark-text font-black text-lg flex items-center justify-center shadow-2xs active:scale-95 transition-transform disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                    aria-label="Decrease modal quantity"
                                >
                                    −
                                </button>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    value={detailQty}
                                    onChange={e =>
                                        setDetailQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                                    }
                                    aria-label="Order quantity"
                                    className="w-14 h-11 text-center font-black text-lg text-slate-900 dark:text-dark-text bg-transparent tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl appearance-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => setDetailQty(q => q + 1)}
                                    className="w-11 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-lg flex items-center justify-center shadow-2xs active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                    aria-label="Increase modal quantity"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleSaveDetailItem}
                            className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                        >
                            <Icons.Check className="w-4 h-4 shrink-0" />
                            <span>{isInCart ? `Update QTY (${detailQty})` : `Add to Order (${detailQty})`}</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const renderOrderSuccessPopup = () =>
        orderSuccessPopup ? (
            <div
                onClick={() => setOrderSuccessPopup(null)}
                className="fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-6"
            >
                <div
                    onClick={e => e.stopPropagation()}
                    className="w-full max-w-xs bg-white dark:bg-dark-card rounded-3xl border border-emerald-200 dark:border-emerald-800/60 p-6 shadow-2xl text-center space-y-3 animate-scale-in"
                >
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <Icons.Check className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                        <h3 className="text-lg font-black text-slate-900 dark:text-dark-text">
                            Order Placed!
                        </h3>
                        <p className="text-sm font-medium text-slate-500 dark:text-dark-muted">
                            Sent {orderSuccessPopup.itemCount}{' '}
                            {orderSuccessPopup.itemCount === 1 ? 'item' : 'items'} (Qty{' '}
                            {orderSuccessPopup.totalQty}) to Office Inventory.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setOrderSuccessPopup(null)}
                        className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm active:scale-95 transition-all"
                    >
                        OK
                    </button>
                </div>
            </div>
        ) : null;

    const renderRequesterChipSelector = (showPromptHeading = true) => (
        <div className="space-y-2 text-left">
            {showPromptHeading && (
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Who is placing this order?
                    </span>
                    {activeResolvedRequester && (
                        <span className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400 truncate max-w-[140px]">
                            {activeResolvedRequester}
                        </span>
                    )}
                </div>
            )}

            {employeeNames.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto py-0.5">
                    {employeeNames.map(name => {
                        const selected =
                            !isTypingCustomRequester &&
                            draftRequesterName.trim().toLowerCase() === name.toLowerCase();
                        return (
                            <button
                                key={name}
                                type="button"
                                onClick={() => {
                                    setIsTypingCustomRequester(false);
                                    setDraftRequesterName(name);
                                }}
                                className={`px-2.5 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                                    selected
                                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                        : 'bg-slate-50 dark:bg-dark-bg border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-dark-hover'
                                }`}
                            >
                                {name}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => {
                            setIsTypingCustomRequester(true);
                            setDraftRequesterName('');
                        }}
                        className={`px-2.5 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                            isTypingCustomRequester
                                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                : 'bg-slate-50 dark:bg-dark-bg border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300'
                        }`}
                    >
                        Other…
                    </button>
                </div>
            )}

            {(isTypingCustomRequester || employeeNames.length === 0) && (
                <input
                    type="text"
                    value={customRequesterInput}
                    onChange={e => setCustomRequesterInput(e.target.value)}
                    placeholder="Enter worker name (e.g. Ramesh)"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm font-semibold text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
            )}
        </div>
    );

    const renderOrderConfirmDialogs = () => (
        <>
            {showSendConfirm && (
                <div
                    onClick={() => setShowSendConfirm(false)}
                    className={`fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex justify-center overflow-y-auto ${
                        !savedRequesterName && isTypingCustomRequester
                            ? 'items-start sm:items-center pt-12 sm:p-4 px-4 pb-6'
                            : 'items-center p-4'
                    }`}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="floor-order-confirm-title"
                        onClick={e => e.stopPropagation()}
                        className="w-full max-w-sm max-h-[82dvh] overflow-y-auto bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border p-5 shadow-2xl space-y-4 animate-scale-in"
                    >
                        <div className="space-y-1">
                            <h3
                                id="floor-order-confirm-title"
                                className="text-base font-black text-slate-900 dark:text-dark-text"
                            >
                                {savedRequesterName ? 'Confirm Order Submission' : 'Send Floor Order?'}
                            </h3>
                            <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted">
                                {cart.length} {cart.length === 1 ? 'item' : 'items'} (Total Qty{' '}
                                {totalCartQty}) to Office Inventory
                                {savedRequesterName ? ` · By ${savedRequesterName}` : ''}
                            </p>
                        </div>

                        {!savedRequesterName && renderRequesterChipSelector()}

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setShowSendConfirm(false)}
                                className="h-11 rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleSubmitOrder()}
                                className="h-11 px-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white font-extrabold text-sm shadow-sm active:scale-95 transition-all truncate"
                            >
                                {savedRequesterName
                                    ? 'Confirm & Send'
                                    : activeResolvedRequester
                                      ? `Send as ${activeResolvedRequester.split(' ')[0]}`
                                      : 'Send as Unknown'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showRequesterModal && (
                <div
                    onClick={() => setShowRequesterModal(false)}
                    className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-12 sm:p-4 px-4 pb-6 overflow-y-auto"
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        onClick={e => e.stopPropagation()}
                        className="w-full max-w-sm max-h-[82dvh] overflow-y-auto bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border p-5 shadow-2xl space-y-4 animate-scale-in"
                    >
                        <div className="space-y-1">
                            <h3 className="text-base font-black text-slate-900 dark:text-dark-text">
                                Who is using this phone?
                            </h3>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted">
                                Selected name is remembered on future orders from this device.
                            </p>
                        </div>

                        {renderRequesterChipSelector(false)}

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setShowRequesterModal(false)}
                                className="h-10 rounded-2xl border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 font-bold text-xs"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={!activeResolvedRequester}
                                onClick={handleSaveDeviceRequester}
                                className="h-10 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white font-extrabold text-xs"
                            >
                                Save Name
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <ConfirmDialog
                isOpen={Boolean(pendingCartDelete)}
                title={
                    pendingCartDelete?.mode === 'clear'
                        ? 'Clear Draft Order?'
                        : 'Remove Item from Order?'
                }
                message={
                    pendingCartDelete?.mode === 'clear'
                        ? `Remove all ${cart.length} ${cart.length === 1 ? 'item' : 'items'} (Total Qty ${totalCartQty}) from your draft order?`
                        : pendingCartDelete
                        ? `Remove "${pendingCartDelete.entry.item_name}" (Qty ${pendingCartDelete.entry.quantity}) from your draft order?`
                        : ''
                }
                confirmLabel={pendingCartDelete?.mode === 'clear' ? 'Clear All' : 'Remove'}
                variant="danger"
                onConfirm={confirmCartDelete}
                onCancel={() => setPendingCartDelete(null)}
            />
        </>
    );

    const renderLightbox = () =>
        zoomedImage ? (
            <div
                onClick={() => setZoomedImage(null)}
                className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-6"
            >
                <div
                    onClick={e => e.stopPropagation()}
                    className="relative max-w-sm w-full bg-white dark:bg-dark-card rounded-2xl p-3 border border-slate-200 dark:border-dark-border shadow-2xl space-y-2"
                >
                    <div className="flex items-center justify-between gap-2 px-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-dark-text truncate">
                            {zoomedImage.name}
                        </p>
                        <button
                            type="button"
                            onClick={() => setZoomedImage(null)}
                            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-dark-hover flex items-center justify-center text-slate-600 dark:text-slate-300"
                            aria-label="Close image preview"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    </div>
                    <img
                        src={zoomedImage.url}
                        alt={zoomedImage.name}
                        className="w-full max-h-[65vh] object-contain rounded-xl bg-white"
                    />
                </div>
            </div>
        ) : null;

    // Embedded Desktop Split Mode inside Inventory.tsx (single search bar + 2-column split on lg+)
    if (embedded) {
        return (
            <div className="flex-1 flex flex-col min-h-0">
                {/* Sticky Search Toolbar & Pending Section */}
                <div className="sticky top-0 z-20 p-4 sm:px-5 border-b border-slate-100 dark:border-dark-border bg-white/95 dark:bg-dark-card/95 backdrop-blur-md space-y-3">
                    {renderSearchToolbar()}
                    {renderPendingDrawer()}
                </div>

                {/* Split Workspace */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-50/50 dark:bg-dark-bg/20 rounded-b-2xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        <div className="lg:col-span-8 xl:col-span-9">{renderCatalogFeed()}</div>

                        {/* Desktop Right Live Cart */}
                        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-0">
                            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 shadow-sm">
                                <QuickOrderCartList
                                    cart={cart}
                                    totalCartQty={totalCartQty}
                                    submitting={submitting}
                                    vendorOptions={vendorOptions}
                                    onUpdateQty={updateCartQty}
                                    onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                    onClearCart={requestClearCart}
                                    onSubmit={requestSubmitOrder}
                                />
                            </div>
                        </aside>
                    </div>
                </div>

                {/* Tablet / Small Screen Sticky Cart Bar inside embedded mode */}
                {cart.length > 0 && (
                    <div className="lg:hidden sticky bottom-0 z-30 mt-auto">
                        {cartOpen && (
                            <div className="bg-white dark:bg-dark-card border-t border-slate-200 dark:border-dark-border shadow-2xl p-4">
                                <QuickOrderCartList
                                    compact
                                    cart={cart}
                                    totalCartQty={totalCartQty}
                                    submitting={submitting}
                                    vendorOptions={vendorOptions}
                                    onUpdateQty={updateCartQty}
                                    onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                    onSubmit={requestSubmitOrder}
                                />
                            </div>
                        )}
                        <div className="bg-slate-900 dark:bg-slate-950 text-white px-4 py-3 flex items-center justify-between gap-3">
                            <button
                                type="button"
                                onClick={() => setCartOpen(prev => !prev)}
                                className="text-left"
                            >
                                <div className="text-[11px] font-semibold text-slate-300">
                                    {cartOpen ? 'Tap to minimize' : 'Tap to review by vendor'}
                                </div>
                                <div className="text-sm font-black">
                                    {cart.length} {cart.length === 1 ? 'Item' : 'Items'} · Qty {totalCartQty}
                                </div>
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={requestSubmitOrder}
                                className="h-10 px-4 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center gap-1.5"
                            >
                                <Icons.Check className="w-4 h-4" />
                                <span>{submitting ? 'Sending...' : 'Send to Office'}</span>
                            </button>
                        </div>
                    </div>
                )}

                {renderQuickNotePopover()}
                {renderItemDetailPopup()}
                {renderLightbox()}
                {renderOrderSuccessPopup()}
                {renderOrderConfirmDialogs()}
            </div>
        );
    }

    // Standalone Mobile PWA Layout (/quick-order)
    return (
        <div
            {...pullTouchHandlers}
            className="min-h-[100dvh] bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text pb-28 overflow-x-clip touch-pan-y"
        >
            {/* Slim Sticky Mobile Header + Segmented Navigation */}
            <header className="sticky top-0 z-30 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-slate-200/80 dark:border-dark-border px-3.5 safe-pt-header pb-3 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 flex items-center gap-2.5">
                        <img
                            src="/quick-order-icon-192.png"
                            alt="Quick Order — Rajesh Engineering"
                            className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-2xs"
                        />
                        <div className="min-w-0">
                            <h1 className="text-sm font-extrabold tracking-tight truncate">
                                Floor Quick Order
                            </h1>
                            <button
                                type="button"
                                onClick={openRequesterSwitcher}
                                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline truncate max-w-full"
                                title="Switch who is placing orders on this device"
                            >
                                <Icons.Users className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                    {savedRequesterName ? `By ${savedRequesterName}` : 'Select your name'}
                                </span>
                                <Icons.ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {installPrompt && (
                            <button
                                type="button"
                                onClick={handleInstallApp}
                                className="px-2.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold shadow-xs active:scale-95 transition-transform"
                            >
                                Install
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setAlertPanelOpen(prev => !prev)}
                            className={`relative w-8 h-8 rounded-xl flex items-center justify-center active:scale-95 transition-transform border ${
                                pushSubscribed
                                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                                    : 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
                            }`}
                            title={
                                pushSubscribed
                                    ? 'Order push alerts active'
                                    : 'Turn on app-style order alerts'
                            }
                            aria-label="Order alert settings"
                            aria-expanded={alertPanelOpen}
                        >
                            <Icons.Bell className="w-4 h-4" />
                            <span
                                className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-dark-card ${
                                    pushSubscribed ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                            />
                        </button>
                        <button
                            type="button"
                            disabled={isRefreshing}
                            onClick={() => void triggerRefresh()}
                            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-60"
                            title="Refresh catalog & pending orders"
                            aria-label="Refresh catalog & pending orders"
                        >
                            <Icons.RefreshCw
                                className={`w-4 h-4 ${
                                    isRefreshing ? 'animate-spin text-blue-600 dark:text-blue-400' : ''
                                }`}
                            />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = !isDarkMode;
                                applyThemePreference(next);
                                setIsDarkMode(next);
                            }}
                            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform"
                            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                        >
                            {isDarkMode ? (
                                <Icons.Sun className="w-4 h-4" />
                            ) : (
                                <Icons.Moon className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                </div>

                {/* Clean 3-Tab Segmented Switcher */}
                <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setMobileTab('catalog');
                            setCartOpen(false);
                            setNoteTargetKey(null);
                        }}
                        className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                            mobileTab === 'catalog'
                                ? 'bg-white dark:bg-dark-card text-primary dark:text-blue-400 shadow-xs'
                                : 'text-slate-500 dark:text-dark-muted'
                        }`}
                    >
                        Catalog
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMobileTab('pending');
                            setCartOpen(false);
                            setNoteTargetKey(null);
                        }}
                        className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                            mobileTab === 'pending'
                                ? 'bg-white dark:bg-dark-card text-primary dark:text-blue-400 shadow-xs'
                                : 'text-slate-500 dark:text-dark-muted'
                        }`}
                    >
                        Pending ({recentOrders.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMobileTab('custom');
                            setCartOpen(false);
                            setNoteTargetKey(null);
                        }}
                        className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                            mobileTab === 'custom'
                                ? 'bg-white dark:bg-dark-card text-primary dark:text-blue-400 shadow-xs'
                                : 'text-slate-500 dark:text-dark-muted'
                        }`}
                    >
                        + Custom
                    </button>
                </div>

                {mobileTab === 'catalog' && renderSearchInput()}

                {/* Compact App-Style Push Alerts Opt-in / Status Strip */}
                {(alertPanelOpen ||
                    (!alertBannerDismissed && !pushSubscribed && permissionState !== 'denied')) && (
                    <div
                        className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs ${
                            pushSubscribed
                                ? 'bg-emerald-50/90 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                                : 'bg-blue-50/90 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/25 text-blue-900 dark:text-blue-200'
                        }`}
                    >
                        <div className="min-w-0 flex-1">
                            {iosNeedsHomeScreen ? (
                                <>
                                    <p className="font-extrabold leading-tight">
                                        Install to Home Screen for App Alerts
                                    </p>
                                    <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                                        On iPhone: tap <strong>Share → Add to Home Screen</strong>, then open the app icon and tap Bell.
                                    </p>
                                </>
                            ) : pushSubscribed ? (
                                <>
                                    <p className="font-extrabold leading-tight">
                                        Order Push Alerts Active
                                    </p>
                                    <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                                        Lock-screen notifications will arrive even when Floor Order is closed.
                                    </p>
                                </>
                            ) : permissionState === 'denied' ? (
                                <>
                                    <p className="font-extrabold leading-tight">
                                        Notifications Blocked in Settings
                                    </p>
                                    <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                                        Allow notifications for this site/app in your phone or browser settings.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="font-extrabold leading-tight">
                                        Turn On Order Alerts Like an App
                                    </p>
                                    <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                                        Get instant notifications when someone places a Floor Order.
                                    </p>
                                </>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {pushSubscribed ? (
                                <button
                                    type="button"
                                    onClick={() => void handleTestPhoneAlert()}
                                    disabled={testingPush}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors disabled:opacity-50"
                                >
                                    {testingPush ? 'Sending...' : 'Test'}
                                </button>
                            ) : !iosNeedsHomeScreen && permissionState !== 'denied' ? (
                                <button
                                    type="button"
                                    onClick={() => void handleEnablePhoneAlerts()}
                                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold transition-colors"
                                >
                                    Enable
                                </button>
                            ) : null}
                            <button
                                type="button"
                                onClick={() => {
                                    setAlertPanelOpen(false);
                                    setAlertBannerDismissed(true);
                                }}
                                aria-label="Dismiss notification prompt"
                                className="p-1 rounded-lg opacity-60 hover:opacity-100"
                            >
                                <Icons.X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                )}
            </header>

            {/* Pull-to-Refresh Feedback Banner */}
            {(isPulling || isRefreshing) && (
                <div
                    style={{ height: `${Math.max(42, pullDistance)}px` }}
                    className="max-w-2xl mx-auto px-3 sm:px-4 flex items-center justify-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 transition-[height] duration-150 overflow-hidden"
                >
                    <Icons.RefreshCw
                        className={`w-4 h-4 transition-transform ${
                            isRefreshing
                                ? 'animate-spin'
                                : isReadyToRefresh
                                ? 'rotate-180'
                                : ''
                        }`}
                    />
                    <span>
                        {isRefreshing
                            ? 'Refreshing Floor Order...'
                            : isReadyToRefresh
                            ? 'Release to refresh'
                            : 'Pull down to refresh'}
                    </span>
                </div>
            )}

            <main className="max-w-2xl mx-auto px-3 pt-3">
                {mobileTab === 'catalog' ? (
                    renderCatalogFeed()
                ) : mobileTab === 'pending' ? (
                    <PendingFloorOrdersDrawer
                        standalone
                        totalPendingCount={recentOrders.length}
                        vendorGroups={pendingVendorGroups}
                        itemImages={catalogImageMap}
                        onSendVendorWhatsApp={handleSendPendingVendorWhatsApp}
                        onCopyVendorMessage={handleCopyPendingVendorMessage}
                        onOrderUpdated={handlePendingOrderUpdated}
                        onOrderDeleted={handlePendingOrderDeleted}
                    />
                ) : (
                    renderCustomPartForm(true)
                )}
            </main>

            {/* Floating Draft Review Sheet Backdrop */}
            {cartOpen && cart.length > 0 && mobileTab !== 'pending' && (
                <div
                    onClick={() => setCartOpen(false)}
                    className="fixed inset-0 bg-black/45 backdrop-blur-[2px] z-30"
                />
            )}

            {/* Floating Glass Bottom Dock + Slide-Up Draft Summary Sheet */}
            {cart.length > 0 && mobileTab !== 'pending' && (
                <div className="fixed safe-bottom-dock inset-x-3 max-w-md mx-auto z-40 space-y-2.5">
                    {cartOpen && (
                        <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-2xl rounded-3xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-dark-text">
                                    Draft Order ({cart.length} · Qty {totalCartQty})
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setCartOpen(false)}
                                    className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-dark-hover text-xs font-bold text-slate-500 dark:text-slate-300"
                                >
                                    Hide
                                </button>
                            </div>
                            <QuickOrderCartList
                                compact
                                cart={cart}
                                totalCartQty={totalCartQty}
                                submitting={submitting}
                                vendorOptions={vendorOptions}
                                onUpdateQty={updateCartQty}
                                onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                onSubmit={requestSubmitOrder}
                            />
                        </div>
                    )}

                    <div className="rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white p-2 pl-3.5 shadow-2xl border border-white/10 flex items-center justify-between gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setNoteTargetKey(null);
                                setCartOpen(prev => !prev);
                            }}
                            className="text-left min-w-0 flex-1"
                        >
                            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                                <span>{cartOpen ? 'Tap to hide draft' : 'Tap to review draft'}</span>
                                <span>{cartOpen ? '▾' : '▴'}</span>
                            </div>
                            <div className="text-sm font-black tabular-nums truncate">
                                {cart.length} {cart.length === 1 ? 'Item' : 'Items'} · Qty {totalCartQty}
                            </div>
                        </button>

                        <button
                            type="button"
                            disabled={submitting}
                            onClick={requestSubmitOrder}
                            className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all shrink-0"
                        >
                            <Icons.Check className="w-4 h-4" />
                            <span>{submitting ? 'Sending...' : 'Send Order'}</span>
                        </button>
                    </div>
                </div>
            )}

            {renderQuickNotePopover()}
            {renderItemDetailPopup()}
            {renderLightbox()}
            {renderOrderSuccessPopup()}
            {renderOrderConfirmDialogs()}
        </div>
    );
};
