import React, { useState } from 'react';
import { Icons } from '../../components/Icons';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
    FloorOrder,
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
    const [editQty, setEditQty] = useState<string>('1');
    const [deletingOrder, setDeletingOrder] = useState<FloorOrder | null>(null);

    const startEditingQty = (order: FloorOrder) => {
        setEditingOrderId(order._id);
        setEditQty(String(order.quantity || 1));
    };

    const cancelEditing = () => {
        setEditingOrderId(null);
        setEditQty('1');
    };

    const adjustDraftQty = (delta: number) => {
        setEditQty(prev => {
            const current = Math.max(1, parseInt(prev, 10) || 1);
            return String(Math.max(1, current + delta));
        });
    };

    /**
     * Save only quantity edits with immediate optimistic state reflection (0ms UI feedback)
     * and automatic rollback if the server request fails.
     */
    const saveQtyEdit = async (e: React.FormEvent, order: FloorOrder) => {
        e.preventDefault();
        const parsedQty = parseInt(editQty, 10);
        if (!Number.isFinite(parsedQty) || parsedQty < 1) {
            showToast('Quantity must be at least 1', 'error');
            return;
        }

        if (parsedQty === order.quantity) {
            cancelEditing();
            return;
        }

        const previousOrder = order;
        const optimisticOrder: FloorOrder = { ...order, quantity: parsedQty };

        // Reflect the updated QTY immediately before the network call completes.
        onOrderUpdated(optimisticOrder);
        cancelEditing();

        try {
            const saved = await updateFloorOrder(order._id, { quantity: parsedQty });
            if (saved) {
                onOrderUpdated(saved);
            }
            showToast(`Updated "${order.item_name}" qty to ${parsedQty}`, 'success');
        } catch (err) {
            onOrderUpdated(previousOrder);
            showToast(extractApiErrorMessage(err, 'Failed to update pending quantity'), 'error');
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
                            Click Edit to adjust Qty, remove items, or Share vendor PDF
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
                                        const isEditing = editingOrderId === ord._id;
                                        const isBusy = busyOrderId === ord._id;
                                        const draftQtyNumber = Math.max(1, parseInt(editQty, 10) || 1);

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

                                                {isEditing ? (
                                                    <form
                                                        onSubmit={e => saveQtyEdit(e, ord)}
                                                        className="flex items-center gap-1.5 shrink-0"
                                                    >
                                                        <div className="inline-flex items-center rounded-lg border border-blue-300 dark:border-blue-700 bg-slate-50 dark:bg-dark-bg overflow-hidden">
                                                            <button
                                                                type="button"
                                                                disabled={draftQtyNumber <= 1}
                                                                onClick={() => adjustDraftQty(-1)}
                                                                aria-label={`Decrease quantity for ${ord.item_name}`}
                                                                className="w-7 h-7 flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-dark-hover disabled:opacity-35"
                                                            >
                                                                −
                                                            </button>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                required
                                                                autoFocus
                                                                value={editQty}
                                                                onChange={e => setEditQty(e.target.value)}
                                                                aria-label={`Edit quantity for ${ord.item_name}`}
                                                                className="w-11 h-7 text-center font-black text-slate-900 dark:text-dark-text bg-transparent focus:outline-none tabular-nums appearance-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => adjustDraftQty(1)}
                                                                aria-label={`Increase quantity for ${ord.item_name}`}
                                                                className="w-7 h-7 flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-dark-hover"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={cancelEditing}
                                                            className="h-7 px-2 rounded-lg border border-slate-200 dark:border-dark-border text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="submit"
                                                            className="h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold"
                                                        >
                                                            Save
                                                        </button>
                                                    </form>
                                                ) : (
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border font-black text-slate-800 dark:text-dark-text tabular-nums">
                                                            Qty: {ord.quantity}
                                                        </span>

                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => startEditingQty(ord)}
                                                            title="Edit quantity"
                                                            aria-label={`Edit quantity for ${ord.item_name}`}
                                                            className="px-2 py-1 rounded-lg text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 border border-blue-200/80 dark:border-blue-900/60 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                                        >
                                                            <Icons.Edit className="w-3 h-3" />
                                                            <span>Edit</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => setDeletingOrder(ord)}
                                                            title="Remove pending order"
                                                            aria-label={`Delete ${ord.item_name}`}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
                                                        >
                                                            <Icons.Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                )}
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
