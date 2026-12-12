import React, { useState, useCallback, useEffect, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';

import {
    applyHydratedImageMap,
    getInventoryItems,
    getInventoryItemImages,
    createItem,
    updateItem,
    deleteItem,
    invalidateQuickOrderSnapshots,
    mergeCompactWithHydratedImages,
    readInventorySnapshot,
    writeInventorySnapshot,
    InventoryItem
} from './inventory.service';
import { useProgressiveImageHydration } from './useProgressiveImageHydration';
import { Vendor, getVendors } from '../vendors/vendor.service';
import { InventoryForm } from './InventoryForm';
import { getFloorOrders } from './floorOrder.service';

const CatalogImportModal = React.lazy(() =>
    import('./CatalogImportModal').then(m => ({ default: m.CatalogImportModal }))
);
const FloorOrdersPanel = React.lazy(() =>
    import('./FloorOrdersPanel').then(m => ({ default: m.FloorOrdersPanel }))
);
const QuickOrderMobile = React.lazy(() =>
    import('./QuickOrderMobile').then(m => ({ default: m.QuickOrderMobile }))
);

const INITIAL_VISIBLE_COUNT = 40;
const VISIBLE_BATCH_SIZE = 40;
const IMAGE_HYDRATION_BATCH_SIZE = 20;

const formatPrice = (amount: number) => Math.round(amount || 0).toLocaleString('en-IN');

export const Inventory: React.FC = () => {
    const { showToast } = useToast();
    const [initialSnapshot] = useState<InventoryItem[] | null>(() => readInventorySnapshot());
    const latestItemsRef = useRef<InventoryItem[] | null>(initialSnapshot);

    // Fetch compact catalog metadata first (omits multi-MB inline images) for fast first paint
    const fetchInventory = useCallback(async () => {
        const compactItems = await getInventoryItems({ compact: true });
        writeInventorySnapshot(compactItems);
        return mergeCompactWithHydratedImages(compactItems, latestItemsRef.current);
    }, []);

    const fetchVendors = useCallback(async () => {
        const data = await getVendors();
        return Array.isArray(data) ? data : [];
    }, []);

    const { data: items, isLoading: loading, refresh: loadInventory, setData: setInventory, error: inventoryError } = useCachedFetch<InventoryItem[]>(
        'inventory',
        fetchInventory
    );

    const effectiveItems = items ?? initialSnapshot;
    const isInitialLoading = loading && !effectiveItems;

    useEffect(() => {
        if (effectiveItems) {
            latestItemsRef.current = effectiveItems;
        }
    }, [effectiveItems]);

    const { data: vendors } = useCachedFetch<Vendor[]>(
        'vendors',
        fetchVendors
    );

    const [searchParams] = useSearchParams();
    const initialTabParam = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState<'catalog' | 'floor_orders' | 'quick_order'>(
        initialTabParam === 'floor_orders' || initialTabParam === 'quick_order' ? initialTabParam : 'catalog'
    );

    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam === 'floor_orders' || tabParam === 'quick_order' || tabParam === 'catalog') {
            setActiveTab(tabParam);
        }
    }, [searchParams]);
    const [pendingFloorCount, setPendingFloorCount] = useState<number>(0);
    const [catalogRevision, setCatalogRevision] = useState<number>(0);

    const refreshPendingCount = useCallback(() => {
        getFloorOrders('PENDING')
            .then(pending => setPendingFloorCount(pending.length))
            .catch(() => {});
    }, []);

    useEffect(() => {
        refreshPendingCount();
        const onVisibleOrFocus = () => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                refreshPendingCount();
            }
        };
        const interval = setInterval(onVisibleOrFocus, 20000);
        window.addEventListener('focus', onVisibleOrFocus);
        document.addEventListener('visibilitychange', onVisibleOrFocus);
        return () => {
            clearInterval(interval);
            window.removeEventListener('focus', onVisibleOrFocus);
            document.removeEventListener('visibilitychange', onVisibleOrFocus);
        };
    }, [refreshPendingCount]);

    const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc'>('name_asc');
    const [filterCategory, setFilterCategory] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<'all' | 'in_use' | 'unused'>('all');
    const [showModal, setShowModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);

    // Edit & View State
    const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
    const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
    const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);

    // Menu & Zoom State
    const [activeMenuId, setActiveMenuId] = useState<string | number | null>(null);
    const [zoomedImage, setZoomedImage] = useState<string | null>(null);

    const itemList = useMemo(() => effectiveItems || [], [effectiveItems]);
    const vendorList = vendors || [];
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
    const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

    // Debounce search input for performance
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Derived Lists for Dropdowns
    const allCategories = useMemo(() => {
        const categories = new Set<string>();
        itemList.forEach(item => {
            if (item.category) categories.add(item.category);
        });
        return Array.from(categories).sort();
    }, [itemList]);

    // Filter Logic
    const filteredItems = useMemo(() => {
        let result = itemList;

        // 1. Search (debounced)
        if (debouncedSearch) {
            const queryNormalized = debouncedSearch.replace(/\s+/g, '').toLowerCase();
            result = result.filter(item => {
                const nameNorm = item.name.replace(/\s+/g, '').toLowerCase();
                const vendorNorm = item.vendor_name ? item.vendor_name.replace(/\s+/g, '').toLowerCase() : '';
                const categoryNorm = item.category ? item.category.replace(/\s+/g, '').toLowerCase() : '';
                const skuNorm = item.sku ? item.sku.replace(/\s+/g, '').toLowerCase() : '';
                const inUseNorm = item.in_use ? item.in_use.replace(/\s+/g, '').toLowerCase() : '';

                return nameNorm.includes(queryNormalized) ||
                    vendorNorm.includes(queryNormalized) ||
                    categoryNorm.includes(queryNormalized) ||
                    skuNorm.includes(queryNormalized) ||
                    inUseNorm.includes(queryNormalized);
            });
        }

        // 2. Category Filter
        if (filterCategory) {
            result = result.filter(item => item.category === filterCategory);
        }

        // 3. Status Filter
        if (filterStatus !== 'all') {
            result = result.filter(item => {
                const isInUse = !!item.in_use;
                return filterStatus === 'in_use' ? isInUse : !isInUse;
            });
        }

        // 4. Sort
        result.sort((a, b) => {
            if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
            if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
            return 0;
        });

        return result;
    }, [itemList, debouncedSearch, filterCategory, filterStatus, sortBy]);

    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [debouncedSearch, filterCategory, filterStatus, sortBy]);

    const displayedItems = useMemo(
        () => filteredItems.slice(0, visibleCount),
        [filteredItems, visibleCount]
    );

    const hasMoreItems = filteredItems.length > displayedItems.length;

    useEffect(() => {
        if (!hasMoreItems) return;
        const sentinel = loadMoreSentinelRef.current;
        if (!sentinel || typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) {
                    setVisibleCount(prev => prev + VISIBLE_BATCH_SIZE);
                }
            },
            { rootMargin: '300px' }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMoreItems, displayedItems.length]);

    const handleBatchHydrated = useCallback(
        (imageMap: Record<string, string>) => {
            if (!latestItemsRef.current) return;
            setInventory(applyHydratedImageMap(latestItemsRef.current, imageMap));
        },
        [setInventory]
    );

    useProgressiveImageHydration({
        enabled: activeTab === 'catalog',
        prioritizedItems: displayedItems,
        allItems: filteredItems,
        onBatchHydrated: handleBatchHydrated,
        batchSize: IMAGE_HYDRATION_BATCH_SIZE
    });

    const resetFilters = () => {
        setSearchQuery('');
        setSortBy('name_asc');
        setFilterCategory('');
        setFilterStatus('all');
    };

    // Stats Calculation
    const totalProducts = itemList.length;

    const handleSaveItem = async (data: Partial<InventoryItem>) => {
        try {
            let updatedList = [...(effectiveItems || [])];
            let result: InventoryItem;

            if (editingItem && editingItem._id) {
                result = await updateItem(editingItem._id, data);
                updatedList = updatedList.map(item =>
                    String(item._id) === String(editingItem._id) ? result : item
                );
            } else {
                result = await createItem(data);
                updatedList = [result, ...updatedList];
            }

            // Update UI immediately, sync ref/caches, and close modal without waiting on full reload
            latestItemsRef.current = updatedList;
            setInventory(updatedList);
            writeInventorySnapshot(updatedList);
            invalidateQuickOrderSnapshots();
            setCatalogRevision(prev => prev + 1);
            setShowModal(false);
            setEditingItem(null);

            loadInventory().catch(() => {});
        } catch (err) {
            console.error("Error saving item:", err);
            throw err;
        }
    };

    const closeItemModal = () => {
        setShowModal(false);
        setEditingItem(null);
    };

    const handleDelete = (item: InventoryItem) => {
        setItemToDelete(item);
    };

    const confirmDelete = async () => {
        if (!itemToDelete) return;

        const itemToRemove = itemToDelete;

        // 1. Optimistic Update: Immediately remove from UI
        const updatedList = (effectiveItems || []).filter(i => String(i._id) !== String(itemToRemove._id));
        latestItemsRef.current = updatedList;
        setInventory(updatedList);
        writeInventorySnapshot(updatedList);
        invalidateQuickOrderSnapshots();
        setCatalogRevision(prev => prev + 1);

        // 2. Close Modal
        setItemToDelete(null);

        // 3. API Call
        try {
            await deleteItem(itemToRemove._id);
            showToast(`Deleted "${itemToRemove.name}"`, 'success');
        } catch (err: any) {
            // Rollback on failure
            showToast(err?.response?.data?.message || err?.message || 'Failed to delete product.', 'error');
            await loadInventory();
        }
    };

    const openEdit = (item: InventoryItem) => {
        setEditingItem(item);
        setShowModal(true);
    };

    const openView = (item: InventoryItem) => {
        setViewingItem(item);
        if (item.has_inline_image && !item.image_url) {
            getInventoryItemImages([item._id])
                .then(imageMap => {
                    const imgUrl = imageMap[String(item._id)];
                    if (imgUrl) {
                        setViewingItem(prev =>
                            prev && String(prev._id) === String(item._id) ? { ...prev, image_url: imgUrl } : prev
                        );
                    }
                })
                .catch(() => {});
        }
    };

    const openAdd = () => {
        setEditingItem(null);
        setShowModal(true);
    };

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = () => setActiveMenuId(null);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const toggleMenu = (e: React.MouseEvent, id: string | number) => {
        e.stopPropagation();
        setActiveMenuId(activeMenuId === id ? null : id);
    };

    if (isInitialLoading) {
        return (
            <div className="h-full flex flex-col gap-6 font-['DM_Sans',sans-serif]">
                <div className="h-14 rounded-2xl bg-slate-100 dark:bg-dark-card animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4 bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border">
                    {Array.from({ length: 8 }).map((_, idx) => (
                        <div key={idx} className="h-40 rounded-2xl bg-slate-100 dark:bg-dark-bg animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col gap-8 relative font-['DM_Sans',sans-serif]">
            {/* Zoom Modal */}
            {zoomedImage && createPortal(
                <div
                    className="fixed inset-0 bg-black/90 z-[9999] flex items-center justify-center p-8 backdrop-blur-md animate-in fade-in duration-200 cursor-zoom-out"
                    onClick={() => setZoomedImage(null)}
                >
                    <div className="relative inline-flex items-center justify-center animate-scale-in">
                        <img
                            src={zoomedImage}
                            alt="Zoomed Product"
                            className="max-w-[60vw] max-h-[60vh] object-contain rounded-2xl shadow-2xl cursor-default"
                            onClick={(e) => e.stopPropagation()}
                        />
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setZoomedImage(null); }}
                            className="absolute -top-5 -right-5 w-10 h-10 bg-slate-800 border border-white/20 rounded-full flex items-center justify-center text-slate-300 hover:text-white shadow-2xl hover:bg-slate-700 hover:scale-110 transition-all z-10"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>,
                document.body
            )}

            <PageHeader
                title="Inventory Management"
                subtitle="Track stock, classifications, vendors, and floor purchase orders."
                actions={
                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            to="/quick-order"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            title="Open standalone Mobile PWA URL (/quick-order)"
                        >
                            <Icons.Phone className="w-4 h-4" />
                            <span>Phone View</span>
                        </Link>
                        <Button variant="secondary" onClick={() => setShowImportModal(true)} icon={<Icons.Upload className="w-4 h-4" />}>
                            Import Catalog
                        </Button>
                        <Button onClick={openAdd} icon={<Icons.Plus className="w-4 h-4" />}>
                            Add Product
                        </Button>
                    </div>
                }
            />

            {/* Main Content Area */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border flex-1 shadow-sm flex flex-col min-h-0">
                {/* Clean Unified Tab Header */}
                <div className="px-5 pt-3 border-b border-slate-100 dark:border-dark-border flex items-center justify-between gap-4 overflow-x-auto scrollbar-hide">
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setActiveTab('catalog')}
                            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
                                activeTab === 'catalog'
                                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                                    : 'border-transparent text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Icons.Inventory className="w-4 h-4" />
                            <span>Catalog Stock</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('quick_order')}
                            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
                                activeTab === 'quick_order'
                                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                                    : 'border-transparent text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Icons.Plus className="w-4 h-4" />
                            <span>Quick Order</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('floor_orders')}
                            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
                                activeTab === 'floor_orders'
                                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                                    : 'border-transparent text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Icons.File className="w-4 h-4" />
                            <span>Floor Orders</span>
                            {pendingFloorCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                    {pendingFloorCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {activeTab === 'quick_order' ? (
                    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400 animate-pulse">Loading Quick Order...</div>}>
                        <QuickOrderMobile
                            embedded
                            catalogRevision={catalogRevision}
                            onSubmitted={refreshPendingCount}
                        />
                    </Suspense>
                ) : activeTab === 'floor_orders' ? (
                    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400 animate-pulse">Loading Floor Orders...</div>}>
                        <FloorOrdersPanel
                            inventoryItems={itemList}
                            vendors={vendorList}
                            onPendingCountChange={setPendingFloorCount}
                        />
                    </Suspense>
                ) : (
                    <>
                <div className="p-5 border-b border-slate-100 dark:border-dark-border flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">

                    {/* Left: Title, Search, Filters */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-slate-900 dark:text-dark-text text-base flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Inventory className="text-blue-600 w-5 h-5" />
                            Product List
                        </h3>

                        {/* Search Bar */}
                        <div className="relative w-full sm:w-96 lg:w-[500px]">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-slate-400 w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search by name, vendor, category, SKU..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all placeholder-slate-400"
                            />
                        </div>

                        {/* Filters Group */}
                        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0 scrollbar-hide">
                            {/* Sort */}
                            <div className="relative shrink-0">
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value as 'name_asc' | 'name_desc')}
                                    className="appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-2xs"
                                >
                                    <option value="name_asc">Name (A-Z)</option>
                                    <option value="name_desc">Name (Z-A)</option>
                                </select>
                                <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 dark:text-dark-muted pointer-events-none" />
                            </div>

                            {/* Status Filter */}
                            <div className="relative shrink-0">
                                <select
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value as 'all' | 'in_use' | 'unused')}
                                    className="appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-2xs"
                                >
                                    <option value="all">All Status</option>
                                    <option value="in_use">In Use</option>
                                    <option value="unused">Not In Use</option>
                                </select>
                                <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 dark:text-dark-muted pointer-events-none" />
                            </div>

                            {/* Category Filter */}
                            <div className="relative shrink-0">
                                <select
                                    value={filterCategory}
                                    onChange={(e) => setFilterCategory(e.target.value)}
                                    className="appearance-none bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50 rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-blue-700 dark:text-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 max-w-[150px] cursor-pointer hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors shadow-2xs"
                                >
                                    <option value="">All Categories</option>
                                    {allCategories.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                                <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-blue-600 dark:text-blue-400 pointer-events-none" />
                            </div>

                            {/* Reset */}
                            {(searchQuery || filterCategory || filterStatus !== 'all') && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full transition-colors shrink-0"
                                    title="Reset Filters"
                                >
                                    <Icons.Refresh width={14} height={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Right: Controls */}
                    <div className="flex items-center gap-4 shrink-0 border-l border-slate-200 dark:border-dark-border pl-4">
                        <span className="text-sm font-bold text-slate-500 dark:text-dark-muted uppercase flex items-center gap-2">
                            Total: <span className="text-slate-900 dark:text-dark-text text-xl font-black">{String(totalProducts).padStart(2, '0')}</span>
                        </span>

                        <div className="flex bg-slate-100 dark:bg-dark-hover p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-lg transition-all font-bold ${viewMode === 'list' ? 'bg-white dark:bg-dark-card shadow-sm text-blue-600' : 'text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'}`}
                            >
                                <Icons.List className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-lg transition-all font-bold ${viewMode === 'grid' ? 'bg-white dark:bg-dark-card shadow-sm text-blue-600' : 'text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'}`}
                            >
                                <Icons.Grid className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-white dark:bg-dark-card rounded-b-2xl">
                    {inventoryError && !items ? (
                        <EmptyState
                            icon={<Icons.Alert className="w-7 h-7 text-red-400" />}
                            title="Failed to Load Inventory"
                            message={inventoryError.message || 'Unable to fetch inventory data. Please check your connection and try again.'}
                            action={
                                <Button onClick={() => loadInventory()} icon={<Icons.Refresh className="w-4 h-4" />}>
                                    Retry
                                </Button>
                            }
                        />
                    ) : filteredItems.length === 0 ? (
                        <EmptyState
                            icon={<Icons.Inventory className="w-7 h-7 text-slate-300" />}
                            title={searchQuery ? 'No matching products found' : 'No products added yet'}
                            action={!searchQuery ? (
                                <Button variant="ghost" onClick={openAdd}>
                                    Create your first product
                                </Button>
                            ) : undefined}
                        />
                    ) : viewMode === 'list' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-dark-bg text-slate-500 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-dark-border sticky top-0 z-10">
                                    <th className="py-3 pl-6 w-auto">Product</th>
                                    <th className="py-3 text-left min-w-[240px] pr-[40px]">Description</th>
                                    <th className="py-3 text-left min-w-[180px] pr-[40px]">Vendor</th>
                                    <th className="py-3 text-left min-w-[140px] pr-[40px]">Category</th>
                                    <th className="py-3 text-left min-w-[120px] pr-[40px]">Price</th>
                                    <th className="py-3 text-left min-w-[100px] pr-[40px]">IN USE</th>
                                    <th className="py-3 text-right pr-6">ACTION</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {displayedItems.map((item) => {
                                    const unitPrice = item.unit_price || 0;
                                    const gstRate = item.gst_rate !== undefined ? item.gst_rate : 18;
                                    const marginRate = item.margin_rate !== undefined ? item.margin_rate : 20;
                                    const gstAmount = unitPrice * (gstRate / 100);
                                    const marginAmount = unitPrice * (marginRate / 100);
                                    const totalPrice = unitPrice + gstAmount + marginAmount;

                                    return (
                                        <tr key={item._id} className="group hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors duration-200">
                                            <td className="py-4 pl-6 align-middle">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm flex items-center justify-center overflow-hidden shrink-0 p-1">
                                                        {item.image_url ? (
                                                            <img src={item.image_url} alt={item.name} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                                                        ) : (
                                                            <Icons.Inventory className={`w-5 h-5 text-slate-300 ${item.has_inline_image ? 'animate-pulse' : ''}`} />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-[14px] text-slate-900 dark:text-dark-text group-hover:text-blue-600 transition-colors">{item.name}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-4 text-[13px] font-medium text-slate-500 dark:text-dark-muted min-w-[240px] pr-[40px] align-middle">
                                                <p className="line-clamp-2 leading-relaxed" title={item.description || ''}>
                                                    {item.description || <span className="text-slate-400 italic">No description</span>}
                                                </p>
                                            </td>
                                            <td className="py-4 text-[14px] font-bold text-slate-700 dark:text-slate-300 min-w-[180px] pr-[40px] align-middle">
                                                {item.vendor_name || <span className="text-slate-400 italic font-medium">No Vendor</span>}
                                            </td>
                                            <td className="py-4 text-[13px] text-slate-600 dark:text-slate-300 min-w-[140px] pr-[40px] align-middle font-bold">
                                                <span className="bg-slate-100 dark:bg-dark-hover px-2.5 py-1 rounded-md border border-slate-200 dark:border-dark-border">
                                                    {item.category}
                                                </span>
                                            </td>
                                            <td className="py-4 text-[13px] min-w-[120px] pr-[40px] align-middle">
                                                <div className="flex flex-col">
                                                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">₹{formatPrice(totalPrice)}</span>
                                                    <span className="text-[10px] text-slate-400 font-bold">Cost: ₹{formatPrice(unitPrice)}</span>
                                                </div>
                                            </td>
                                            <td className="py-4 min-w-[120px] pr-[40px] align-middle">
                                                {item.in_use ? (
                                                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                                                        {item.in_use.split(',').map(tag => tag.trim()).filter(Boolean).map(tag => (
                                                            <span key={tag} className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/40 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/80 shadow-2xs">
                                                                <Icons.Zap className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                                                                {tag}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 font-bold">-</span>
                                                )}
                                            </td>
                                            <td className="py-4 text-right pr-6 whitespace-nowrap align-middle">
                                                <div className="flex justify-end gap-1.5">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => openView(item)}
                                                        icon={<Icons.Eye className="w-3.5 h-3.5 text-slate-400" />}
                                                    >
                                                        View
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => openEdit(item)}
                                                        icon={<Icons.Edit className="w-3.5 h-3.5 text-slate-400" />}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 dark:text-dark-muted transition-all duration-200"
                                                        title="Delete Item"
                                                    >
                                                        <Icons.Trash className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
                            {displayedItems.map(item => {
                                const unitPrice = item.unit_price || 0;
                                const gstRate = item.gst_rate !== undefined ? item.gst_rate : 18;
                                const marginRate = item.margin_rate !== undefined ? item.margin_rate : 20;
                                const gstAmount = unitPrice * (gstRate / 100);
                                const marginAmount = unitPrice * (marginRate / 100);
                                const totalPrice = unitPrice + gstAmount + marginAmount;

                                return (
                                    <div key={item._id} className="group bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border hover:border-blue-400 hover:shadow-md transition-all duration-300 flex flex-row min-h-[160px] h-auto relative overflow-visible shadow-sm">
                                        {/* Left: Image Area (Click to Zoom) */}
                                        <div
                                            className="w-32 h-full min-h-[160px] bg-slate-50 dark:bg-dark-bg flex flex-col items-center justify-center p-2 relative flex-shrink-0 border-r border-slate-100 dark:border-dark-border cursor-zoom-in group/image rounded-l-2xl"
                                            onClick={() => item.image_url && setZoomedImage(item.image_url)}
                                        >
                                            {item.image_url ? (
                                                <img src={item.image_url} alt={item.name} loading="lazy" decoding="async" className="w-full h-full max-h-[140px] object-contain mix-blend-normal transition-transform duration-300 group-hover/image:scale-110" />
                                            ) : (
                                                <Icons.Inventory className={`w-8 h-8 text-slate-300 ${item.has_inline_image ? 'animate-pulse' : ''}`} />
                                            )}
                                            {!item.image_url && !item.has_inline_image && <span className="absolute bottom-2 text-[10px] font-bold text-slate-400">No Image</span>}
                                        </div>

                                        {/* Right: Info Area */}
                                        <div className="flex-1 p-4 flex flex-col min-w-0 relative justify-between">
                                            <div>
                                                <div className="flex justify-between items-start mb-1 gap-2">
                                                    <h4 className="font-bold text-slate-900 dark:text-dark-text text-[14px] leading-tight line-clamp-2 group-hover:text-blue-600 transition-colors duration-200" title={item.name}>{item.name}</h4>
                                                    
                                                    {/* 3-Dot Menu Button */}
                                                    <button
                                                        onClick={(e) => toggleMenu(e, item._id)}
                                                        className="p-1 -mt-1 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-full transition-colors flex-shrink-0"
                                                    >
                                                        <Icons.MoreVertical className="w-4 h-4" />
                                                    </button>

                                                    {/* Dropdown Menu */}
                                                    {activeMenuId === item._id && (
                                                        <div className="absolute right-4 top-8 w-36 bg-white dark:bg-dark-card rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.2)] border border-slate-100 dark:border-dark-border z-50 overflow-hidden animate-scale-in" onClick={(e) => e.stopPropagation()}>
                                                            <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); openView(item); }} className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-blue-600 flex items-center gap-2 transition-colors">
                                                                <Icons.Eye className="w-3.5 h-3.5 text-slate-400" /> View Details
                                                            </button>
                                                            <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); openEdit(item); }} className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-blue-600 flex items-center gap-2 transition-colors">
                                                                <Icons.Edit className="w-3.5 h-3.5 text-slate-400" /> Edit
                                                            </button>
                                                            <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); handleDelete(item); }} className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 flex items-center gap-2 transition-colors">
                                                                <Icons.Trash className="w-3.5 h-3.5 text-slate-400" /> Delete
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <p className="text-[12px] font-medium text-slate-500 dark:text-dark-muted line-clamp-2 leading-relaxed mb-2" title={item.description}>
                                                    {item.description || 'No description available.'}
                                                </p>

                                                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                                                    <span className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border px-2 py-0.5 rounded-md">
                                                        {item.category}
                                                    </span>
                                                    {item.in_use && item.in_use.split(',').map(tag => tag.trim()).filter(Boolean).map(tag => (
                                                        <span key={tag} className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/40 px-2 py-0.5 rounded-md border border-blue-200/80 dark:border-blue-800/80 shadow-2xs">
                                                            <Icons.Zap className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                            {tag}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Bottom Card Footer: locks Total Price & Vendor tightly together */}
                                            <div className="mt-auto pt-2 space-y-1.5">
                                                {/* Total Price Bar */}
                                                <div className="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 rounded-xl flex items-center justify-between shadow-2xs">
                                                    <span className="text-[9px] uppercase font-black tracking-wider text-emerald-700 dark:text-emerald-300">Total Price</span>
                                                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-xs">₹{formatPrice(totalPrice)}</span>
                                                </div>

                                                {/* Vendor Row */}
                                                <div className="pt-1.5 border-t border-slate-100 dark:border-dark-border/60 flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <Icons.Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                        <p className="text-[12px] text-slate-600 dark:text-slate-300 font-bold truncate">{item.vendor_name || 'No Vendor Assigned'}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    {hasMoreItems && (
                        <div ref={loadMoreSentinelRef} className="py-4 px-4 flex justify-center border-t border-slate-100 dark:border-dark-border/50">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setVisibleCount(prev => prev + VISIBLE_BATCH_SIZE)}
                            >
                                Show More ({filteredItems.length - displayedItems.length} remaining)
                            </Button>
                        </div>
                    )}
                </div>
                    </>
                )}
            </div>

            {/* Modals */}
            <Modal
                isOpen={showModal}
                onClose={closeItemModal}
                title={editingItem ? 'Edit Product' : 'New Product'}
                size="lg"
            >
                <Modal.Body className="p-0">
                    <InventoryForm
                        initialData={editingItem || undefined}
                        vendors={vendorList}
                        items={itemList}
                        onSubmit={handleSaveItem}
                        onCancel={closeItemModal}
                    />
                </Modal.Body>
            </Modal>

            {/* Product Details Modal */}
            <Modal
                isOpen={!!viewingItem}
                onClose={() => setViewingItem(null)}
                title="Product Details"
                size="lg"
            >
                <Modal.Body className="p-6 space-y-6">
                    {viewingItem && (
                        <div className="space-y-6">
                            <div className="flex flex-col sm:flex-row items-start gap-4 p-4 bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-200/80 dark:border-dark-border">
                                <div className="w-20 h-20 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center p-1.5 shrink-0 shadow-sm">
                                    {viewingItem.image_url ? (
                                        <img src={viewingItem.image_url} alt={viewingItem.name} className="w-full h-full object-contain" />
                                    ) : (
                                        <Icons.Inventory className="w-8 h-8 text-slate-300" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <span className="px-2.5 py-0.5 bg-slate-200/80 dark:bg-dark-hover text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-md uppercase tracking-wider">
                                            {viewingItem.category || 'General'}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-dark-text leading-tight">{viewingItem.name}</h3>
                                    <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 font-medium">{viewingItem.description || 'No description provided.'}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="p-3.5 bg-slate-50/80 dark:bg-dark-bg/50 rounded-xl border border-slate-200/60 dark:border-dark-border/60">
                                    <span className="block text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider mb-1">Cost Price</span>
                                    <span className="text-sm font-extrabold text-slate-700 dark:text-slate-300">₹{formatPrice(viewingItem.unit_price || 0)}</span>
                                </div>
                                <div className="p-3.5 bg-slate-50/80 dark:bg-dark-bg/50 rounded-xl border border-slate-200/60 dark:border-dark-border/60">
                                    <span className="block text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider mb-1">GST Rate</span>
                                    <span className="text-sm font-extrabold text-slate-700 dark:text-slate-300">{viewingItem.gst_rate !== undefined ? viewingItem.gst_rate : 18}%</span>
                                </div>
                                <div className="p-3.5 bg-slate-50/80 dark:bg-dark-bg/50 rounded-xl border border-slate-200/60 dark:border-dark-border/60">
                                    <span className="block text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider mb-1">Margin Rate</span>
                                    <span className="text-sm font-extrabold text-slate-700 dark:text-slate-300">{viewingItem.margin_rate !== undefined ? viewingItem.margin_rate : 20}%</span>
                                </div>
                                <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60">
                                    <span className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider mb-1">Total Price</span>
                                    <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                                        ₹{formatPrice((viewingItem.unit_price || 0) * (1 + ((viewingItem.gst_rate !== undefined ? viewingItem.gst_rate : 18) + (viewingItem.margin_rate !== undefined ? viewingItem.margin_rate : 20)) / 100))}
                                    </span>
                                </div>
                            </div>

                            {(() => {
                                const hasSpecs =
                                    (viewingItem.hsn_code && viewingItem.hsn_code !== '-') ||
                                    (viewingItem.model_number && viewingItem.model_number !== '-');
                                return (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className={`p-4 bg-slate-50/50 dark:bg-dark-bg/30 rounded-xl border border-slate-200/60 dark:border-dark-border/60 space-y-2 ${hasSpecs ? '' : 'sm:col-span-2'}`}>
                                            <div className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Vendor Assignment</div>
                                            <div className="flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-200">
                                                <Icons.Users className="w-4 h-4 text-slate-400 shrink-0" />
                                                <span>{viewingItem.vendor_name || 'No Vendor Assigned'}</span>
                                            </div>
                                        </div>
                                        {hasSpecs && (
                                            <div className="p-4 bg-slate-50/50 dark:bg-dark-bg/30 rounded-xl border border-slate-200/60 dark:border-dark-border/60 space-y-2">
                                                <div className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Specifications</div>
                                                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                                                    {viewingItem.hsn_code && viewingItem.hsn_code !== '-' && <div><span className="text-slate-400">HSN Code:</span> {viewingItem.hsn_code}</div>}
                                                    {viewingItem.model_number && viewingItem.model_number !== '-' && <div><span className="text-slate-400">Model No:</span> {viewingItem.model_number}</div>}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {viewingItem.in_use && (
                                <div className="p-4 bg-slate-50/50 dark:bg-dark-bg/30 rounded-xl border border-slate-200/60 dark:border-dark-border/60 space-y-2">
                                    <div className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Where Used / Classifications</div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {viewingItem.in_use.split(',').map(tag => tag.trim()).filter(Boolean).map(tag => (
                                            <span key={tag} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/40 px-2.5 py-1 rounded-lg border border-blue-200/80 dark:border-blue-800/80 shadow-2xs">
                                                <Icons.Zap className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-100 dark:border-dark-border flex items-center justify-end gap-3">
                                <Button
                                    variant="outline"
                                    onClick={() => setViewingItem(null)}
                                >
                                    Close
                                </Button>
                                <Button
                                    onClick={() => {
                                        const itemToEdit = viewingItem;
                                        setViewingItem(null);
                                        openEdit(itemToEdit);
                                    }}
                                    icon={<Icons.Edit className="w-4 h-4" />}
                                >
                                    Edit Product
                                </Button>
                            </div>
                        </div>
                    )}
                </Modal.Body>
            </Modal>

            <ConfirmDialog
                isOpen={!!itemToDelete}
                title="Delete Product?"
                message={`Are you sure you want to delete "${itemToDelete?.name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => setItemToDelete(null)}
            />

            {showImportModal && (
                <Suspense fallback={null}>
                    <CatalogImportModal
                        isOpen={showImportModal}
                        onClose={() => setShowImportModal(false)}
                        onSuccess={() => {
                            invalidateQuickOrderSnapshots();
                            setCatalogRevision(prev => prev + 1);
                            return loadInventory();
                        }}
                    />
                </Suspense>
            )}
        </div>
    );
};
