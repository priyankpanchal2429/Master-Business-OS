import React from 'react';
import {
    RiAddLine,
    RiCheckDoubleLine,
    RiCheckLine,
    RiDeleteBin6Line,
    RiDownload2Line,
    RiEditLine,
    RiEyeLine,
    RiPrinterLine,
    RiSubtractLine,
    RiWhatsappLine,
} from '@remixicon/react';
import { Focusable } from 'react-aria-components';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { InputBase } from '@/components/base/input/input';
import {
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from '@/components/base/table/table';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { cx } from '@/utils/cx';
import {
    formatFloorOrderTimestamp,
    formatModelAndSize,
    getEffectiveReceivedQty,
    normalizeVendorName,
    type FloorOrder,
    type VendorOrderGroup,
} from '../floorOrder.service';
import { FloorOrderStatusChip } from './FloorOrderStatusChip';

interface FloorOrderVendorCardProps {
    group: VendorOrderGroup;
    selectedIds: ReadonlySet<string>;
    editingOrderId: string | null;
    editQtyValue: string;
    onToggleSelectGroup: (orders: FloorOrder[]) => void;
    onToggleSelectOrder: (id: string) => void;
    onStartEditQty: (order: FloorOrder) => void;
    onCancelEditQty: () => void;
    onChangeEditQty: (nextValue: string) => void;
    onAdjustDraftQty: (delta: number) => void;
    onSaveQty: (order: FloorOrder) => Promise<void>;
    onInspectOrder: (order: FloorOrder) => void;
    onRequestCompleteOrders: (orders: FloorOrder[]) => void;
    onExportVendorPdf: (vendorName: string, orders: FloorOrder[]) => void;
    onWhatsAppShare: (vendorName: string, orders: FloorOrder[]) => Promise<void>;
    onExportAndMarkOrdered: (vendorName: string, orders: FloorOrder[]) => Promise<void>;
    onMarkVendorOrdered: (vendorName: string) => Promise<void>;
    onDeleteOrder: (order: FloorOrder) => void;
}

/**
 * Vendor-grouped Floor Order card used across Pending, Ordered, and All tabs with
 * PO export, WhatsApp sharing, inline qty editing, and Arrival completion triggers.
 */
export const FloorOrderVendorCard: React.FC<FloorOrderVendorCardProps> = ({
    group,
    selectedIds,
    editingOrderId,
    editQtyValue,
    onToggleSelectGroup,
    onToggleSelectOrder,
    onStartEditQty,
    onCancelEditQty,
    onChangeEditQty,
    onAdjustDraftQty,
    onSaveQty,
    onInspectOrder,
    onRequestCompleteOrders,
    onExportVendorPdf,
    onWhatsAppShare,
    onExportAndMarkOrdered,
    onMarkVendorOrdered,
    onDeleteOrder,
}) => {
    const activeOrders = group.orders.filter((o) => o.status !== 'COMPLETED');
    const orderedOnly = group.orders.filter((o) => o.status === 'ORDERED');
    const completableBatch = orderedOnly.length > 0 ? orderedOnly : activeOrders;
    const allChecked = group.orders.length > 0 && group.orders.every((o) => selectedIds.has(o._id));
    const someChecked = group.orders.some((o) => selectedIds.has(o._id)) && !allChecked;

    return (
        <section className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
            {/* Vendor Group Header */}
            <div className="flex flex-col justify-between gap-3 border-b border-separator-border bg-background-secondary-default px-5 py-3.5 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-xl bg-accent-50 text-body-medium text-accent-600">
                        {group.vendorName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                            <h4 className="text-body-medium text-text-primary">{group.vendorName}</h4>
                            {group.vendorName === 'Unassigned Vendor' && (
                                <Chip variant="caption" color="yellow">
                                    Unassigned
                                </Chip>
                            )}
                        </div>
                        <p className="text-caption-1-regular text-text-secondary tabular-nums">
                            {group.orders.length} {group.orders.length === 1 ? 'item' : 'items'} · Total Qty:{' '}
                            {group.totalQty}
                            {group.pendingCount > 0 ? ` · ${group.pendingCount} pending` : ''}
                            {group.orderedCount > 0 ? ` · ${group.orderedCount} ordered` : ''}
                            {group.completedCount > 0 ? ` · ${group.completedCount} arrived` : ''}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        leadingIcon={RiDownload2Line}
                        onClick={() => onExportVendorPdf(group.vendorName, group.orders)}
                    >
                        Export A4 PDF
                    </Button>
                    <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        leadingIcon={RiWhatsappLine}
                        onClick={() => void onWhatsAppShare(group.vendorName, group.orders)}
                    >
                        WhatsApp
                    </Button>
                    {group.pendingCount > 0 && (
                        <>
                            <Button
                                type="button"
                                size="small"
                                variant="secondary"
                                leadingIcon={RiPrinterLine}
                                onClick={() =>
                                    void onExportAndMarkOrdered(group.vendorName, group.orders)
                                }
                            >
                                PDF + Mark Ordered
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant={completableBatch.length > 0 && group.orderedCount > 0 ? 'secondary' : 'primary'}
                                leadingIcon={RiCheckLine}
                                onClick={() => void onMarkVendorOrdered(group.vendorName)}
                            >
                                Mark Ordered
                            </Button>
                        </>
                    )}
                    {completableBatch.length > 0 && (
                        <Button
                            type="button"
                            size="small"
                            variant={group.orderedCount > 0 || group.pendingCount === 0 ? 'primary' : 'secondary'}
                            leadingIcon={RiCheckDoubleLine}
                            onClick={() => onRequestCompleteOrders(completableBatch)}
                        >
                            {orderedOnly.length > 1
                                ? `Mark ${orderedOnly.length} Arrived`
                                : 'Mark Arrived'}
                        </Button>
                    )}
                </div>
            </div>

            {/* Editable & Inspectable Order Lines */}
            <Table
                aria-label={`Floor orders for ${group.vendorName}`}
                size="sm"
                selectionMode="none"
                onRowAction={(key) => {
                    const target = group.orders.find((o) => o._id === String(key));
                    if (target && editingOrderId !== target._id) {
                        onInspectOrder(target);
                    }
                }}
            >
                <TableHeader>
                    <TableColumn id="select" className="w-10">
                        <Checkbox
                            slot={null}
                            aria-label={`Select all orders for ${group.vendorName}`}
                            isSelected={allChecked}
                            isIndeterminate={someChecked}
                            onChange={() => onToggleSelectGroup(group.orders)}
                            size="sm"
                        />
                    </TableColumn>
                    <TableColumn id="item" isRowHeader>Item name</TableColumn>
                    <TableColumn id="spec">Model / size</TableColumn>
                    <TableColumn id="vendor">Vendor</TableColumn>
                    <TableColumn id="qty" className="text-center">Qty</TableColumn>
                    <TableColumn id="notes">Notes</TableColumn>
                    <TableColumn id="status">Status</TableColumn>
                    <TableColumn id="actions" className="text-end">Actions</TableColumn>
                </TableHeader>
                <TableBody>
                    {group.orders.map((order) => {
                        const isSelected = selectedIds.has(order._id);
                        const isEditingQty = editingOrderId === order._id;
                        const draftQtyNumber = Math.max(1, parseInt(editQtyValue, 10) || 1);
                        const isCompleted = order.status === 'COMPLETED';
                        const receivedQty = getEffectiveReceivedQty(order);

                        return (
                            <TableRow
                                key={order._id}
                                id={order._id}
                                className={cx(
                                    'cursor-pointer transition-colors duration-150',
                                    isSelected && 'bg-background-secondary-default',
                                )}
                            >
                                <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                                    <Checkbox
                                        slot={null}
                                        aria-label={`Select ${order.item_name}`}
                                        isSelected={isSelected}
                                        onChange={() => onToggleSelectOrder(order._id)}
                                        size="sm"
                                    />
                                </TableCell>

                                <TableCell>
                                    <div className="flex flex-col">
                                        <span className="text-body-medium text-text-primary">
                                            {order.item_name}
                                        </span>
                                        <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                                            {isCompleted && order.completed_at
                                                ? `Arrived ${formatFloorOrderTimestamp(order.completed_at)}`
                                                : `Requested ${formatFloorOrderTimestamp(order.createdAt)}`}
                                        </span>
                                    </div>
                                </TableCell>

                                <TableCell>
                                    <span className="text-caption-1-medium text-text-secondary">
                                        {formatModelAndSize(order)}
                                    </span>
                                </TableCell>

                                <TableCell>
                                    <span className="text-caption-1-medium text-text-primary">
                                        {normalizeVendorName(order.vendor_name)}
                                    </span>
                                </TableCell>

                                <TableCell onClick={(e) => isEditingQty && e.stopPropagation()}>
                                    {isEditingQty ? (
                                        <div className="flex items-center justify-center gap-1">
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="secondary"
                                                iconOnly
                                                leadingIcon={RiSubtractLine}
                                                disabled={draftQtyNumber <= 1}
                                                aria-label="Decrease order quantity"
                                                onClick={() => onAdjustDraftQty(-1)}
                                            />
                                            <InputBase
                                                size="small"
                                                type="number"
                                                min={1}
                                                autoFocus
                                                value={editQtyValue}
                                                onChange={(e) => onChangeEditQty(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        void onSaveQty(order);
                                                    } else if (e.key === 'Escape') {
                                                        onCancelEditQty();
                                                    }
                                                }}
                                                aria-label={`Edit quantity for ${order.item_name}`}
                                                fieldClassName="w-16"
                                                className="text-center tabular-nums"
                                            />
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="secondary"
                                                iconOnly
                                                leadingIcon={RiAddLine}
                                                aria-label="Increase order quantity"
                                                onClick={() => onAdjustDraftQty(1)}
                                            />
                                            <Button
                                                type="button"
                                                size="xs"
                                                onClick={() => void onSaveQty(order)}
                                            >
                                                Save
                                            </Button>
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="ghost"
                                                onClick={onCancelEditQty}
                                            >
                                                Cancel
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="flex justify-center">
                                            <Chip variant="caption" color="neutral" className="tabular-nums">
                                                {isCompleted && receivedQty !== order.quantity
                                                    ? `${receivedQty} / ${order.quantity}`
                                                    : `Qty: ${order.quantity}`}
                                            </Chip>
                                        </div>
                                    )}
                                </TableCell>

                                <TableCell>
                                    <span className="line-clamp-1 max-w-[180px] text-caption-1-regular text-text-secondary">
                                        {order.completion_notes || order.notes || '—'}
                                    </span>
                                </TableCell>

                                <TableCell>
                                    <FloorOrderStatusChip status={order.status} />
                                </TableCell>

                                <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                                    <div className="inline-flex items-center justify-end gap-1">
                                        {!isCompleted && !isEditingQty && (
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="secondary"
                                                leadingIcon={RiCheckDoubleLine}
                                                onClick={() => onRequestCompleteOrders([order])}
                                            >
                                                Arrived
                                            </Button>
                                        )}
                                        {order.status === 'PENDING' && !isEditingQty && (
                                            <TooltipTrigger delay={200}>
                                                <Focusable>
                                                    <Button
                                                        type="button"
                                                        size="xs"
                                                        variant="ghost"
                                                        iconOnly
                                                        leadingIcon={RiEditLine}
                                                        aria-label={`Edit quantity for ${order.item_name}`}
                                                        onClick={() => onStartEditQty(order)}
                                                    />
                                                </Focusable>
                                                <Tooltip size="sm">Edit quantity</Tooltip>
                                            </TooltipTrigger>
                                        )}
                                        <TooltipTrigger delay={200}>
                                            <Focusable>
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    variant="ghost"
                                                    iconOnly
                                                    leadingIcon={RiEyeLine}
                                                    aria-label={`View details for ${order.item_name}`}
                                                    onClick={() => onInspectOrder(order)}
                                                />
                                            </Focusable>
                                            <Tooltip size="sm">View details</Tooltip>
                                        </TooltipTrigger>
                                        <TooltipTrigger delay={200}>
                                            <Focusable>
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    variant="ghost"
                                                    iconOnly
                                                    leadingIcon={RiDeleteBin6Line}
                                                    aria-label={`Remove ${order.item_name}`}
                                                    onClick={() => onDeleteOrder(order)}
                                                />
                                            </Focusable>
                                            <Tooltip size="sm">Remove</Tooltip>
                                        </TooltipTrigger>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </section>
    );
};
