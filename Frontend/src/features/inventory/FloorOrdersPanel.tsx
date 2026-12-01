import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { InventoryItem } from './inventory.service';
import { Vendor } from '../vendors/vendor.service';
import {
    FloorOrder,
    FloorOrderStatus,
    bulkDeleteFloorOrders,
    deleteFloorOrder,
    extractApiErrorMessage,
    formatModelAndSize,
    getFloorOrders,
    groupFloorOrdersByVendor,
    markVendorOrdersOrdered,
    normalizeSearchText,
    normalizeVendorName,
    submitFloorOrderBatch,
    updateFloorOrder
} from './floorOrder.service';
import { exportVendorPurchaseOrderPdf, shareOrDownloadVendorPdf } from './purchaseOrderPdf';

interface FloorOrdersPanelProps {
    inventoryItems: InventoryItem[];
    vendors: Vendor[];
    onPendingCountChange?: (count: number) => void;
}

export const FloorOrdersPanel: React.FC<FloorOrdersPanelProps> = ({
    inventoryItems,
    vendors,
    onPendingCountChange
}) => {
    const { showToast } = useToast();

    const [orders, setOrders] = useState<FloorOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [statusFilter, setStatusFilter] = useState<'ALL' | FloorOrderStatus>('PENDING');
    const [vendorFilter, setVendorFilter] = useState<string>('');
    const [searchTerm, setSearchTerm] = useState('');

    // Quick manual/catalog add state on Web App
    const [showAddRow, setShowAddRow] = useState(false);
    const [selectedCatalogId, setSelectedCatalogId] = useState('');
    const [newItemName, setNewItemName] = useState('');
    const [newSpec, setNewSpec] = useState('');
    const [newVendor, setNewVendor] = useState('');
    const [newQty, setNewQty] = useState('1');
    const [newNotes, setNewNotes] = useState('');
    const [addingItem, setAddingItem] = useState(false);

    // Inline row edit drafts for text fields (committed on blur/Enter)
    const [draftEdits, setDraftEdits] = useState<Record<string, { vendor_name?: string; notes?: string; item_name?: string }>>({});
    const [orderToDelete, setOrderToDelete] = useState<FloorOrder | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

    const loadOrders = useCallback(async (silent = false) => {
        if (!silent) {
            setLoading(true);
            setError(null);
        }
        try {
            const allOrders = await getFloorOrders('ALL');
            setOrders(allOrders);
            onPendingCountChange?.(allOrders.filter(o => o.status === 'PENDING').length);
        } catch (err) {
            if (!silent) {
                setError(extractApiErrorMessage(err, 'Failed to load floor orders'));
            }
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    }, [onPendingCountChange]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    // Live cross-device sync every 20s and whenever tab regains focus
    useEffect(() => {
        const handleFocusOrVisible = () => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                loadOrders(true);
            }
        };
        const interval = setInterval(() => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                loadOrders(true);
            }
        }, 20000);
        window.addEventListener('focus', handleFocusOrVisible);
        document.addEventListener('visibilitychange', handleFocusOrVisible);
        return () => {
            clearInterval(interval);
            window.removeEventListener('focus', handleFocusOrVisible);
            document.removeEventListener('visibilitychange', handleFocusOrVisible);
        };
    }, [loadOrders]);

    useEffect(() => {
        onPendingCountChange?.(orders.filter(o => o.status === 'PENDING').length);
        const existingIdSet = new Set(orders.map(o => o._id));
        setSelectedIds(prev => {
            let changed = false;
            const next = new Set<string>();
            prev.forEach(id => {
                if (existingIdSet.has(id)) next.add(id);
                else changed = true;
            });
            return changed ? next : prev;
        });
    }, [orders, onPendingCountChange]);

    const vendorPhoneMap = useMemo(() => {
        const map = new Map<string, string>();
        vendors.forEach(v => {
            if (v.name?.trim() && v.phone?.trim()) {
                map.set(v.name.trim().toLowerCase(), v.phone.trim());
            }
        });
        return map;
    }, [vendors]);

    const vendorSuggestions = useMemo(() => {
        const names = new Set<string>();
        vendors.forEach(v => {
            if (v.name?.trim()) names.add(v.name.trim());
        });
        inventoryItems.forEach(i => {
            if (i.vendor_name?.trim()) names.add(i.vendor_name.trim());
        });
        orders.forEach(o => {
            if (o.vendor_name?.trim() && o.vendor_name !== 'Unassigned Vendor') {
                names.add(o.vendor_name.trim());
            }
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [vendors, inventoryItems, orders]);

    const pendingCount = useMemo(() => orders.filter(o => o.status === 'PENDING').length, [orders]);
    const orderedCount = useMemo(() => orders.filter(o => o.status === 'ORDERED').length, [orders]);

    const filteredOrders = useMemo(() => {
        const normQuery = normalizeSearchText(searchTerm);
        return orders.filter(o => {
            if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
            if (vendorFilter && normalizeVendorName(o.vendor_name) !== vendorFilter) return false;
            if (normQuery) {
                const haystack = normalizeSearchText(
                    `${o.item_name} ${o.model_number} ${o.size} ${o.sku} ${o.vendor_name} ${o.notes}`
                );
                if (!haystack.includes(normQuery)) return false;
            }
            return true;
        });
    }, [orders, statusFilter, vendorFilter, searchTerm]);

    const vendorGroups = useMemo(() => groupFloorOrdersByVendor(filteredOrders), [filteredOrders]);

    const handleCatalogSelect = (catalogId: string) => {
        setSelectedCatalogId(catalogId);
        const found = inventoryItems.find(i => i._id === catalogId);
        if (found) {
            setNewItemName(found.name);
            setNewSpec(formatModelAndSize(found));
            setNewVendor(found.vendor_name || '');
        }
    };

    const handleCreateWebOrder = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = newItemName.trim();
        if (!trimmedName) {
            showToast('Item name is required', 'warning');
            return;
        }
        const qty = Math.max(1, parseInt(newQty, 10) || 1);
        setAddingItem(true);
        try {
            const matched = selectedCatalogId
                ? inventoryItems.find(i => i._id === selectedCatalogId)
                : undefined;

            const created = await submitFloorOrderBatch(
                [
                    {
                        inventory_item_id: matched ? matched._id : null,
                        item_name: trimmedName,
                        sku: matched?.sku || '',
                        model_number: matched?.model_number || (newSpec !== '-' ? newSpec.trim() : ''),
                        size: matched?.size || '',
                        vendor_name: normalizeVendorName(newVendor),
                        quantity: qty,
                        notes: newNotes.trim()
                    }
                ],
                'Web Dashboard'
            );

            setOrders(prev => [...created, ...prev]);
            setSelectedCatalogId('');
            setNewItemName('');
            setNewSpec('');
            setNewVendor('');
            setNewQty('1');
            setNewNotes('');
            setShowAddRow(false);
            showToast(`Added "${trimmedName}" to Floor Orders`, 'success');
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to add floor order item'), 'error');
        } finally {
            setAddingItem(false);
        }
    };

    const handlePatchOrder = async (
        order: FloorOrder,
        updates: Partial<Pick<FloorOrder, 'quantity' | 'vendor_name' | 'notes' | 'item_name' | 'status'>>
    ) => {
        const previous = order;
        setOrders(prev =>
            prev.map(o => (o._id === order._id ? { ...o, ...updates } : o))
        );
        try {
            const saved = await updateFloorOrder(order._id, updates);
            if (saved) {
                setOrders(prev => prev.map(o => (o._id === order._id ? saved : o)));
            }
        } catch (err) {
            setOrders(prev => prev.map(o => (o._id === order._id ? previous : o)));
            showToast(extractApiErrorMessage(err, 'Failed to update floor order'), 'error');
        }
    };

    const commitDraftField = async (order: FloorOrder, field: 'vendor_name' | 'notes' | 'item_name') => {
        const draftValue = draftEdits[order._id]?.[field];
        if (draftValue === undefined) return;

        setDraftEdits(prev => {
            const next = { ...prev };
            if (next[order._id]) {
                const copy = { ...next[order._id] };
                delete copy[field];
                if (Object.keys(copy).length === 0) delete next[order._id];
                else next[order._id] = copy;
            }
            return next;
        });

        const normalized = field === 'vendor_name' ? normalizeVendorName(draftValue) : draftValue.trim();
        if (normalized === (order[field] || '')) return;
        if (field === 'item_name' && !normalized) {
            showToast('Item name cannot be empty', 'warning');
            return;
        }
        await handlePatchOrder(order, { [field]: normalized });
    };

    const handleExportVendorPdf = (vendorName: string, groupOrders: FloorOrder[]) => {
        try {
            const summary = exportVendorPurchaseOrderPdf(vendorName, groupOrders);
            showToast(
                `Downloaded ${summary.filename} (${summary.itemCount} items, ${summary.totalQty} qty)`,
                'success'
            );
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to generate A4 PDF'), 'error');
        }
    };

    const handleMarkVendorOrdered = async (vendorName: string) => {
        try {
            const res = await markVendorOrdersOrdered(vendorName);
            const nowIso = new Date().toISOString();
            setOrders(prev =>
                prev.map(o =>
                    normalizeVendorName(o.vendor_name) === vendorName && o.status === 'PENDING'
                        ? { ...o, status: 'ORDERED', ordered_at: nowIso }
                        : o
                )
            );
            showToast(`Marked ${res.modifiedCount || 'vendor'} item(s) as Ordered for ${vendorName}`, 'success');
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to mark vendor ordered'), 'error');
        }
    };

    const handleExportAndMarkOrdered = async (vendorName: string, groupOrders: FloorOrder[]) => {
        handleExportVendorPdf(vendorName, groupOrders);
        await handleMarkVendorOrdered(vendorName);
    };

    const handleWhatsAppShare = async (vendorName: string, groupOrders: FloorOrder[]) => {
        try {
            const phone = vendorPhoneMap.get(normalizeVendorName(vendorName).toLowerCase());
            const result = await shareOrDownloadVendorPdf(vendorName, groupOrders, phone);
            if (result.mode === 'shared') {
                showToast(`Shared ${result.summary.filename}`, 'success');
            } else if (result.mode === 'downloaded') {
                window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer');
                showToast(
                    `Downloaded ${result.summary.filename} — attach it in the opened WhatsApp chat`,
                    'success'
                );
            }
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to prepare WhatsApp share'), 'error');
        }
    };

    const confirmDeleteOrder = async () => {
        if (!orderToDelete) return;
        const target = orderToDelete;
        setOrderToDelete(null);
        setOrders(prev => prev.filter(o => o._id !== target._id));
        try {
            await deleteFloorOrder(target._id);
            showToast(`Removed "${target.item_name}"`, 'success');
        } catch (err) {
            setOrders(prev => [target, ...prev]);
            showToast(extractApiErrorMessage(err, 'Failed to delete floor order'), 'error');
        }
    };

    const toggleSelectOrder = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleSelectVendorGroup = (groupOrders: FloorOrder[]) => {
        const groupIds = groupOrders.map(o => o._id);
        const allSelected = groupIds.every(id => selectedIds.has(id));
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (allSelected) {
                groupIds.forEach(id => next.delete(id));
            } else {
                groupIds.forEach(id => next.add(id));
            }
            return next;
        });
    };

    const selectAllVisible = () => {
        setSelectedIds(new Set(filteredOrders.map(o => o._id)));
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
    };

    const confirmBulkDelete = async () => {
        const idsToRemove = Array.from(selectedIds);
        if (idsToRemove.length === 0) return;
        setShowBulkDeleteConfirm(false);

        const removedSnapshot = orders.filter(o => selectedIds.has(o._id));
        setOrders(prev => prev.filter(o => !selectedIds.has(o._id)));
        setSelectedIds(new Set());

        try {
            const res = await bulkDeleteFloorOrders(idsToRemove);
            showToast(
                `Removed ${res.deletedCount || idsToRemove.length} selected floor order(s)`,
                'success'
            );
        } catch (err) {
            setOrders(prev => [...removedSnapshot, ...prev]);
            setSelectedIds(new Set(idsToRemove));
            showToast(extractApiErrorMessage(err, 'Failed to delete selected floor orders'), 'error');
        }
    };

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <datalist id="floor-order-vendor-list">
                {vendorSuggestions.map(v => (
                    <option key={v} value={v} />
                ))}
            </datalist>

            {/* Toolbar */}
            <div className="p-5 border-b border-slate-100 dark:border-dark-border flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto flex-1">
                    {/* Status Switcher */}
                    <div className="flex bg-slate-100 dark:bg-dark-hover p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                        {(
                            [
                                { key: 'PENDING', label: `Pending (${pendingCount})` },
                                { key: 'ORDERED', label: `Ordered (${orderedCount})` },
                                { key: 'ALL', label: `All (${orders.length})` }
                            ] as const
                        ).map(tab => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    statusFilter === tab.key
                                        ? 'bg-white dark:bg-dark-card text-blue-600 shadow-sm'
                                        : 'text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Search */}
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                        <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Filter by item, bearing no, vendor..."
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-9 pr-3 py-2 text-sm font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                        />
                    </div>

                    {/* Vendor Filter */}
                    <div className="relative">
                        <select
                            value={vendorFilter}
                            onChange={e => setVendorFilter(e.target.value)}
                            className="appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2 pr-8 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                        >
                            <option value="">All Vendors</option>
                            {Array.from(new Set(orders.map(o => normalizeVendorName(o.vendor_name))))
                                .sort()
                                .map(v => (
                                    <option key={v} value={v}>
                                        {v}
                                    </option>
                                ))}
                        </select>
                        <Icons.ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => loadOrders()}
                        icon={<Icons.Refresh className="w-4 h-4" />}
                    >
                        Refresh
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => setShowAddRow(prev => !prev)}
                        icon={<Icons.Plus className="w-4 h-4" />}
                    >
                        {showAddRow ? 'Close Add' : 'Add Order Item'}
                    </Button>
                </div>
            </div>

            {/* Inline Web Add Form */}
            {selectedIds.size > 0 && (
                <div className="px-5 py-3 bg-red-50/80 dark:bg-red-950/30 border-b border-red-200 dark:border-red-900/60 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-red-800 dark:text-red-300">
                            {selectedIds.size} {selectedIds.size === 1 ? 'item' : 'items'} selected
                        </span>
                        {selectedIds.size < filteredOrders.length && (
                            <button
                                type="button"
                                onClick={selectAllVisible}
                                className="text-xs font-bold text-blue-700 dark:text-blue-300 hover:underline"
                            >
                                Select all visible ({filteredOrders.length})
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={clearSelection}
                            className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline"
                        >
                            Clear
                        </button>
                    </div>
                    <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setShowBulkDeleteConfirm(true)}
                        icon={<Icons.Trash className="w-4 h-4" />}
                    >
                        Delete Selected ({selectedIds.size})
                    </Button>
                </div>
            )}

            {showAddRow && (
                <form
                    onSubmit={handleCreateWebOrder}
                    className="p-4 bg-blue-50/60 dark:bg-blue-950/20 border-b border-blue-200 dark:border-blue-900/50 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                    <div className="md:col-span-3">
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase mb-1">
                            Pick from Catalog (optional)
                        </label>
                        <select
                            value={selectedCatalogId}
                            onChange={e => handleCatalogSelect(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-semibold"
                        >
                            <option value="">-- Custom / Manual Item --</option>
                            {inventoryItems.map(item => (
                                <option key={item._id} value={item._id}>
                                    {item.name} {item.model_number ? `(${item.model_number})` : ''} — {item.vendor_name || 'No Vendor'}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="md:col-span-3">
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase mb-1">
                            Item Name *
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Pillow Block Bearing UCP 208"
                            value={newItemName}
                            onChange={e => setNewItemName(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-semibold"
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase mb-1">
                            Vendor Name
                        </label>
                        <input
                            type="text"
                            list="floor-order-vendor-list"
                            placeholder="Supplier / Vendor"
                            value={newVendor}
                            onChange={e => setNewVendor(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-xs font-semibold"
                        />
                    </div>
                    <div className="md:col-span-1">
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase mb-1">
                            Qty *
                        </label>
                        <input
                            type="number"
                            min={1}
                            value={newQty}
                            onChange={e => setNewQty(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-xs font-bold text-center"
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase mb-1">
                            Notes
                        </label>
                        <input
                            type="text"
                            placeholder="Machine / urgent note"
                            value={newNotes}
                            onChange={e => setNewNotes(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text text-xs font-medium"
                        />
                    </div>
                    <div className="md:col-span-1">
                        <Button type="submit" size="sm" loading={addingItem} className="w-full h-10">
                            Save
                        </Button>
                    </div>
                </form>
            )}

            {/* Main Vendor-Grouped List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {error ? (
                    <EmptyState
                        icon={<Icons.Alert className="w-7 h-7 text-red-400" />}
                        title="Failed to Load Floor Orders"
                        message={error}
                        action={
                            <Button onClick={() => loadOrders()} icon={<Icons.Refresh className="w-4 h-4" />}>
                                Retry
                            </Button>
                        }
                    />
                ) : loading && orders.length === 0 ? (
                    <div className="space-y-4">
                        {[1, 2].map(i => (
                            <div
                                key={i}
                                className="h-36 rounded-2xl bg-slate-100 dark:bg-dark-hover animate-pulse"
                            />
                        ))}
                    </div>
                ) : vendorGroups.length === 0 ? (
                    <EmptyState
                        icon={<Icons.File className="w-7 h-7 text-slate-300" />}
                        title={
                            statusFilter === 'PENDING'
                                ? 'No pending floor requests'
                                : 'No matching floor orders'
                        }
                        message="Requests sent from the Mobile Floor PWA (/quick-order) will appear here automatically, grouped by supplier."
                        action={
                            <Button onClick={() => setShowAddRow(true)} icon={<Icons.Plus className="w-4 h-4" />}>
                                Add Order Item
                            </Button>
                        }
                    />
                ) : (
                    vendorGroups.map(group => (
                        <section
                            key={group.vendorName}
                            className="rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-2xs overflow-hidden"
                        >
                            {/* Vendor Group Header */}
                            <div className="px-5 py-3.5 bg-slate-50 dark:bg-dark-bg/70 border-b border-slate-200 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-sm">
                                        {group.vendorName.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h4 className="font-black text-slate-900 dark:text-dark-text text-sm flex items-center gap-2">
                                            <span>{group.vendorName}</span>
                                            {group.vendorName === 'Unassigned Vendor' && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                                    Edit vendor below before sending PO
                                                </span>
                                            )}
                                        </h4>
                                        <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted">
                                            {group.orders.length} {group.orders.length === 1 ? 'item' : 'items'} · Total Qty: {group.totalQty}
                                            {group.pendingCount > 0 && ` · ${group.pendingCount} pending`}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => handleExportVendorPdf(group.vendorName, group.orders)}
                                        icon={<Icons.Download className="w-4 h-4" />}
                                    >
                                        Export A4 PDF
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => handleWhatsAppShare(group.vendorName, group.orders)}
                                        icon={<Icons.Whatsapp className="w-4 h-4 text-emerald-600" />}
                                    >
                                        WhatsApp
                                    </Button>
                                    {group.pendingCount > 0 && (
                                        <>
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() =>
                                                    handleExportAndMarkOrdered(group.vendorName, group.orders)
                                                }
                                                icon={<Icons.Printer className="w-4 h-4 text-blue-600" />}
                                            >
                                                PDF + Mark Ordered
                                            </Button>
                                            <Button
                                                size="sm"
                                                onClick={() => handleMarkVendorOrdered(group.vendorName)}
                                                icon={<Icons.Check className="w-4 h-4" />}
                                            >
                                                Mark Ordered
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Editable Order Lines */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted border-b border-slate-100 dark:border-dark-border bg-white dark:bg-dark-card">
                                            <th className="py-2.5 pl-5 pr-2 w-10">
                                                {(() => {
                                                    const allChecked =
                                                        group.orders.length > 0 &&
                                                        group.orders.every(o => selectedIds.has(o._id));
                                                    const someChecked =
                                                        group.orders.some(o => selectedIds.has(o._id)) &&
                                                        !allChecked;
                                                    return (
                                                        <input
                                                            type="checkbox"
                                                            checked={allChecked}
                                                            ref={el => {
                                                                if (el) el.indeterminate = someChecked;
                                                            }}
                                                            onChange={() => toggleSelectVendorGroup(group.orders)}
                                                            aria-label={`Select all orders for ${group.vendorName}`}
                                                            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                        />
                                                    );
                                                })()}
                                            </th>
                                            <th className="py-2.5 pl-2 pr-3">Item Name</th>
                                            <th className="py-2.5 px-3">Model / Size</th>
                                            <th className="py-2.5 px-3 min-w-[170px]">Vendor (Editable)</th>
                                            <th className="py-2.5 px-3 text-center w-[150px]">Qty</th>
                                            <th className="py-2.5 px-3 min-w-[170px]">Notes</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 pr-5 pl-2 text-right">Remove</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-dark-border/50 text-sm">
                                        {group.orders.map(order => {
                                            const itemNameDraft = draftEdits[order._id]?.item_name ?? order.item_name;
                                            const vendorDraft = draftEdits[order._id]?.vendor_name ?? order.vendor_name;
                                            const notesDraft = draftEdits[order._id]?.notes ?? order.notes;
                                            const isSelected = selectedIds.has(order._id);

                                            return (
                                                <tr
                                                    key={order._id}
                                                    className={`transition-colors ${
                                                        isSelected
                                                            ? 'bg-blue-50/50 dark:bg-blue-950/20'
                                                            : 'hover:bg-slate-50/70 dark:hover:bg-dark-hover/40'
                                                    }`}
                                                >
                                                    <td className="py-3 pl-5 pr-2 align-middle">
                                                        <input
                                                            type="checkbox"
                                                            checked={isSelected}
                                                            onChange={() => toggleSelectOrder(order._id)}
                                                            aria-label={`Select ${order.item_name}`}
                                                            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="py-3 pl-2 pr-3 align-middle">
                                                        <input
                                                            type="text"
                                                            value={itemNameDraft}
                                                            onChange={e =>
                                                                setDraftEdits(prev => ({
                                                                    ...prev,
                                                                    [order._id]: { ...prev[order._id], item_name: e.target.value }
                                                                }))
                                                            }
                                                            onBlur={() => commitDraftField(order, 'item_name')}
                                                            onKeyDown={e => {
                                                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                                            }}
                                                            className="w-full min-w-[180px] bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-dark-border focus:border-blue-400 focus:bg-white dark:focus:bg-dark-bg rounded-lg px-2 py-1 font-bold text-slate-900 dark:text-dark-text focus:outline-none"
                                                        />
                                                    </td>
                                                    <td className="py-3 px-3 align-middle text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                        {formatModelAndSize(order)}
                                                    </td>
                                                    <td className="py-3 px-3 align-middle">
                                                        <input
                                                            type="text"
                                                            list="floor-order-vendor-list"
                                                            value={vendorDraft}
                                                            onChange={e =>
                                                                setDraftEdits(prev => ({
                                                                    ...prev,
                                                                    [order._id]: { ...prev[order._id], vendor_name: e.target.value }
                                                                }))
                                                            }
                                                            onBlur={() => commitDraftField(order, 'vendor_name')}
                                                            onKeyDown={e => {
                                                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                                            }}
                                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border focus:border-blue-400 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                                                        />
                                                    </td>
                                                    <td className="py-3 px-3 align-middle">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <button
                                                                type="button"
                                                                disabled={order.quantity <= 1}
                                                                onClick={() =>
                                                                    handlePatchOrder(order, {
                                                                        quantity: Math.max(1, order.quantity - 1)
                                                                    })
                                                                }
                                                                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover disabled:opacity-40 font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                                                                aria-label="Decrease order quantity"
                                                            >
                                                                −
                                                            </button>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                value={order.quantity}
                                                                onChange={e => {
                                                                    const next = Math.max(1, parseInt(e.target.value, 10) || 1);
                                                                    handlePatchOrder(order, { quantity: next });
                                                                }}
                                                                className="w-12 h-7 text-center font-black text-sm text-slate-900 dark:text-dark-text bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg appearance-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handlePatchOrder(order, {
                                                                        quantity: order.quantity + 1
                                                                    })
                                                                }
                                                                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                                                                aria-label="Increase order quantity"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3 align-middle">
                                                        <input
                                                            type="text"
                                                            placeholder="Add note..."
                                                            value={notesDraft}
                                                            onChange={e =>
                                                                setDraftEdits(prev => ({
                                                                    ...prev,
                                                                    [order._id]: { ...prev[order._id], notes: e.target.value }
                                                                }))
                                                            }
                                                            onBlur={() => commitDraftField(order, 'notes')}
                                                            onKeyDown={e => {
                                                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                                            }}
                                                            className="w-full bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-dark-border focus:border-blue-400 focus:bg-white dark:focus:bg-dark-bg rounded-lg px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 focus:outline-none"
                                                        />
                                                    </td>
                                                    <td className="py-3 px-3 align-middle">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handlePatchOrder(order, {
                                                                    status: order.status === 'PENDING' ? 'ORDERED' : 'PENDING'
                                                                })
                                                            }
                                                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                                                                order.status === 'PENDING'
                                                                    ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/60'
                                                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/60'
                                                            }`}
                                                            title="Click to toggle status"
                                                        >
                                                            {order.status}
                                                        </button>
                                                    </td>
                                                    <td className="py-3 pr-5 pl-2 align-middle text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => setOrderToDelete(order)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                                            title="Remove order line"
                                                        >
                                                            <Icons.Trash className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    ))
                )}
            </div>

            <ConfirmDialog
                isOpen={!!orderToDelete}
                title="Remove Floor Order?"
                message={`Remove "${orderToDelete?.item_name}" (Qty ${orderToDelete?.quantity}) from floor orders? Stock inventory will not be changed.`}
                confirmLabel="Remove"
                variant="danger"
                onConfirm={confirmDeleteOrder}
                onCancel={() => setOrderToDelete(null)}
            />

            <ConfirmDialog
                isOpen={showBulkDeleteConfirm}
                title={`Remove ${selectedIds.size} Selected Items?`}
                message={`Remove ${selectedIds.size} selected floor order(s)? Stock inventory will not be changed.`}
                confirmLabel={`Remove ${selectedIds.size}`}
                variant="danger"
                onConfirm={confirmBulkDelete}
                onCancel={() => setShowBulkDeleteConfirm(false)}
            />
        </div>
    );
};
