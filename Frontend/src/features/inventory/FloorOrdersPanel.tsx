import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    RiAddLine,
    RiCheckDoubleLine,
    RiDeleteBin6Line,
    RiErrorWarningLine,
    RiFileList3Line,
    RiHistoryLine,
    RiRefreshLine,
} from '@remixicon/react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Focusable } from 'react-aria-components';
import { Button } from '@/components/base/buttons/button';
import { AlertDialog } from '@/components/base/modal/modal';
import { SearchField } from '@/components/base/search-field/search-field';
import { Select, SelectItem } from '@/components/base/select/select';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import { Tab, TabList, TabPanel, Tabs } from '@/components/base/tabs/tabs';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import { useToast } from '@/components/ui/Toast';
import { cx } from '@/utils/cx';
import type { Vendor } from '../vendors/vendor.service';
import type { InventoryItem } from './inventory.service';
import {
    bulkDeleteFloorOrders,
    collectFloorVendorOptions,
    completeFloorOrders,
    deleteFloorOrder,
    extractApiErrorMessage,
    getFloorOrders,
    groupFloorOrdersByVendor,
    markVendorOrdersOrdered,
    normalizeSearchText,
    normalizeVendorName,
    submitFloorOrderBatch,
    updateFloorOrder,
    type CompleteFloorOrderInput,
    type FloorOrder,
} from './floorOrder.service';
import {
    AddFloorOrderModal,
    type AddFloorOrderSubmitPayload,
} from './floor-orders/AddFloorOrderModal';
import { CompleteFloorOrderModal } from './floor-orders/CompleteFloorOrderModal';
import { FloorOrderDetailDrawer } from './floor-orders/FloorOrderDetailDrawer';
import { FloorOrderHistoryTable } from './floor-orders/FloorOrderHistoryTable';
import { FloorOrderVendorCard } from './floor-orders/FloorOrderVendorCard';
import { exportVendorPurchaseOrderPdf, shareOrDownloadVendorPdf } from './purchaseOrderPdf';

interface FloorOrdersPanelProps {
    inventoryItems: InventoryItem[];
    vendors: Vendor[];
    onPendingCountChange?: (count: number) => void;
}

type StatusTabKey = 'PENDING' | 'ORDERED' | 'COMPLETED' | 'ALL';

const BOARDUI_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const ALL_VENDORS_KEY = '__ALL_VENDORS__';

/**
 * Minimal, compact BoardUI Floor Orders hub for managing vendor requests,
 * PO PDF exports, arrival completion, and delivery history.
 */
export const FloorOrdersPanel: React.FC<FloorOrdersPanelProps> = ({
    inventoryItems,
    vendors,
    onPendingCountChange,
}) => {
    const { showToast } = useToast();
    const reduceMotion = useReducedMotion();

    const [orders, setOrders] = useState<FloorOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [statusFilter, setStatusFilter] = useState<StatusTabKey>('PENDING');
    const [vendorFilter, setVendorFilter] = useState<string>('');
    const [searchTerm, setSearchTerm] = useState('');

    // Modal-based Add order item state
    const [showAddModal, setShowAddModal] = useState(false);
    const [addingItem, setAddingItem] = useState(false);

    // Qty editing & selection
    const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
    const [editQtyValue, setEditQtyValue] = useState<string>('1');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Arrival completion, detail drawer & delete dialogs
    const [ordersToComplete, setOrdersToComplete] = useState<FloorOrder[]>([]);
    const [isCompleting, setIsCompleting] = useState(false);
    const [inspectedOrder, setInspectedOrder] = useState<FloorOrder | null>(null);
    const [orderToDelete, setOrderToDelete] = useState<FloorOrder | null>(null);
    const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

    const loadOrders = useCallback(
        async (mode: 'initial' | 'manual' | 'silent' = 'initial') => {
            if (mode === 'initial') {
                setLoading(true);
                setError(null);
            } else if (mode === 'manual') {
                setRefreshing(true);
                setError(null);
            }
            try {
                const allOrders = await getFloorOrders('ALL');
                setOrders(allOrders);
                onPendingCountChange?.(allOrders.filter((o) => o.status === 'PENDING').length);
            } catch (err) {
                if (mode !== 'silent') {
                    setError(extractApiErrorMessage(err, 'Failed to load floor orders'));
                }
            } finally {
                if (mode === 'initial') setLoading(false);
                if (mode === 'manual') setRefreshing(false);
            }
        },
        [onPendingCountChange],
    );

    useEffect(() => {
        void loadOrders('initial');
    }, [loadOrders]);

    useEffect(() => {
        if (!inspectedOrder) return;
        const fresh = orders.find((o) => o._id === inspectedOrder._id);
        if (!fresh) {
            setInspectedOrder(null);
        } else if (fresh !== inspectedOrder) {
            setInspectedOrder(fresh);
        }
    }, [orders, inspectedOrder]);

    useEffect(() => {
        const handleFocusOrVisible = () => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                void loadOrders('silent');
            }
        };
        const interval = setInterval(() => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                void loadOrders('silent');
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
        onPendingCountChange?.(orders.filter((o) => o.status === 'PENDING').length);
        const existingIdSet = new Set(orders.map((o) => o._id));
        setSelectedIds((prev) => {
            let changed = false;
            const next = new Set<string>();
            prev.forEach((id) => {
                if (existingIdSet.has(id)) next.add(id);
                else changed = true;
            });
            return changed ? next : prev;
        });
    }, [orders, onPendingCountChange]);

    const vendorPhoneMap = useMemo(() => {
        const map = new Map<string, string>();
        vendors.forEach((v) => {
            if (v.name?.trim() && v.phone?.trim()) {
                map.set(v.name.trim().toLowerCase(), v.phone.trim());
            }
        });
        return map;
    }, [vendors]);

    const vendorSuggestions = useMemo(
        () =>
            collectFloorVendorOptions([
                ...vendors.map((v) => v.name),
                ...inventoryItems.map((i) => i.vendor_name),
                ...orders.map((o) => o.vendor_name),
            ]),
        [vendors, inventoryItems, orders],
    );

    const vendorFilterOptions = useMemo(() => {
        const canonical = vendors.map((v) => v.name);
        return groupFloorOrdersByVendor(orders, canonical).map((g) => g.vendorName);
    }, [orders, vendors]);

    const { pendingCount, orderedCount, completedCount, activeQtyTotal } = useMemo(() => {
        let pending = 0;
        let ordered = 0;
        let completed = 0;
        let activeQty = 0;
        for (const o of orders) {
            const qty = Number(o.quantity) || 0;
            if (o.status === 'PENDING') {
                pending++;
                activeQty += qty;
            } else if (o.status === 'ORDERED') {
                ordered++;
                activeQty += qty;
            } else if (o.status === 'COMPLETED') {
                completed++;
            }
        }
        return {
            pendingCount: pending,
            orderedCount: ordered,
            completedCount: completed,
            activeQtyTotal: activeQty,
        };
    }, [orders]);

    const filteredOrders = useMemo(() => {
        const normQuery = normalizeSearchText(searchTerm);
        return orders.filter((o) => {
            if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
            if (
                vendorFilter &&
                normalizeVendorName(o.vendor_name).toLowerCase() !== vendorFilter.toLowerCase()
            ) {
                return false;
            }
            if (normQuery) {
                const haystack = normalizeSearchText(
                    `${o.item_name} ${o.model_number} ${o.size} ${o.sku} ${o.vendor_name} ${o.notes} ${o.completion_notes || ''} ${o.completed_by || ''}`,
                );
                if (!haystack.includes(normQuery)) return false;
            }
            return true;
        });
    }, [orders, statusFilter, vendorFilter, searchTerm]);

    const sortedHistoryOrders = useMemo(() => {
        return filteredOrders.slice().sort((a, b) => {
            const aTime = new Date(a.completed_at || a.updatedAt || a.createdAt).getTime();
            const bTime = new Date(b.completed_at || b.updatedAt || b.createdAt).getTime();
            return bTime - aTime;
        });
    }, [filteredOrders]);

    const vendorGroups = useMemo(
        () =>
            groupFloorOrdersByVendor(
                filteredOrders,
                vendors.map((v) => v.name),
            ),
        [filteredOrders, vendors],
    );

    const selectedCompletableOrders = useMemo(
        () => orders.filter((o) => selectedIds.has(o._id) && o.status !== 'COMPLETED'),
        [orders, selectedIds],
    );

    const handleCreateOrder = async (payload: AddFloorOrderSubmitPayload) => {
        setAddingItem(true);
        try {
            const created = await submitFloorOrderBatch([payload], 'Web Dashboard');
            setOrders((prev) => {
                const map = new Map(prev.map((o) => [o._id, o]));
                for (const doc of created) {
                    map.set(doc._id, doc);
                }
                return Array.from(map.values());
            });
            setShowAddModal(false);
            if (statusFilter === 'COMPLETED') {
                setStatusFilter('PENDING');
            }
            showToast(`Added "${payload.item_name}" to Floor Orders`, 'success');
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to add floor order item'), 'error');
        } finally {
            setAddingItem(false);
        }
    };

    const handlePatchOrder = async (
        order: FloorOrder,
        updates: Partial<
            Pick<FloorOrder, 'quantity' | 'vendor_name' | 'notes' | 'item_name' | 'status'>
        >,
    ) => {
        const previous = order;
        setOrders((prev) =>
            prev.map((o) => (o._id === order._id ? { ...o, ...updates } : o)),
        );
        try {
            const saved = await updateFloorOrder(order._id, updates);
            if (saved) {
                setOrders((prev) => prev.map((o) => (o._id === order._id ? saved : o)));
                setInspectedOrder((prev) => (prev && prev._id === order._id ? saved : prev));
            }
        } catch (err) {
            setOrders((prev) => prev.map((o) => (o._id === order._id ? previous : o)));
            showToast(extractApiErrorMessage(err, 'Failed to update floor order'), 'error');
        }
    };

    const startEditingQty = (order: FloorOrder) => {
        setEditingOrderId(order._id);
        setEditQtyValue(String(order.quantity || 1));
    };

    const cancelEditingQty = () => {
        setEditingOrderId(null);
        setEditQtyValue('1');
    };

    const adjustDraftQty = (delta: number) => {
        setEditQtyValue((prev) => {
            const current = Math.max(1, parseInt(prev, 10) || 1);
            return String(Math.max(1, current + delta));
        });
    };

    const handleSaveQty = async (order: FloorOrder) => {
        const parsedQty = parseInt(editQtyValue, 10);
        if (!Number.isFinite(parsedQty) || parsedQty < 1) {
            showToast('Quantity must be at least 1', 'warning');
            return;
        }
        cancelEditingQty();
        if (parsedQty === order.quantity) return;
        await handlePatchOrder(order, { quantity: parsedQty });
        showToast(`Updated "${order.item_name}" qty to ${parsedQty}`, 'success');
    };

    const handleExportVendorPdf = (vendorName: string, groupOrders: FloorOrder[]) => {
        try {
            const summary = exportVendorPurchaseOrderPdf(vendorName, groupOrders);
            showToast(
                `Downloaded ${summary.filename} (${summary.itemCount} items, ${summary.totalQty} qty)`,
                'success',
            );
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to generate A4 PDF'), 'error');
        }
    };

    const handleMarkVendorOrdered = async (vendorName: string) => {
        try {
            const res = await markVendorOrdersOrdered(vendorName);
            const nowIso = new Date().toISOString();
            setOrders((prev) =>
                prev.map((o) =>
                    normalizeVendorName(o.vendor_name) === vendorName && o.status === 'PENDING'
                        ? { ...o, status: 'ORDERED', ordered_at: nowIso }
                        : o,
                ),
            );
            showToast(
                `Marked ${res.modifiedCount || 'vendor'} item(s) as Ordered for ${vendorName}`,
                'success',
            );
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to mark vendor ordered'), 'error');
        }
    };

    const handleExportAndMarkOrdered = async (
        vendorName: string,
        groupOrders: FloorOrder[],
    ) => {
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
                    'success',
                );
            }
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to prepare WhatsApp share'), 'error');
        }
    };

    const handleConfirmArrival = async (
        items: CompleteFloorOrderInput[],
        completionNotes: string,
    ) => {
        if (items.length === 0) return;
        setIsCompleting(true);
        try {
            const result = await completeFloorOrders(items, completionNotes);
            const updatedMap = new Map(result.orders.map((o) => [o._id, o]));
            setOrders((prev) => prev.map((o) => updatedMap.get(o._id) || o));
            setSelectedIds((prev) => {
                const next = new Set(prev);
                items.forEach((i) => next.delete(i.id));
                return next;
            });
            setOrdersToComplete([]);
            showToast(
                items.length === 1
                    ? `Marked "${ordersToComplete[0]?.item_name || 'order'}" as arrived`
                    : `Marked ${result.modifiedCount || items.length} orders as arrived`,
                'success',
            );
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to mark order as arrived'), 'error');
        } finally {
            setIsCompleting(false);
        }
    };

    const handleReopenToOrdered = async (order: FloorOrder) => {
        const previous = order;
        const optimistic: FloorOrder = {
            ...order,
            status: 'ORDERED',
            completed_at: null,
            completed_by: '',
            received_quantity: null,
            completion_notes: '',
        };
        setOrders((prev) => prev.map((o) => (o._id === order._id ? optimistic : o)));
        try {
            const saved = await updateFloorOrder(order._id, { status: 'ORDERED' });
            if (saved) {
                setOrders((prev) => prev.map((o) => (o._id === order._id ? saved : o)));
                setInspectedOrder((prev) => (prev && prev._id === order._id ? saved : prev));
            }
            showToast(`Reopened "${order.item_name}" to Ordered`, 'success');
        } catch (err) {
            setOrders((prev) => prev.map((o) => (o._id === order._id ? previous : o)));
            showToast(extractApiErrorMessage(err, 'Failed to reopen order'), 'error');
        }
    };

    const confirmDeleteOrder = async () => {
        if (!orderToDelete) return;
        const target = orderToDelete;
        setOrders((prev) => prev.filter((o) => o._id !== target._id));
        try {
            await deleteFloorOrder(target._id);
            showToast(`Removed "${target.item_name}"`, 'success');
        } catch (err) {
            setOrders((prev) => [target, ...prev]);
            showToast(extractApiErrorMessage(err, 'Failed to delete floor order'), 'error');
            throw err;
        }
    };

    const toggleSelectOrder = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleSelectGroup = (groupOrders: FloorOrder[]) => {
        const groupIds = groupOrders.map((o) => o._id);
        const allSelected = groupIds.every((id) => selectedIds.has(id));
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (allSelected) {
                groupIds.forEach((id) => next.delete(id));
            } else {
                groupIds.forEach((id) => next.add(id));
            }
            return next;
        });
    };

    const selectAllVisible = () => {
        setSelectedIds(new Set(filteredOrders.map((o) => o._id)));
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
    };

    const confirmBulkDelete = async () => {
        const idsToRemove = Array.from(selectedIds);
        if (idsToRemove.length === 0) return;

        const removedSnapshot = orders.filter((o) => selectedIds.has(o._id));
        setOrders((prev) => prev.filter((o) => !selectedIds.has(o._id)));
        setSelectedIds(new Set());

        try {
            const res = await bulkDeleteFloorOrders(idsToRemove);
            showToast(
                `Removed ${res.deletedCount || idsToRemove.length} selected floor order(s)`,
                'success',
            );
        } catch (err) {
            setOrders((prev) => [...removedSnapshot, ...prev]);
            setSelectedIds(new Set(idsToRemove));
            showToast(extractApiErrorMessage(err, 'Failed to delete selected floor orders'), 'error');
            throw err;
        }
    };

    return (
        <DirectionProvider locale="en-IN">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-2xl bg-background-primary-default">
                {/* Compact Single-Row Toolbar */}
                <div className="flex flex-col justify-between gap-3 border-b border-separator-border px-5 py-3 lg:flex-row lg:items-center">
                    <div className="flex flex-wrap items-center gap-4">
                        <Tabs
                            selectedKey={statusFilter}
                            onSelectionChange={(key) =>
                                setStatusFilter(String(key) as StatusTabKey)
                            }
                            className="w-auto gap-0"
                        >
                            <TabList aria-label="Floor order status tabs" className="w-auto border-b-0">
                                <Tab id="PENDING" count={pendingCount}>
                                    Pending
                                </Tab>
                                <Tab id="ORDERED" count={orderedCount}>
                                    Ordered
                                </Tab>
                                <Tab id="COMPLETED" icon={RiHistoryLine} count={completedCount}>
                                    History
                                </Tab>
                                <Tab id="ALL" count={orders.length}>
                                    All
                                </Tab>
                            </TabList>
                            <TabPanel id="PENDING" />
                            <TabPanel id="ORDERED" />
                            <TabPanel id="COMPLETED" />
                            <TabPanel id="ALL" />
                        </Tabs>

                        {activeQtyTotal > 0 && (
                            <span className="hidden text-caption-1-regular text-text-tertiary tabular-nums xl:inline">
                                {activeQtyTotal.toLocaleString('en-IN')} active units
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <SearchField
                            size="small"
                            aria-label="Search floor orders"
                            placeholder="Search orders"
                            value={searchTerm}
                            onChange={setSearchTerm}
                            className="w-full sm:w-52"
                        />

                        <Select
                            size="sm"
                            aria-label="Filter by vendor"
                            selectedKey={vendorFilter || ALL_VENDORS_KEY}
                            onSelectionChange={(key) => {
                                const next = String(key);
                                setVendorFilter(next === ALL_VENDORS_KEY ? '' : next);
                            }}
                            triggerClassName="min-w-[140px]"
                        >
                            <SelectItem id={ALL_VENDORS_KEY}>All vendors</SelectItem>
                            {vendorFilterOptions.map((v) => (
                                <SelectItem key={v} id={v}>
                                    {v}
                                </SelectItem>
                            ))}
                        </Select>

                        <TooltipTrigger delay={200}>
                            <Focusable>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="small"
                                    iconOnly
                                    leadingIcon={RiRefreshLine}
                                    aria-label="Refresh floor orders"
                                    onClick={() => void loadOrders('manual')}
                                    className={cx(refreshing && '[&_svg]:animate-spin')}
                                />
                            </Focusable>
                            <Tooltip size="sm">Refresh</Tooltip>
                        </TooltipTrigger>

                        <Button
                            type="button"
                            size="small"
                            leadingIcon={RiAddLine}
                            onClick={() => setShowAddModal(true)}
                        >
                            Add item
                        </Button>
                    </div>
                </div>

                {/* Contextual Bulk Selection Bar */}
                {selectedIds.size > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border bg-background-secondary-default px-5 py-2.5">
                        <div className="flex items-center gap-3">
                            <span className="text-body-2-medium text-text-primary tabular-nums">
                                {selectedIds.size}{' '}
                                {selectedIds.size === 1 ? 'item' : 'items'} selected
                            </span>
                            {selectedIds.size < filteredOrders.length && (
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="secondary"
                                    onClick={selectAllVisible}
                                >
                                    Select all ({filteredOrders.length})
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="xs"
                                variant="secondary"
                                onClick={clearSelection}
                            >
                                Clear
                            </Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {selectedCompletableOrders.length > 0 && (
                                <Button
                                    type="button"
                                    size="xs"
                                    leadingIcon={RiCheckDoubleLine}
                                    onClick={() => setOrdersToComplete(selectedCompletableOrders)}
                                >
                                    Mark Arrived ({selectedCompletableOrders.length})
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="xs"
                                variant="danger"
                                leadingIcon={RiDeleteBin6Line}
                                onClick={() => setShowBulkDeleteConfirm(true)}
                            >
                                Delete ({selectedIds.size})
                            </Button>
                        </div>
                    </div>
                )}

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto bg-background-full p-4 sm:p-5">
                    {error ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-10 text-center">
                            <span className="flex size-11 items-center justify-center rounded-full bg-notification-error-background text-notification-error-foreground">
                                <RiErrorWarningLine className="size-5" aria-hidden />
                            </span>
                            <div className="flex flex-col gap-1">
                                <h3 className="text-body-medium text-text-primary">
                                    Failed to load floor orders
                                </h3>
                                <p className="text-body-2-regular text-text-secondary">{error}</p>
                            </div>
                            <Button
                                type="button"
                                size="small"
                                leadingIcon={RiRefreshLine}
                                onClick={() => void loadOrders('manual')}
                            >
                                Retry
                            </Button>
                        </div>
                    ) : loading && orders.length === 0 ? (
                        <div className="flex flex-col gap-4" aria-busy="true">
                            {[1, 2].map((i) => (
                                <div
                                    key={i}
                                    className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-4"
                                >
                                    <Skeleton className="h-6 w-48" />
                                    <Skeleton className="h-20 w-full" />
                                </div>
                            ))}
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-10 text-center">
                            <span className="flex size-11 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-secondary">
                                {statusFilter === 'COMPLETED' ? (
                                    <RiHistoryLine className="size-5" aria-hidden />
                                ) : (
                                    <RiFileList3Line className="size-5" aria-hidden />
                                )}
                            </span>
                            <div className="flex max-w-md flex-col gap-1">
                                <h3 className="text-body-medium text-text-primary">
                                    {statusFilter === 'PENDING'
                                        ? 'No pending floor requests'
                                        : statusFilter === 'ORDERED'
                                          ? 'No orders awaiting arrival'
                                          : statusFilter === 'COMPLETED'
                                            ? 'No completed arrival history yet'
                                            : 'No matching floor orders'}
                                </h3>
                                <p className="text-body-2-regular text-text-secondary">
                                    {statusFilter === 'COMPLETED'
                                        ? 'Marked arrivals and delivery notes appear here.'
                                        : 'Requests from Quick Order or added here appear grouped by vendor.'}
                                </p>
                            </div>
                            {statusFilter !== 'COMPLETED' && (
                                <Button
                                    type="button"
                                    size="small"
                                    leadingIcon={RiAddLine}
                                    onClick={() => setShowAddModal(true)}
                                >
                                    Add item
                                </Button>
                            )}
                        </div>
                    ) : (
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={statusFilter}
                                initial={
                                    reduceMotion
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 0.99, filter: 'blur(2px)' }
                                }
                                animate={
                                    reduceMotion
                                        ? { opacity: 1, transition: { duration: 0.15 } }
                                        : {
                                              opacity: 1,
                                              scale: 1,
                                              filter: 'blur(0px)',
                                              transition: { duration: 0.2, ease: BOARDUI_EASE },
                                          }
                                }
                                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                                className={cx('flex flex-col gap-4 transform-gpu')}
                            >
                                {statusFilter === 'COMPLETED' ? (
                                    <FloorOrderHistoryTable
                                        orders={sortedHistoryOrders}
                                        canonicalVendorNames={vendors.map((v) => v.name)}
                                        selectedIds={selectedIds}
                                        onToggleSelect={toggleSelectOrder}
                                        onToggleSelectAllVisible={toggleSelectGroup}
                                        onInspect={setInspectedOrder}
                                        onDelete={setOrderToDelete}
                                    />
                                ) : (
                                    vendorGroups.map((group) => (
                                        <FloorOrderVendorCard
                                            key={group.vendorName}
                                            group={group}
                                            selectedIds={selectedIds}
                                            editingOrderId={editingOrderId}
                                            editQtyValue={editQtyValue}
                                            onToggleSelectGroup={toggleSelectGroup}
                                            onToggleSelectOrder={toggleSelectOrder}
                                            onStartEditQty={startEditingQty}
                                            onCancelEditQty={cancelEditingQty}
                                            onChangeEditQty={setEditQtyValue}
                                            onAdjustDraftQty={adjustDraftQty}
                                            onSaveQty={handleSaveQty}
                                            onInspectOrder={setInspectedOrder}
                                            onRequestCompleteOrders={setOrdersToComplete}
                                            onExportVendorPdf={handleExportVendorPdf}
                                            onWhatsAppShare={handleWhatsAppShare}
                                            onExportAndMarkOrdered={handleExportAndMarkOrdered}
                                            onMarkVendorOrdered={handleMarkVendorOrdered}
                                            onDeleteOrder={setOrderToDelete}
                                        />
                                    ))
                                )}
                            </motion.div>
                        </AnimatePresence>
                    )}
                </div>

                {/* Focused Add Item Modal */}
                <AddFloorOrderModal
                    isOpen={showAddModal}
                    isSubmitting={addingItem}
                    inventoryItems={inventoryItems}
                    vendorSuggestions={vendorSuggestions}
                    onClose={() => setShowAddModal(false)}
                    onSubmit={handleCreateOrder}
                />

                {/* Arrival Confirmation Modal */}
                <CompleteFloorOrderModal
                    orders={ordersToComplete}
                    isSubmitting={isCompleting}
                    onClose={() => setOrdersToComplete([])}
                    onConfirm={handleConfirmArrival}
                />

                {/* Full Order & History Detail Drawer */}
                <FloorOrderDetailDrawer
                    order={inspectedOrder}
                    vendorOptions={vendorSuggestions}
                    onUpdateVendor={async (target, nextVendor) => {
                        await handlePatchOrder(target, { vendor_name: nextVendor });
                        showToast(
                            `Updated "${target.item_name}" vendor to ${normalizeVendorName(nextVendor)}`,
                            'success',
                        );
                    }}
                    onClose={() => setInspectedOrder(null)}
                    onRequestComplete={(target) => setOrdersToComplete([target])}
                    onReopenToOrdered={(target) => void handleReopenToOrdered(target)}
                    onRequestDelete={setOrderToDelete}
                />

                {/* Delete Single Order Alert */}
                <AlertDialog
                    isOpen={Boolean(orderToDelete)}
                    onOpenChange={(open) => {
                        if (!open) setOrderToDelete(null);
                    }}
                    title="Remove floor order?"
                    description={`Remove "${orderToDelete?.item_name}" (Qty ${orderToDelete?.quantity}) from floor orders? Stock inventory will not be changed.`}
                    confirmLabel="Remove"
                    pendingLabel="Removing..."
                    onConfirm={confirmDeleteOrder}
                    onCancel={() => setOrderToDelete(null)}
                />

                {/* Bulk Delete Alert */}
                <AlertDialog
                    isOpen={showBulkDeleteConfirm}
                    onOpenChange={setShowBulkDeleteConfirm}
                    title={`Remove ${selectedIds.size} selected items?`}
                    description={`Remove ${selectedIds.size} selected floor order(s)? Stock inventory will not be changed.`}
                    confirmLabel={`Remove ${selectedIds.size}`}
                    pendingLabel="Removing..."
                    onConfirm={confirmBulkDelete}
                    onCancel={() => setShowBulkDeleteConfirm(false)}
                />
            </div>
        </DirectionProvider>
    );
};
