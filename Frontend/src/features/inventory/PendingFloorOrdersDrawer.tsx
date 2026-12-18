import React, { useState } from 'react';
import { RiFileCopyLine, RiWhatsappLine } from '@remixicon/react';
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
    itemImages?: Record<string, string>;
    standalone?: boolean;
    onClose?: () => void;
    onSendVendorWhatsApp: (vendorName: string, orders: FloorOrder[]) => void;
    onCopyVendorMessage?: (vendorName: string, orders: FloorOrder[]) => void;
    onOrderUpdated: (updated: FloorOrder) => void;
    onOrderDeleted: (orderId: string) => void;
}

/**
 * Resolves the clean Model / Part No. display label for pending rows,
 * falling back to item_name only when no model/size metadata exists.
 */
const resolvePendingModelLabel = (order: FloorOrder): string => {
    const modelAndSize = formatModelAndSize(order);
    return modelAndSize !== '-' ? modelAndSize : order.item_name;
};

export const PendingFloorOrdersDrawer: React.FC<PendingFloorOrdersDrawerProps> = ({
    totalPendingCount,
    vendorGroups,
    itemImages = {},
    standalone = false,
    onClose,
    onSendVendorWhatsApp,
    onCopyVendorMessage,
    onOrderUpdated,
    onOrderDeleted
}) => {
    const { showToast } = useToast();
    const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
    const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
    const [editQty, setEditQty] = useState<string>('1');
    const [deletingOrder, setDeletingOrder] = useState<FloorOrder | null>(null);
    const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(() => new Set());

    const markImageFailed = (url?: string) => {
        if (!url) return;
        setFailedImageUrls(prev => {
            if (prev.has(url)) return prev;
            const next = new Set(prev);
            next.add(url);
            return next;
        });
    };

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
     * Save quantity edits optimistically with rollback on error.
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
        const label = resolvePendingModelLabel(order);

        onOrderUpdated(optimisticOrder);
        cancelEditing();

        try {
            const saved = await updateFloorOrder(order._id, { quantity: parsedQty });
            if (saved) {
                onOrderUpdated(saved);
            }
            showToast(`Updated "${label}" qty to ${parsedQty}`, 'success');
        } catch (err) {
            onOrderUpdated(previousOrder);
            showToast(extractApiErrorMessage(err, 'Failed to update pending quantity'), 'error');
        }
    };

    const handleConfirmDelete = async () => {
        if (!deletingOrder) return;
        const target = deletingOrder;
        const label = resolvePendingModelLabel(target);
        try {
            setBusyOrderId(target._id);
            await deleteFloorOrder(target._id);
            onOrderDeleted(target._id);
            showToast(`Removed "${label}" from pending orders`, 'success');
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

    const listBody =
        vendorGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-8 text-center">
                <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted">
                    No pending floor requests right now.
                </p>
            </div>
        ) : (
            <div
                className={
                    standalone
                        ? 'space-y-3'
                        : 'space-y-2.5 max-h-[42dvh] overflow-y-auto pr-0.5'
                }
            >
                {vendorGroups.map(group => (
                    <section
                        key={group.vendorName}
                        className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card overflow-hidden shadow-2xs"
                    >
                        {/* Clean Vendor Header */}
                        <div className="px-3.5 py-2.5 bg-slate-50/90 dark:bg-dark-bg/70 border-b border-slate-200/70 dark:border-dark-border flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center font-black text-xs shrink-0">
                                    {group.vendorName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-900 dark:text-dark-text truncate">
                                        {group.vendorName}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted tabular-nums">
                                        {group.orders.length}{' '}
                                        {group.orders.length === 1 ? 'item' : 'items'} · Qty{' '}
                                        {group.totalQty}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {onCopyVendorMessage && (
                                    <button
                                        type="button"
                                        onClick={() => onCopyVendorMessage(group.vendorName, group.orders)}
                                        aria-label={`Copy WhatsApp order message for ${group.vendorName}`}
                                        title="Copy order text"
                                        className="w-8 h-8 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover inline-flex items-center justify-center active:scale-95 transition-all"
                                    >
                                        <RiFileCopyLine className="w-4 h-4" aria-hidden />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onSendVendorWhatsApp(group.vendorName, group.orders)}
                                    className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/60 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                                >
                                    <RiWhatsappLine className="w-3.5 h-3.5" aria-hidden />
                                    <span>WhatsApp</span>
                                </button>
                            </div>
                        </div>

                        {/* Model-Only Pending Item Rows with Thumbnails */}
                        <div className="divide-y divide-slate-100 dark:divide-dark-border">
                            {group.orders.map(ord => {
                                const isEditing = editingOrderId === ord._id;
                                const isBusy = busyOrderId === ord._id;
                                const draftQtyNumber = Math.max(1, parseInt(editQty, 10) || 1);
                                const modelLabel = resolvePendingModelLabel(ord);
                                const imageUrl = ord.inventory_item_id
                                    ? itemImages[ord.inventory_item_id]
                                    : undefined;

                                return (
                                    <div
                                        key={ord._id}
                                        className="px-3 py-2.5 flex items-center justify-between gap-2.5"
                                    >
                                        <div className="w-16 h-11 rounded-xl bg-white border border-slate-200/80 dark:border-slate-700/80 overflow-hidden flex items-center justify-center p-0.5 shrink-0">
                                            {imageUrl && !failedImageUrls.has(imageUrl) ? (
                                                <img
                                                    src={imageUrl}
                                                    alt={modelLabel}
                                                    loading="lazy"
                                                    decoding="async"
                                                    onError={() => markImageFailed(imageUrl)}
                                                    className="w-full h-full object-contain"
                                                />
                                            ) : (
                                                <Icons.Inventory className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="text-xs sm:text-sm font-black tracking-tight text-slate-900 dark:text-dark-text truncate">
                                                {modelLabel}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                                {ord.requested_by && (
                                                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 truncate">
                                                        By {ord.requested_by}
                                                    </span>
                                                )}
                                                {ord.notes && (
                                                    <span className="text-xs font-semibold text-amber-600 dark:text-amber-300 truncate">
                                                        {ord.notes}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {isEditing ? (
                                            <form
                                                onSubmit={e => saveQtyEdit(e, ord)}
                                                className="flex items-center gap-1 shrink-0"
                                            >
                                                <div className="inline-flex items-center rounded-xl border border-blue-400/70 dark:border-blue-600 bg-slate-50 dark:bg-dark-bg p-0.5">
                                                    <button
                                                        type="button"
                                                        disabled={draftQtyNumber <= 1}
                                                        onClick={() => adjustDraftQty(-1)}
                                                        aria-label={`Decrease quantity for ${modelLabel}`}
                                                        className="w-6 h-7 rounded-lg flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-dark-card disabled:opacity-35"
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
                                                        aria-label={`Edit quantity for ${modelLabel}`}
                                                        className="w-9 h-7 text-center font-black text-xs text-slate-900 dark:text-dark-text bg-transparent focus:outline-none tabular-nums appearance-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => adjustDraftQty(1)}
                                                        aria-label={`Increase quantity for ${modelLabel}`}
                                                        className="w-6 h-7 rounded-lg flex items-center justify-center font-black text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-dark-card"
                                                    >
                                                        +
                                                    </button>
                                                </div>

                                                <button
                                                    type="submit"
                                                    aria-label={`Save quantity for ${modelLabel}`}
                                                    className="w-7 h-8 rounded-xl bg-primary hover:bg-primary-hover text-white flex items-center justify-center active:scale-95"
                                                >
                                                    <Icons.Check className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={cancelEditing}
                                                    aria-label="Cancel edit"
                                                    className="w-7 h-8 rounded-xl border border-slate-200 dark:border-dark-border text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center"
                                                >
                                                    <Icons.X className="w-3.5 h-3.5" />
                                                </button>
                                            </form>
                                        ) : (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => startEditingQty(ord)}
                                                    title="Edit quantity"
                                                    aria-label={`Edit quantity for ${modelLabel}`}
                                                    className="h-8 px-2 rounded-xl bg-slate-100 dark:bg-dark-bg hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-dark-border text-xs font-extrabold tabular-nums text-slate-900 dark:text-dark-text inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                                >
                                                    <span>Qty {ord.quantity}</span>
                                                    <Icons.Edit className="w-3 h-3 text-primary dark:text-blue-400" />
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => setDeletingOrder(ord)}
                                                    title="Remove pending order"
                                                    aria-label={`Delete ${modelLabel}`}
                                                    className="w-7 h-8 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center transition-colors disabled:opacity-50"
                                                >
                                                    <Icons.Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                ))}
            </div>
        );

    return (
        <>
            {standalone ? (
                listBody
            ) : (
                <section className="bg-slate-50/90 dark:bg-dark-bg rounded-2xl border border-slate-200 dark:border-dark-border p-3 sm:p-3.5 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-dark-text">
                                Pending Orders ({totalPendingCount})
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                                Tap Qty to adjust, remove items, or Share vendor PDF
                            </p>
                        </div>
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-white dark:hover:bg-dark-hover shrink-0"
                                aria-label="Close pending section"
                            >
                                <Icons.X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                    {listBody}
                </section>
            )}

            <ConfirmDialog
                isOpen={Boolean(deletingOrder)}
                title="Remove Pending Order"
                message={
                    deletingOrder
                        ? `Remove "${resolvePendingModelLabel(deletingOrder)}" (Qty ${deletingOrder.quantity}) from pending floor orders?`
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
