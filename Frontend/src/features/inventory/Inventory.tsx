import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { useCachedFetch } from '../../contexts/DataCacheContext';

import { getInventoryItems, createItem, updateItem, deleteItem, InventoryItem } from './inventory.service';
import { Vendor, getVendors } from '../vendors/vendor.service';
import { InventoryForm } from './InventoryForm';

export const Inventory: React.FC = () => {
    // Stale-while-revalidate: cached data shows instantly
    const fetchInventory = useCallback(async () => {
        const data = await getInventoryItems();
        return Array.isArray(data) ? data : [];
    }, []);

    const fetchVendors = useCallback(async () => {
        const data = await getVendors();
        return Array.isArray(data) ? data : [];
    }, []);

    const { data: items, isLoading: loading, refresh: loadInventory, setData: setInventory, error: inventoryError } = useCachedFetch<InventoryItem[]>(
        'inventory',
        fetchInventory
    );

    const { data: vendors } = useCachedFetch<Vendor[]>(
        'vendors',
        fetchVendors
    );

    const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc'>('name_asc');
    const [filterCategory, setFilterCategory] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<'all' | 'in_use' | 'unused'>('all');
    const [showModal, setShowModal] = useState(false);

    // Edit State
    const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
    const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);

    // Menu & Zoom State
    const [activeMenuId, setActiveMenuId] = useState<string | number | null>(null);
    const [zoomedImage, setZoomedImage] = useState<string | null>(null);

    // Use fallback for null data
    // Use fallback for null data
    const itemList = useMemo(() => items || [], [items]);
    const vendorList = vendors || [];

    // Debounce search input for performance
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Filter items based on search query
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

    const resetFilters = () => {
        setSearchQuery('');
        setSortBy('name_asc');
        setFilterCategory('');
        setFilterStatus('all');
    };

    // Stats Calculation
    const totalProducts = itemList.length;
    // const totalCategories = new Set(items.map(i => i.category)).size;
    // const inUseItems = items.filter(i => i.in_use).length;

    const handleSaveItem = async (data: Partial<InventoryItem>) => {
        try {
            let updatedList = [...(items || [])];
            let result: InventoryItem;

            if (editingItem && editingItem._id) {
                // Optimistic Update can be tricky for edits without full data, 
                // so we await the API then update local state instantly without refetching
                result = await updateItem(editingItem._id, data);
                updatedList = updatedList.map(item => item._id === editingItem._id ? result : item);
            } else {
                result = await createItem(data);
                updatedList = [result, ...updatedList];
            }

            // Update UI immediately
            setInventory(updatedList);
            setShowModal(false);
            setEditingItem(null);

            // Background refresh optional, but good for consistency
            loadInventory();

        } catch (err) {
            console.error("Error saving item:", err);
            throw err; // Re-throw so the Form knows it failed
        }
    };

    const handleDelete = (item: InventoryItem) => {
        setItemToDelete(item);
    };

    const confirmDelete = async () => {
        if (!itemToDelete) return;

        const itemToRemove = itemToDelete;

        // 1. Optimistic Update: Immediately remove from UI
        const updatedList = (items || []).filter(i => i._id !== itemToRemove._id);
        setInventory(updatedList);

        // 2. Close Modal
        setItemToDelete(null);

        // 3. API Call
        try {
            await deleteItem(itemToRemove._id);
        } catch {
            // Rollback on failure
            await loadInventory();
        }
    };

    const openEdit = (item: InventoryItem) => {
        setEditingItem(item);
        setShowModal(true);
    };

    const openAdd = () => {
        setEditingItem(null);
        setShowModal(true);
    };

    // const [activeMenuId, setActiveMenuId] = useState<string | number | null>(null); // Moved to top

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

    // handleFileChange Removed: Managed by Form

    if (loading) {
        return <div className="p-10 text-center text-gray-400 animate-pulse">Loading inventory...</div>;
    }

    // Helper removed

    return (
        <div className="h-full flex flex-col gap-8 relative">
            {/* Zoom Modal */}
            {zoomedImage && createPortal(
                <div
                    className="fixed inset-0 bg-black/90 z-[9999] flex items-center justify-center p-8 backdrop-blur-md animate-in fade-in duration-200 cursor-zoom-out"
                    onClick={() => setZoomedImage(null)}
                >
                    <div className="relative inline-flex items-center justify-center animate-in zoom-in-95 duration-300">
                        <img
                            src={zoomedImage}
                            alt="Zoomed Product"
                            className="max-w-[60vw] max-h-[60vh] object-contain rounded-2xl shadow-2xl cursor-default"
                            onClick={(e) => e.stopPropagation()}
                        />
                        <button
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
                subtitle="Track stock, classifications, and vendors."
                actions={
                    <button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> Add Product
                    </button>
                }
            />

            {/* Main Content Area */}
            <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card flex-1 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col min-h-0 font-['DM_Sans',sans-serif]">
                <div className="p-6 border-b border-slate-100 dark:border-dark-card flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">

                    {/* Left: Title, Search, Filters */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-slate-900 dark:text-dark-text text-lg flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Inventory className="text-blue-600" />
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
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                            />
                        </div>

                        {/* Filters Group */}
                        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0 scrollbar-hide">
                            {/* Sort */}
                            <div className="relative shrink-0">
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value as 'name_asc' | 'name_desc')}
                                    className="appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 cursor-pointer hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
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
                                    className="appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 cursor-pointer hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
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
                                    className="appearance-none bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 max-w-[150px] cursor-pointer hover:bg-blue-100 transition-colors shadow-sm"
                                >
                                    <option value="">All Categories</option>
                                    {allCategories.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                                <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-blue-600 pointer-events-none" />
                            </div>

                            {/* Reset */}
                            {(searchQuery || filterCategory || filterStatus !== 'all') && (
                                <button
                                    onClick={resetFilters}
                                    className="w-9 h-9 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-full transition-colors shrink-0"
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
                                onClick={() => setViewMode('list')}
                                className={`p-2 rounded-lg transition-all font-bold ${viewMode === 'list' ? 'bg-white dark:bg-dark-card shadow-sm text-blue-600' : 'text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                            >
                                <Icons.List />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-2 rounded-lg transition-all font-bold ${viewMode === 'grid' ? 'bg-white dark:bg-dark-card shadow-sm text-blue-600' : 'text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                            >
                                <Icons.Grid />
                            </button>
                        </div>
                    </div>
                </div>




                <div className="flex-1 overflow-y-auto p-4 bg-white dark:bg-dark-card rounded-b-3xl">
                    {inventoryError && !items ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-100 shadow-sm">
                                <Icons.Alert className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">Failed to Load Inventory</h3>
                            <p className="text-sm text-slate-500 dark:text-dark-muted font-medium mb-6 max-w-md">
                                {inventoryError.message || 'Unable to fetch inventory data. Please check your connection and try again.'}
                            </p>
                            <button
                                onClick={() => loadInventory()}
                                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm"
                            >
                                <Icons.Refresh className="w-4 h-4" />
                                Retry
                            </button>
                        </div>
                    ) : filteredItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-slate-300 mb-4 scale-150"><Icons.Inventory /></div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text">
                                {searchQuery ? 'No matching products found' : 'No products added yet'}
                            </h3>
                            {!searchQuery && (
                                <button onClick={openAdd} className="mt-4 text-blue-600 font-bold hover:underline">Create your first product</button>
                            )}
                        </div>
                    ) : viewMode === 'list' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider border-b border-slate-100 dark:border-dark-card">
                                    <th className="py-3 pl-4 w-auto rounded-tl-xl">Product</th>
                                    <th className="py-3 text-left min-w-[240px] pr-[40px]">Description</th>
                                    <th className="py-3 text-left min-w-[180px] pr-[40px]">Vendor</th>
                                    <th className="py-3 text-left min-w-[140px] pr-[40px]">Category</th>
                                    <th className="py-3 text-left min-w-[100px] pr-[40px]">IN USE</th>
                                    <th className="py-3 text-right pr-4 rounded-tr-xl">ACTION</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredItems.map((item) => (
                                    <tr key={item._id} className="group hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors">
                                        <td className="py-4 pl-4 align-middle">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm flex items-center justify-center overflow-hidden shrink-0 p-1">
                                                    {item.image_url ? (
                                                        <img src={item.image_url} alt={item.name} className="w-full h-full object-contain" />
                                                    ) : (
                                                        <Icons.Inventory className="w-5 h-5 text-slate-300" />
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-[15px] text-slate-900 dark:text-dark-text group-hover:text-blue-600 transition-colors">{item.name}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 text-[13px] font-medium text-slate-500 dark:text-dark-muted min-w-[240px] pr-[40px] align-middle">
                                            <p className="line-clamp-2 leading-relaxed" title={item.description || ''}>
                                                {item.description || <span className="text-slate-400 italic">No description</span>}
                                            </p>
                                        </td>
                                        <td className="py-4 text-[14px] font-bold text-slate-700 min-w-[180px] pr-[40px] align-middle">
                                            {item.vendor_name || <span className="text-slate-400 italic font-medium">No Vendor</span>}
                                        </td>
                                        <td className="py-4 text-[13px] text-slate-600 dark:text-slate-300 min-w-[140px] pr-[40px] align-middle font-bold">
                                            <span className="bg-slate-100 dark:bg-dark-hover px-2.5 py-1 rounded-md border border-slate-200 dark:border-dark-border">
                                                {item.category}
                                            </span>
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
                                        <td className="py-4 text-right pr-4 whitespace-nowrap align-middle">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => openEdit(item)}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-blue-600 hover:bg-blue-50 hover:border-blue-200 rounded-lg text-xs font-bold transition-all shadow-sm"
                                                >
                                                    <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(item)}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-red-600 hover:bg-red-50 hover:border-red-200 rounded-lg text-xs font-bold transition-all shadow-sm"
                                                >
                                                    <Icons.Trash className="w-3.5 h-3.5" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-2">
                            {filteredItems.map(item => (
                                <div key={item._id} className="group bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border hover:border-blue-400 hover:shadow-lg transition-all duration-300 flex flex-row min-h-[172px] h-auto relative overflow-visible shadow-sm">

                                    {/* Left: Image Area (Click to Zoom) */}
                                    <div
                                        className="w-36 h-full min-h-[172px] bg-slate-50 dark:bg-dark-bg flex flex-col items-center justify-center p-2 relative flex-shrink-0 border-r border-slate-100 dark:border-dark-card cursor-zoom-in group/image rounded-l-3xl"
                                        onClick={() => item.image_url && setZoomedImage(item.image_url)}
                                    >
                                        {item.image_url ? (
                                            <img src={item.image_url} alt={item.name} className="w-full h-full max-h-[150px] object-contain mix-blend-normal transition-transform duration-300 group-hover/image:scale-110" />
                                        ) : (
                                            <Icons.Inventory className="w-10 h-10 text-slate-300" />
                                        )}

                                        {!item.image_url && <span className="absolute bottom-2 text-[10px] font-bold text-slate-400">No Image</span>}
                                    </div>

                                    {/* Right: Info Area */}
                                    <div className="flex-1 p-4 flex flex-col min-w-0 relative justify-between">

                                        {/* Top Section: Name, Menu, Description, Category & Models */}
                                        <div>
                                            {/* 1. Name & Menu Row */}
                                            <div className="flex justify-between items-start mb-1 gap-2">
                                                <h4 className="font-bold text-slate-900 dark:text-dark-text text-[15px] leading-tight line-clamp-2 group-hover:text-blue-600 transition-colors" title={item.name}>{item.name}</h4>

                                                {/* 3-Dot Menu Button */}
                                                <button
                                                    onClick={(e) => toggleMenu(e, item._id)}
                                                    className="p-1 -mt-1 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-full transition-colors flex-shrink-0"
                                                >
                                                    <Icons.MoreVertical className="w-5 h-5" />
                                                </button>

                                                {/* Dropdown Menu */}
                                                {activeMenuId === item._id && (
                                                    <div className="absolute right-4 top-8 w-32 bg-white dark:bg-dark-card rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
                                                        <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); openEdit(item); }} className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-blue-600 flex items-center gap-2">
                                                            <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                        </button>
                                                        <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); handleDelete(item); }} className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 flex items-center gap-2">
                                                            <Icons.Trash className="w-3.5 h-3.5" /> Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* 2. Description */}
                                            <p className="text-[12px] font-medium text-slate-500 dark:text-dark-muted line-clamp-2 leading-relaxed mb-2" title={item.description}>
                                                {item.description || 'No description available.'}
                                            </p>

                                            {/* 3. Category & Model Pills */}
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

                                        {/* 5. Vendor */}
                                        <div className="pt-2.5 border-t border-slate-100 dark:border-dark-card flex items-center gap-2 mt-auto">
                                            <Icons.Users className="w-3.5 h-3.5 text-slate-400" />
                                            <p className="text-[12px] text-slate-600 dark:text-slate-300 font-bold truncate">{item.vendor_name || 'No Vendor Assigned'}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Modal */}
            {
                showModal && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
                        <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-6 border-b border-slate-100 dark:border-dark-card flex justify-between items-center bg-slate-50 dark:bg-dark-bg">
                                <h3 className="text-xl font-black text-slate-900 dark:text-dark-text tracking-tight">{editingItem ? 'Edit Product' : 'New Product'}</h3>
                                <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-500 dark:text-dark-muted hover:text-slate-900 transition-colors shadow-sm">&times;</button>
                            </div>
                            <InventoryForm
                                initialData={editingItem || undefined}
                                vendors={vendorList}
                                items={itemList}
                                onSubmit={handleSaveItem}
                                onCancel={() => setShowModal(false)}
                            />
                        </div>
                    </div>
                )
            }

            {/* Delete Confirmation Modal */}
            {
                itemToDelete && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
                        <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-sm shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-8 text-center">
                                <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                                    <Icons.Alert className="w-8 h-8" />
                                </div>
                                <h3 className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight mb-2">Delete Product?</h3>
                                <p className="text-sm font-medium text-slate-500 dark:text-dark-muted mb-8 leading-relaxed">
                                    Are you sure you want to delete <strong className="text-slate-900 dark:text-dark-text">"{itemToDelete.name}"</strong>?
                                    <br />This action cannot be undone.
                                </p>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setItemToDelete(null)}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={confirmDelete}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-sm flex items-center justify-center gap-2"
                                    >
                                        <Icons.Trash className="w-4 h-4" /> Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
        </div>
    );
};
