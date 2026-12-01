import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Icons } from '../../components/Icons';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import {
    CatalogSearchItem,
    FloorOrder,
    FloorOrderCreateInput,
    QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
    QUICK_ORDER_FREQUENT_SNAPSHOT_KEY,
    extractApiErrorMessage,
    formatModelAndSize,
    getFloorOrders,
    getFrequentCatalogItems,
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

const QUICK_NOTE_CHIPS = ['Urgent', 'Lathe', 'Welding', 'Store'] as const;
const INITIAL_VISIBLE_COUNT = 30;
const VISIBLE_BATCH_SIZE = 30;
const PWA_IMAGE_HYDRATION_BATCH_SIZE = 20;

const extractSortedCategories = (items: CatalogSearchItem[]): string[] =>
    Array.from(new Set(items.map(i => (i.category || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
    );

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
    const { user } = useAuth();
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
    const [frequentItems, setFrequentItems] = useState<CatalogSearchItem[]>(
        () => readInventorySnapshot<CatalogSearchItem>(QUICK_ORDER_FREQUENT_SNAPSHOT_KEY) || []
    );
    const [availableCategories, setAvailableCategories] = useState<string[]>(() =>
        extractSortedCategories(
            readInventorySnapshot<CatalogSearchItem>(QUICK_ORDER_CATALOG_SNAPSHOT_KEY) || []
        )
    );
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [loadingCatalog, setLoadingCatalog] = useState(() => catalog.length === 0);
    const catalogCountRef = useRef(catalog.length);
    catalogCountRef.current = catalog.length;
    const [catalogError, setCatalogError] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
    const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

    const [cart, setCart] = useState<CartEntry[]>([]);
    const [cartOpen, setCartOpen] = useState(false);
    const [expandedNoteKey, setExpandedNoteKey] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [orderSuccessPopup, setOrderSuccessPopup] = useState<{ itemCount: number; totalQty: number } | null>(null);

    const [recentOrders, setRecentOrders] = useState<FloorOrder[]>([]);
    const [showSyncedDrawer, setShowSyncedDrawer] = useState(false);

    const [showCustomForm, setShowCustomForm] = useState(false);
    const [customName, setCustomName] = useState('');
    const [customSpec, setCustomSpec] = useState('');
    const [customVendor, setCustomVendor] = useState('');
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
            const [pending, frequent] = await Promise.all([
                getFloorOrders('PENDING'),
                getFrequentCatalogItems(10, { compact: true })
            ]);
            setRecentOrders(pending);
            writeInventorySnapshot(frequent, QUICK_ORDER_FREQUENT_SNAPSHOT_KEY);
            setFrequentItems(prev => mergeCompactWithHydratedImages(frequent, prev));
        } catch (err) {
            if (throwOnError) throw err;
            // Non-blocking badge refresh
        }
    }, []);

    const loadCatalog = useCallback(async (throwOnError = false) => {
        setCatalogError(null);
        setLoadingCatalog(catalogCountRef.current === 0);
        try {
            const items = await searchFloorCatalog('', 1000, { compact: true });
            writeInventorySnapshot(items, QUICK_ORDER_CATALOG_SNAPSHOT_KEY);
            setCatalog(prev => mergeCompactWithHydratedImages(items, prev));
            setAvailableCategories(extractSortedCategories(items));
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
            await Promise.all([loadCatalog(true), loadRecentPending(true)]);
            showToast('Updated catalog & pending orders', 'success');
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to refresh Floor Order data'), 'error');
        }
    }, [loadCatalog, loadRecentPending, showToast]);

    const {
        pullDistance,
        isPulling,
        isRefreshing,
        isReadyToRefresh,
        triggerRefresh,
        touchHandlers: pullTouchHandlers
    } = usePullToRefresh({
        onRefresh: handleManualRefresh,
        enabled: !embedded && !zoomedImage && !selectedDetailItem && !cartOpen && !showCustomForm
    });

    useEffect(() => {
        loadCatalog();
        loadRecentPending();

        const handleFocusOrVisible = () => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                loadCatalog();
            }
        };
        window.addEventListener('focus', handleFocusOrVisible);
        document.addEventListener('visibilitychange', handleFocusOrVisible);
        return () => {
            window.removeEventListener('focus', handleFocusOrVisible);
            document.removeEventListener('visibilitychange', handleFocusOrVisible);
        };
    }, [loadCatalog, loadRecentPending]);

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
        return catalog.filter(item => {
            if (selectedCategory && (item.category || '').trim() !== selectedCategory) return false;
            if (!hasQuery) return true;
            return matchesNormalizedQuery(item, query);
        });
    }, [catalog, selectedCategory, query]);

    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [query, selectedCategory]);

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

    const prioritizedHydrationItems = useMemo(
        () => [...frequentItems, ...visibleCatalog],
        [frequentItems, visibleCatalog]
    );

    const allHydrationItems = useMemo(
        () => [...frequentItems, ...catalog],
        [frequentItems, catalog]
    );

    const handleBatchImagesHydrated = useCallback((imageMap: Record<string, string>) => {
        setCatalog(prev => applyHydratedImageMap(prev, imageMap));
        setFrequentItems(prev => applyHydratedImageMap(prev, imageMap));
    }, []);

    useProgressiveImageHydration({
        enabled: true,
        prioritizedItems: prioritizedHydrationItems,
        allItems: allHydrationItems,
        onBatchHydrated: handleBatchImagesHydrated,
        batchSize: PWA_IMAGE_HYDRATION_BATCH_SIZE
    });

    const pendingVendorGroups = useMemo(
        () => groupFloorOrdersByVendor(recentOrders),
        [recentOrders]
    );

    const totalCartQty = useMemo(
        () => cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
        [cart]
    );

    const handleSharePendingVendorPdf = async (vendorName: string, orders: FloorOrder[]) => {
        try {
            const { shareOrDownloadVendorPdf } = await import('./purchaseOrderPdf');
            const res = await shareOrDownloadVendorPdf(vendorName, orders);
            if (res.mode === 'shared') {
                showToast(`Shared ${res.summary.filename}`, 'success');
            } else if (res.mode === 'downloaded') {
                showToast(`Saved ${res.summary.filename}`, 'success');
            }
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to export vendor PDF'), 'error');
        }
    };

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
            setCart(prev => prev.filter(c => c.localKey !== localKey));
            setExpandedNoteKey(prev => (prev === localKey ? null : prev));
            return;
        }
        setCart(prev =>
            prev.map(c => (c.localKey === localKey ? { ...c, quantity: Math.round(nextQty) } : c))
        );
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
        const trimmedName = customName.trim();
        if (!trimmedName) {
            showToast('Enter item name first', 'warning');
            return;
        }
        const qty = Math.max(1, parseInt(customQty, 10) || 1);
        setCart(prev => [
            ...prev,
            {
                localKey: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                inventory_item_id: null,
                item_name: trimmedName,
                model_number: customSpec.trim(),
                vendor_name: normalizeVendorName(customVendor),
                quantity: qty,
                notes: customNotes.trim()
            }
        ]);
        setCustomName('');
        setCustomSpec('');
        setCustomVendor('');
        setCustomQty('1');
        setCustomNotes('');
        setShowCustomForm(false);
        showToast(`Added "${trimmedName}" to order list`, 'success');
    };

    useEffect(() => {
        if (!orderSuccessPopup) return;
        const timer = setTimeout(() => setOrderSuccessPopup(null), 2600);
        return () => clearTimeout(timer);
    }, [orderSuccessPopup]);

    const handleSubmitOrder = async () => {
        if (cart.length === 0 || submitting) return;
        setSubmitting(true);
        try {
            const submittedQty = totalCartQty;
            const payload: FloorOrderCreateInput[] = cart.map(({ localKey: _k, ...rest }) => ({
                ...rest,
                vendor_name: normalizeVendorName(rest.vendor_name)
            }));
            const created = await submitFloorOrderBatch(payload, user?.email || 'Workshop Manager');
            setCart([]);
            setCartOpen(false);
            setExpandedNoteKey(null);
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
            getFrequentCatalogItems(10)
                .then(setFrequentItems)
                .catch(() => {});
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

    const renderSearchToolbar = () => (
        <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
                <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search bearing, model..."
                    className={`w-full min-w-0 ${
                        embedded ? 'h-10 text-sm' : 'h-11 sm:h-12 text-base'
                    } pl-9 sm:pl-10 pr-8 sm:pr-9 rounded-2xl bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border font-semibold text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500`}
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
            <button
                type="button"
                onClick={() => setShowCustomForm(prev => !prev)}
                className={`${
                    embedded ? 'h-10 px-3' : 'h-11 sm:h-12 px-3 sm:px-3.5'
                } rounded-2xl font-bold text-xs flex items-center gap-1 sm:gap-1.5 border transition-colors shrink-0 ${
                    showCustomForm
                        ? 'bg-blue-600 text-white border-blue-600'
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
                    className={`h-10 px-3 rounded-2xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                        showSyncedDrawer
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                    }`}
                >
                    <Icons.Clock className="w-3.5 h-3.5" />
                    <span>Pending: {recentOrders.length}</span>
                </button>
            )}
        </div>
    );

    const renderPendingDrawer = () =>
        showSyncedDrawer ? (
            <section className="bg-amber-50/60 dark:bg-dark-bg rounded-2xl border border-amber-200 dark:border-amber-800/50 p-3 sm:p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-dark-text">
                            Pending Orders ({recentOrders.length})
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                            Grouped by supplier — share A4 PDF directly or edit in Floor Orders
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowSyncedDrawer(false)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-white dark:hover:bg-dark-hover shrink-0"
                        aria-label="Close pending section"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                {pendingVendorGroups.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-dark-muted py-1">
                        No pending floor orders right now.
                    </p>
                ) : (
                    <div className="space-y-2.5 max-h-[38dvh] overflow-y-auto pr-0.5">
                        {pendingVendorGroups.map(group => (
                            <div
                                key={group.vendorName}
                                className="rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-2.5 space-y-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="text-xs font-black text-slate-900 dark:text-dark-text truncate">
                                            {group.vendorName}
                                        </div>
                                        <div className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted">
                                            {group.orders.length} items · Qty: {group.totalQty}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleSharePendingVendorPdf(group.vendorName, group.orders)
                                        }
                                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" />
                                        <span>Share PDF</span>
                                    </button>
                                </div>
                                <div className="divide-y divide-slate-100 dark:divide-dark-border">
                                    {group.orders.map(ord => (
                                        <div
                                            key={ord._id}
                                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                                    {ord.item_name}
                                                </div>
                                                {formatModelAndSize(ord) !== '-' && (
                                                    <div className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                                                        {formatModelAndSize(ord)}
                                                    </div>
                                                )}
                                            </div>
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-dark-hover font-black text-slate-800 dark:text-slate-200 shrink-0">
                                                Qty: {ord.quantity}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        ) : null;

    const renderCatalogFeed = () => (
        <div className="space-y-4">
            {/* Collapsible Custom / Non-Catalog Part Form */}
            {showCustomForm && (
                <form
                    onSubmit={handleAddCustomItem}
                    className="bg-white dark:bg-dark-card rounded-2xl border border-blue-200 dark:border-blue-800/60 p-4 shadow-sm space-y-3"
                >
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-black text-blue-700 dark:text-blue-400">
                            Add Custom / Non-Catalog Part
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowCustomForm(false)}
                            className="text-slate-400 p-1"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                            type="text"
                            required
                            placeholder="Item Name *"
                            value={customName}
                            onChange={e => setCustomName(e.target.value)}
                            className="h-11 sm:h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-base sm:text-sm font-semibold"
                        />
                        <input
                            type="text"
                            placeholder="Model / Size / Bearing No."
                            value={customSpec}
                            onChange={e => setCustomSpec(e.target.value)}
                            className="h-11 sm:h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-base sm:text-sm font-semibold"
                        />
                        <input
                            type="text"
                            placeholder="Vendor / Supplier Name"
                            value={customVendor}
                            onChange={e => setCustomVendor(e.target.value)}
                            className="h-11 sm:h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-base sm:text-sm font-semibold"
                        />
                        <input
                            type="number"
                            min={1}
                            placeholder="Qty *"
                            value={customQty}
                            onChange={e => setCustomQty(e.target.value)}
                            className="h-11 sm:h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-base sm:text-sm font-semibold"
                        />
                    </div>
                    <input
                        type="text"
                        placeholder="Worker / Machine Note (optional)"
                        value={customNotes}
                        onChange={e => setCustomNotes(e.target.value)}
                        className="w-full h-11 sm:h-10 px-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-base sm:text-sm font-semibold"
                    />
                    <button
                        type="submit"
                        className="w-full h-10 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-sm active:scale-[0.99] transition-transform"
                    >
                        + Add Custom Item to Order List
                    </button>
                </form>
            )}

            {/* Category Filter Pills (Scrollable inside content to save sticky viewport space on mobile) */}
            {availableCategories.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                    <button
                        type="button"
                        onClick={() => setSelectedCategory('')}
                        className={`h-8 px-3.5 rounded-full text-xs font-bold shrink-0 transition-colors ${
                            selectedCategory === ''
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                                : 'bg-white dark:bg-dark-card text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                        }`}
                    >
                        All
                    </button>
                    {availableCategories.map(cat => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(prev => (prev === cat ? '' : cat))}
                            className={`h-8 px-3.5 rounded-full text-xs font-bold shrink-0 transition-colors ${
                                selectedCategory === cat
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                                    : 'bg-white dark:bg-dark-card text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            )}

            {/* Frequent 1-Tap Shelf */}
            {!query.trim() && !selectedCategory && frequentItems.length > 0 && (
                <section className="space-y-2">
                    <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-dark-muted px-0.5">
                        Frequently Ordered · Tap to Add
                    </h2>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                        {frequentItems.map(item => {
                            const inCart = cartByCatalogId.get(item._id);
                            return (
                                <button
                                    key={`freq_${item._id}`}
                                    type="button"
                                    onClick={() => addOrIncrementCatalogItem(item)}
                                    className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all active:scale-95 ${
                                        inCart
                                            ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-500 text-blue-800 dark:text-blue-200'
                                            : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border text-slate-800 dark:text-dark-text hover:border-slate-300 dark:hover:border-slate-600'
                                    }`}
                                >
                                    {item.image_url && !failedImageUrls.has(item.image_url) && (
                                        <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center p-0.5 shrink-0">
                                            <img
                                                src={item.image_url}
                                                alt={item.name}
                                                onError={() => markImageFailed(item.image_url)}
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                    )}
                                    <div className="max-w-[140px]">
                                        <div className="text-xs font-bold truncate">{item.name}</div>
                                        {(item.description?.trim() || formatModelAndSize(item) !== '-') && (
                                            <div className="text-[10px] text-slate-500 dark:text-dark-muted truncate">
                                                {item.description?.trim() || formatModelAndSize(item)}
                                            </div>
                                        )}
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                                        {inCart ? inCart.quantity : 'Add'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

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
                <div className={embedded ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2.5'}>
                    {[1, 2, 3, 4].map(n => (
                        <div
                            key={n}
                            className="h-24 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border animate-pulse"
                        />
                    ))}
                </div>
            ) : displayedCatalog.length === 0 ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-8 text-center space-y-3">
                    <Icons.Search className="w-8 h-8 text-slate-300 mx-auto" />
                    <div>
                        <p className="text-sm font-bold text-slate-800 dark:text-dark-text">
                            No catalog match for &ldquo;{query || selectedCategory}&rdquo;
                        </p>
                        <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
                            Try another bearing number, vendor, or add it as a custom part.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setCustomName(query);
                            setShowCustomForm(true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                    >
                        + Add &ldquo;{query || 'New Part'}&rdquo; as Custom Item
                    </button>
                </div>
            ) : (
                <div className={embedded ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2.5'}>
                    {visibleCatalog.map(item => {
                        const inCart = cartByCatalogId.get(item._id);
                        const spec = formatModelAndSize(item);
                        const subtitleText = item.description?.trim() || (spec !== '-' ? spec : '');
                        const isNoteExpanded = Boolean(inCart && expandedNoteKey === inCart.localKey);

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
                                className={`group cursor-pointer select-none bg-white dark:bg-dark-card rounded-2xl border p-3 sm:p-3.5 transition-all shadow-2xs ${
                                    inCart
                                        ? 'border-blue-500 ring-2 ring-blue-500/15'
                                        : 'border-slate-200 dark:border-dark-border hover:border-slate-300 dark:hover:border-slate-600'
                                }`}
                            >
                                <div className="flex items-start gap-2.5 sm:gap-3">
                                    {/* Neutral-Framed Thumbnail */}
                                    <div
                                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border flex items-center justify-center overflow-hidden shrink-0 p-1 sm:p-1.5 ${
                                            item.image_url && !failedImageUrls.has(item.image_url)
                                                ? 'bg-white border-slate-200/90 dark:border-slate-700/80 shadow-inner'
                                                : 'bg-slate-50 dark:bg-dark-bg border-slate-200 dark:border-dark-border'
                                        }`}
                                    >
                                        {item.image_url && !failedImageUrls.has(item.image_url) ? (
                                            <img
                                                src={item.image_url}
                                                alt={item.name}
                                                loading="lazy"
                                                decoding="async"
                                                onError={() => markImageFailed(item.image_url)}
                                                className="w-full h-full object-contain"
                                            />
                                        ) : (
                                            <Icons.Inventory
                                                className={`w-5 h-5 sm:w-6 sm:h-6 text-slate-300 dark:text-slate-600 ${
                                                    item.has_inline_image && !item.image_url ? 'animate-pulse' : ''
                                                }`}
                                            />
                                        )}
                                    </div>

                                    {/* Item Name & Description Underneath (no Vendor Name) */}
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-dark-text leading-snug line-clamp-2 break-words">
                                            {item.name}
                                        </div>
                                        {subtitleText && (
                                            <p className="text-xs text-slate-500 dark:text-dark-muted leading-relaxed line-clamp-2 break-words">
                                                {subtitleText}
                                            </p>
                                        )}
                                    </div>

                                    {!inCart && (
                                        <button
                                            type="button"
                                            onClick={e => {
                                                e.stopPropagation();
                                                addOrIncrementCatalogItem(item);
                                            }}
                                            className="h-10 sm:h-11 px-3.5 sm:px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition-all"
                                        >
                                            Add
                                        </button>
                                    )}
                                </div>

                                {/* Action Row: +Note on Left, QTY Box on Right */}
                                {inCart && (
                                    <div
                                        onClick={e => e.stopPropagation()}
                                        className="mt-3 pt-2.5 border-t border-slate-100 dark:border-dark-border space-y-2.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setExpandedNoteKey(prev =>
                                                        prev === inCart.localKey ? null : inCart.localKey
                                                    )
                                                }
                                                className={`h-10 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                                                    isNoteExpanded || inCart.notes
                                                        ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                                                        : 'bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200'
                                                }`}
                                            >
                                                {inCart.notes ? 'Note ✓' : '+ Note'}
                                            </button>

                                            <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl p-1">
                                                <button
                                                    type="button"
                                                    onClick={() => updateCartQty(inCart.localKey, inCart.quantity - 1)}
                                                    className="w-9 h-9 rounded-lg bg-white dark:bg-dark-card text-slate-800 dark:text-dark-text font-black text-base flex items-center justify-center shadow-2xs active:scale-95"
                                                    aria-label="Decrease quantity"
                                                >
                                                    −
                                                </button>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={inCart.quantity}
                                                    onChange={e =>
                                                        updateCartQty(
                                                            inCart.localKey,
                                                            Math.max(1, parseInt(e.target.value, 10) || 1)
                                                        )
                                                    }
                                                    className="w-12 text-center font-black text-base text-slate-900 dark:text-dark-text bg-transparent focus:outline-none appearance-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateCartQty(inCart.localKey, inCart.quantity + 1)}
                                                    className="w-9 h-9 rounded-lg bg-blue-600 text-white font-black text-base flex items-center justify-center shadow-2xs active:scale-95"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>

                                        {isNoteExpanded && (
                                            <div className="space-y-2 pt-0.5">
                                                <input
                                                    type="text"
                                                    placeholder="Worker / machine note..."
                                                    value={inCart.notes || ''}
                                                    onChange={e =>
                                                        updateCartField(inCart.localKey, 'notes', e.target.value)
                                                    }
                                                    className="w-full h-10 sm:h-9 px-3 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-base sm:text-xs font-medium"
                                                />
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {QUICK_NOTE_CHIPS.map(chip => {
                                                        const isSelected = (inCart.notes || '')
                                                            .toLowerCase()
                                                            .split(';')
                                                            .map(s => s.trim())
                                                            .includes(chip.toLowerCase());
                                                        return (
                                                            <button
                                                                key={chip}
                                                                type="button"
                                                                onClick={() =>
                                                                    toggleQuickNote(inCart.localKey, inCart.notes, chip)
                                                                }
                                                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                                                                    isSelected
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-300'
                                                                }`}
                                                            >
                                                                {isSelected ? `✓ ${chip}` : `+ ${chip}`}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {hasMoreCatalog && (
                        <div
                            ref={loadMoreSentinelRef}
                            className={`pt-2 flex justify-center ${embedded ? 'sm:col-span-2' : ''}`}
                        >
                            <button
                                type="button"
                                onClick={() => setVisibleCount(prev => prev + VISIBLE_BATCH_SIZE)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                            >
                                Show More ({displayedCatalog.length - visibleCatalog.length} remaining)
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );

    const renderItemDetailPopup = () => {
        if (!selectedDetailItem) return null;
        const isInCart = Boolean(cartByCatalogId.get(selectedDetailItem._id));
        const spec = formatModelAndSize(selectedDetailItem);
        const whereUsedTags = (selectedDetailItem.in_use || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);

        return (
            <div
                onClick={() => setSelectedDetailItem(null)}
                className="fixed inset-0 z-[105] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
            >
                <div
                    onClick={e => e.stopPropagation()}
                    className="relative w-full max-w-md max-h-[85dvh] overflow-y-auto bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-2xl p-4 sm:p-5 space-y-4 animate-scale-in"
                >
                    {/* Small Top-Right Close X Button */}
                    <button
                        type="button"
                        onClick={() => setSelectedDetailItem(null)}
                        className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
                        aria-label="Close item details"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>

                    {/* Image & Title Header */}
                    <div className="flex flex-col items-center text-center pt-1 space-y-3">
                        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center p-2.5 overflow-hidden shadow-xs">
                            {selectedDetailItem.image_url && !failedImageUrls.has(selectedDetailItem.image_url) ? (
                                <img
                                    src={selectedDetailItem.image_url}
                                    alt={selectedDetailItem.name}
                                    onError={() => markImageFailed(selectedDetailItem.image_url)}
                                    onClick={() =>
                                        setZoomedImage({
                                            url: selectedDetailItem.image_url!,
                                            name: selectedDetailItem.name
                                        })
                                    }
                                    className="w-full h-full object-contain cursor-zoom-in"
                                />
                            ) : (
                                <Icons.Inventory className="w-10 h-10 text-slate-300" />
                            )}
                        </div>

                        <div className="space-y-1.5 px-2">
                            {selectedDetailItem.category && (
                                <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                                    {selectedDetailItem.category}
                                </span>
                            )}
                            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-dark-text leading-snug break-words">
                                {selectedDetailItem.name}
                            </h3>
                        </div>
                    </div>

                    {/* All Item Details (without SKU code or stock count) */}
                    <div className="space-y-2.5 text-sm">
                        {selectedDetailItem.description && (
                            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border space-y-1">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                    Description
                                </div>
                                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                                    {selectedDetailItem.description}
                                </p>
                            </div>
                        )}

                        {spec !== '-' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {selectedDetailItem.model_number && selectedDetailItem.model_number !== '-' && (
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                            Model Number
                                        </div>
                                        <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 break-words">
                                            {selectedDetailItem.model_number}
                                        </div>
                                    </div>
                                )}
                                {selectedDetailItem.size && selectedDetailItem.size !== '-' && (
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                            Size / Spec
                                        </div>
                                        <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 break-words">
                                            {selectedDetailItem.size}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {whereUsedTags.length > 0 && (
                            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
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

                    {/* QTY Picker & Add Option */}
                    <div className="pt-2 border-t border-slate-100 dark:border-dark-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex items-center justify-between sm:justify-start gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                                QTY
                            </span>
                            <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl p-1">
                                <button
                                    type="button"
                                    onClick={() => setDetailQty(q => Math.max(1, q - 1))}
                                    className="w-9 h-9 rounded-lg bg-white dark:bg-dark-card text-slate-800 dark:text-dark-text font-black text-base flex items-center justify-center shadow-2xs active:scale-95"
                                    aria-label="Decrease modal quantity"
                                >
                                    −
                                </button>
                                <input
                                    type="number"
                                    min={1}
                                    value={detailQty}
                                    onChange={e =>
                                        setDetailQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                                    }
                                    className="w-14 text-center font-black text-base text-slate-900 dark:text-dark-text bg-transparent focus:outline-none appearance-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => setDetailQty(q => q + 1)}
                                    className="w-9 h-9 rounded-lg bg-blue-600 text-white font-black text-base flex items-center justify-center shadow-2xs active:scale-95"
                                    aria-label="Increase modal quantity"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleSaveDetailItem}
                            className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all flex-1 sm:flex-initial"
                        >
                            <Icons.Check className="w-4 h-4" />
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
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div className="lg:col-span-7 xl:col-span-8">{renderCatalogFeed()}</div>

                        {/* Desktop Right Live Cart */}
                        <aside className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-0">
                            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 shadow-sm">
                                <QuickOrderCartList
                                    cart={cart}
                                    totalCartQty={totalCartQty}
                                    submitting={submitting}
                                    onUpdateQty={updateCartQty}
                                    onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                    onClearCart={() => setCart([])}
                                    onSubmit={handleSubmitOrder}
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
                                    onUpdateQty={updateCartQty}
                                    onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                    onSubmit={handleSubmitOrder}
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
                                onClick={handleSubmitOrder}
                                className="h-10 px-4 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center gap-1.5"
                            >
                                <Icons.Check className="w-4 h-4" />
                                <span>{submitting ? 'Sending...' : 'Send to Office'}</span>
                            </button>
                        </div>
                    </div>
                )}

                {renderItemDetailPopup()}
                {renderLightbox()}
                {renderOrderSuccessPopup()}
            </div>
        );
    }

    // Standalone Mobile PWA Layout (/quick-order)
    return (
        <div
            {...pullTouchHandlers}
            className="min-h-[100dvh] bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text pb-32 overflow-x-clip touch-pan-y"
        >
            {/* Compact Sticky Mobile Top Bar + Search + Pending (safe-area aware) */}
            <header
                style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
                className="sticky top-0 z-30 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-slate-200 dark:border-dark-border px-3 sm:px-4 pt-3 pb-3 space-y-2.5 shadow-2xs"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 flex items-center gap-2.5">
                        <img
                            src="/quick-order-icon-192.png"
                            alt="Quick Order — Rajesh Engineering"
                            className="w-8 h-8 rounded-lg object-cover shrink-0 shadow-2xs"
                        />
                        <div className="min-w-0">
                            <h1 className="text-[15px] sm:text-base font-black tracking-tight truncate">
                                Floor Quick Order
                            </h1>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted truncate">
                                Rajesh Engineering Works
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {installPrompt && (
                            <button
                                type="button"
                                onClick={handleInstallApp}
                                className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm active:scale-95 transition-transform"
                            >
                                Install
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={isRefreshing}
                            onClick={() => void triggerRefresh()}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-60"
                            title="Refresh catalog & pending orders"
                            aria-label="Refresh catalog & pending orders"
                        >
                            <Icons.RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600 dark:text-blue-400' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = !isDarkMode;
                                applyThemePreference(next);
                                setIsDarkMode(next);
                            }}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform"
                            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                        >
                            {isDarkMode ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={handleTogglePending}
                            className={`px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors ${
                                showSyncedDrawer
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                            }`}
                        >
                            <Icons.Clock className="w-3.5 h-3.5" />
                            <span>Pending: {recentOrders.length}</span>
                        </button>
                    </div>
                </div>

                {renderSearchToolbar()}
                {renderPendingDrawer()}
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

            <main className="max-w-2xl mx-auto px-3 sm:px-4 pt-3.5 sm:pt-4">{renderCatalogFeed()}</main>

            {/* Mobile Floating Draft Review Sheet + Sticky Bottom Submit Bar */}
            {cart.length > 0 && (
                <div className="fixed bottom-0 inset-x-0 z-40">
                    {cartOpen && (
                        <div className="bg-white dark:bg-dark-card border-t border-slate-200 dark:border-dark-border shadow-2xl max-w-2xl mx-auto rounded-t-3xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-black">
                                    Draft Order ({cart.length} · Qty {totalCartQty})
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setCartOpen(false)}
                                    className="text-xs font-bold text-slate-500 px-2 py-1"
                                >
                                    Minimize
                                </button>
                            </div>
                            <QuickOrderCartList
                                compact
                                cart={cart}
                                totalCartQty={totalCartQty}
                                submitting={submitting}
                                onUpdateQty={updateCartQty}
                                onUpdateVendor={(k, v) => updateCartField(k, 'vendor_name', v)}
                                onSubmit={handleSubmitOrder}
                            />
                        </div>
                    )}

                    <div
                        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)' }}
                        className="bg-slate-900 dark:bg-slate-950 text-white border-t border-slate-800 px-4 py-3 shadow-2xl"
                    >
                        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
                            <button
                                type="button"
                                onClick={() => setCartOpen(prev => !prev)}
                                className="text-left min-w-0"
                            >
                                <div className="text-xs font-semibold text-slate-300">
                                    {cartOpen ? 'Tap to hide draft' : 'Tap to review by vendor'}
                                </div>
                                <div className="text-base font-black">
                                    {cart.length} {cart.length === 1 ? 'Item' : 'Items'} · Qty {totalCartQty}
                                </div>
                            </button>

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleSubmitOrder}
                                className="h-12 px-5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-black text-sm flex items-center gap-2 shadow-lg active:scale-95 transition-all shrink-0"
                            >
                                <Icons.Check className="w-4 h-4" />
                                <span>{submitting ? 'Sending...' : 'Send to Office'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {renderItemDetailPopup()}
            {renderLightbox()}
            {renderOrderSuccessPopup()}
        </div>
    );
};
