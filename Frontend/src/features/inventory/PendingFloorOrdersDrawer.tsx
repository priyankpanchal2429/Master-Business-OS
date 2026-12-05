import React, { useState } from 'react';
import { Icons } from '../../components/Icons';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
    FloorOrder,
    FloorOrderUpdateInput,
    VendorOrderGroup,
    deleteFloorOrder,
    extractApiErrorMessage,
    formatModelAndSize,
    updateFloorOrder
} from './floorOrder.service';

interface PendingFloorOrdersDrawerProps {
    totalPendingCount: number;
    vendorGroups: VendorOrderGroup[];
    onClose: () => void;
    onShareVendorPdf: (vendorName: string, orders: FloorOrder[]) => void;
    onOrderUpdated: (updated: FloorOrder) => void;
    onOrderDeleted: (orderId: string) => void;
}

interface OrderEditDraft {
    item_name: string;
    model_number: string;
    size: string;
    vendor_name: string;
    quantity: string;
    notes: string;
}

export const PendingFloorOrdersDrawer: React.FC<PendingFloorOrdersDrawerProps> = ({
    totalPendingCount,
    vendorGroups,
    onClose,
    onShareVendorPdf,
    onOrderUpdated,
    onOrderDeleted
}) => {
    const { showToast } = useToast();
    const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
    const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
    const [editDraft, setEditDraft] = useState<OrderEditDraft | null>(null);
    const [deletingOrder, setDeletingOrder] = useState<FloorOrder | null>(null);

    const handlePatch = async (orderId: string, updates: FloorOrderUpdateInput, toastMsg?: string) => {
        try {
            setBusyOrderId(orderId);
            const saved = await updateFloorOrder(orderId, updates);
            onOrderUpdated(saved);
            if (toastMsg) {
                showToast(toastMsg, 'success');
            }
            return true;
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to update pending order'), 'error');
            return false;
        } finally {
            setBusyOrderId(null);
        }
    };

    const startEditing = (order: FloorOrder) => {
        setEditingOrderId(order._id);
        setEditDraft({
            item_name: order.item_name || '',
            model_number: order.model_number || '',
            size: order.size || '',
            vendor_name: order.vendor_name || '',
            quantity: String(order.quantity || 1),
            notes: order.notes || ''
        });
    };

    const cancelEditing = () => {
        setEditingOrderId(null);
        setEditDraft(null);
    };

    const saveEditForm = async (e: React.FormEvent, orderId: string) => {
        e.preventDefault();
        if (!editDraft) return;

        const cleanName = editDraft.item_name.trim();
        if (!cleanName) {
            showToast('Item name cannot be empty', 'error');
            return;
        }

        const parsedQty = parseInt(editDraft.quantity, 10);
        if (!Number.isFinite(parsedQty) || parsedQty < 1) {
            showToast('Quantity must be at least 1', 'error');
            return;
        }

        const ok = await handlePatch(
            orderId,
            {
                item_name: cleanName,
                model_number: editDraft.model_number.trim(),
                size: editDraft.size.trim(),
                vendor_name: editDraft.vendor_name.trim(),
                quantity: parsedQty,
                notes: editDraft.notes.trim()
            },
            'Pending order updated'
        );

        if (ok) {
            cancelEditing();
        }
    };

    const handleConfirmDelete = async () => {
        if (!deletingOrder) return;
        const target = deletingOrder;
        try {
            setBusyOrderId(target._id);
            await deleteFloorOrder(target._id);
            onOrderDeleted(target._id);
            showToast(`Removed "${target.item_name}" from pending orders`, 'success');
            if (editingOrderId === target._id) {
                cancelEditing();
            }
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to remove pending order'), 'error');
        } finally {
            setBusyOrderId(null);
            setDeletingOrder(null);
        }
    };

    return (
        <>
            <section className="bg-amber-50/60 dark:bg-dark-bg rounded-2xl border border-amber-200 dark:border-amber-800/50 p-3 sm:p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-dark-text">
                            Pending Orders ({totalPendingCount})
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                            Adjust Qty, Edit item details, or Share vendor PDF even after sending to office
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-white dark:hover:bg-dark-hover shrink-0"
                        aria-label="Close pending section"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                {vendorGroups.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-dark-muted py-1">
                        No pending floor orders right now.
                    </p>
                ) : (
                    <div className="space-y-2.5 max-h-[42dvh] overflow-y-auto pr-0.5">
                        {vendorGroups.map(group => (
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
                                        onClick={() => onShareVendorPdf(group.vendorName, group.orders)}
                                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" />
                                        <span>Share PDF</span>
                                    </button>
                                </div>

                                <div className="divide-y divide-slate-100 dark:divide-dark-border">
                                    {group.orders.map(ord => {
                                        const isEditing = editingOrderId === ord._id && editDraft !== null;
                                        const isBusy = busyOrderId === ord._id;

                                        if (isEditing && editDraft) {
                                            return (
                                                <form
                                                    key={ord._id}
                                                    onSubmit={e => saveEditForm(e, ord._id)}
                                                    className="py-2.5 space-y-2"
                                                >
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        <input
                                                            type="text"
                                                            required
                                                            value={editDraft.item_name}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev
                                                                        ? { ...prev, item_name: e.target.value }
                                                                        : prev
                                                                )
                                                            }
                                                            placeholder="Item Name *"
                                                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editDraft.vendor_name}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev
                                                                        ? { ...prev, vendor_name: e.target.value }
                                                                        : prev
                                                                )
                                                            }
                                                            placeholder="Vendor / Supplier"
                                                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-3 gap-2">
                                                        <input
                                                            type="text"
                                                            value={editDraft.model_number}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev
                                                                        ? { ...prev, model_number: e.target.value }
                                                                        : prev
                                                                )
                                                            }
                                                            placeholder="Model"
                                                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editDraft.size}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev ? { ...prev, size: e.target.value } : prev
                                                                )
                                                            }
                                                            placeholder="Size"
                                                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            required
                                                            value={editDraft.quantity}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev ? { ...prev, quantity: e.target.value } : prev
                                                                )
                                                            }
                                                            placeholder="Qty *"
                                                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-black text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="text"
                                                            value={editDraft.notes}
                                                            onChange={e =>
                                                                setEditDraft(prev =>
                                                                    prev ? { ...prev, notes: e.target.value } : prev
                                                                )
                                                            }
                                                            placeholder="Notes (urgent, machine, etc.)"
                                                            className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={cancelEditing}
                                                            disabled={isBusy}
                                                            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-600 dark:text-slate-300"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="submit"
                                                            disabled={isBusy}
                                                            className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-50"
                                                        >
                                                            {isBusy ? 'Saving...' : 'Save'}
                                                        </button>
                                                    </div>
                                                </form>
                                            );
                                        }

                                        return (
                                            <div
                                                key={ord._id}
                                                className="py-2 flex items-center justify-between gap-2 text-xs"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                                        {ord.item_name}
                                                    </div>
                                                    {formatModelAndSize(ord) !== '-' && (
                                                        <div className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                                                            {formatModelAndSize(ord)}
                                                        </div>
                                                    )}
                                                    {ord.notes && (
                                                        <div className="text-[11px] text-amber-700 dark:text-amber-300 truncate">
                                                            Note: {ord.notes}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg overflow-hidden">
                                                        <button
                                                            type="button"
                                                            disabled={isBusy || ord.quantity <= 1}
                                                            onClick={() =>
                                                                handlePatch(ord._id, {
                                                                    quantity: Math.max(1, ord.quantity - 1)
                                                                })
                                                            }
                                                            aria-label={`Decrease quantity for ${ord.item_name}`}
                                                            className="w-7 h-7 flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-dark-hover disabled:opacity-35"
                                                        >
                                                            −
                                                        </button>
                                                        <span className="px-2 font-black text-slate-900 dark:text-dark-text tabular-nums">
                                                            {ord.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handlePatch(ord._id, {
                                                                    quantity: ord.quantity + 1
                                                                })
                                                            }
                                                            aria-label={`Increase quantity for ${ord.item_name}`}
                                                            className="w-7 h-7 flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-dark-hover disabled:opacity-35"
                                                        >
                                                            +
                                                        </button>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => startEditing(ord)}
                                                        title="Edit pending order"
                                                        aria-label={`Edit ${ord.item_name}`}
                                                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                                                    >
                                                        <Icons.Edit className="w-3.5 h-3.5" />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => setDeletingOrder(ord)}
                                                        title="Remove pending order"
                                                        aria-label={`Delete ${ord.item_name}`}
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                                    >
                                                        <Icons.Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <ConfirmDialog
                isOpen={Boolean(deletingOrder)}
                title="Remove Pending Order"
                message={
                    deletingOrder
                        ? `Remove "${deletingOrder.item_name}" (Qty ${deletingOrder.quantity}) from pending floor orders?`
                        : ''
                }
                confirmLabel="Remove"
                variant="danger"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingOrder(null)}
            />
        </>
    );
};
