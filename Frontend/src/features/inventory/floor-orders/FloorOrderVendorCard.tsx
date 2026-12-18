import React from 'react';
import {
    RiAddLine,
    RiArrowDownSLine,
    RiCheckDoubleLine,
    RiCheckLine,
    RiCloseLine,
    RiDeleteBin6Line,
    RiDownload2Line,
    RiEditLine,
    RiEyeLine,
    RiFilePdfLine,
    RiMore2Fill,
    RiPrinterLine,
    RiSubtractLine,
    RiWhatsappLine,
} from '@remixicon/react';
import { Focusable } from 'react-aria-components';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import {
    Dropdown,
    DropdownDivider,
    DropdownGroup,
    DropdownItem,
    DropdownPopover,
    DropdownTrigger,
} from '@/components/base/dropdown/dropdown';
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
    type FloorOrder,
    type VendorOrderGroup,
} from '../floorOrder.service';
import { FloorOrderStatusChip } from './FloorOrderStatusChip';
import { sanitizeRequesterLabel } from '../floorOrderRequester';

const COMPACT_MENU_POPOVER_CLASS = 'rounded-xl p-1.5';
const COMPACT_MENU_ITEM_CLASS = 'rounded-lg px-2 py-1.5 text-caption-1-medium';
const COMPACT_MENU_DIVIDER_CLASS = 'mx-0 my-0.5';
const WHATSAPP_BUTTON_CLASS = [
    'border-emerald-200 bg-emerald-50 text-emerald-700',
    'hover:border-emerald-300 hover:bg-emerald-100',
    'active:border-emerald-400 active:bg-emerald-200/70',
    'dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300',
    'dark:hover:border-emerald-700 dark:hover:bg-emerald-950/60',
    'dark:active:border-emerald-600 dark:active:bg-emerald-950/80',
].join(' ');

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
 * Compact, minimal BoardUI vendor card with unified PDF menu, single-stage header CTA,
 * click-to-edit quantity stepper, and quiet row dropdown actions.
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
    const allChecked =
        group.orders.length > 0 && group.orders.every((o) => selectedIds.has(o._id));
    const someChecked =
        group.orders.some((o) => selectedIds.has(o._id)) && !allChecked;

    const metaParts = [
        `${group.orders.length} ${group.orders.length === 1 ? 'item' : 'items'}`,
        `${group.totalQty} qty`,
        group.pendingCount > 0 ? `${group.pendingCount} pending` : null,
        group.orderedCount > 0 ? `${group.orderedCount} ordered` : null,
    ].filter(Boolean);

    return (
        <section className="overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default shadow-2xs">
            {/* Compact Vendor Group Header */}
            <div className="flex flex-col justify-between gap-3 border-b border-separator-border bg-background-secondary-default px-4 py-3 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-body-medium text-accent-600">
                        {group.vendorName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex min-w-0 flex-col">
                        <div className="flex items-center gap-2">
                            <h4 className="truncate text-body-medium text-text-primary">
                                {group.vendorName}
                            </h4>
                            {group.vendorName === 'Unassigned Vendor' && (
                                <Chip variant="caption" color="yellow">
                                    Unassigned
                                </Chip>
                            )}
                        </div>
                        <p className="text-caption-1-regular text-text-secondary tabular-nums">
                            {metaParts.join(' · ')}
                        </p>
                    </div>
                </div>

                {/* Max 3 quiet/focused controls */}
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        leadingIcon={RiWhatsappLine}
                        onClick={() => void onWhatsAppShare(group.vendorName, group.orders)}
                        className={WHATSAPP_BUTTON_CLASS}
                    >
                        WhatsApp
                    </Button>

                    <Dropdown>
                        <DropdownTrigger
                            aria-label={`PO PDF actions for ${group.vendorName}`}
                            className={cx(
                                'inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-body-medium text-text-primary shadow-xs',
                                'outline-none transition-[background-color,border-color] duration-150 ease hover:border-border-button-hover hover:bg-background-primary-hover',
                                'focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2',
                            )}
                        >
                            <RiFilePdfLine
                                className="size-[16px] shrink-0 text-foreground-icon-secondary"
                                aria-hidden
                            />
                            <span>PO PDF</span>
                            <RiArrowDownSLine
                                className="size-4 shrink-0 text-foreground-icon-tertiary"
                                aria-hidden
                            />
                        </DropdownTrigger>
                        <DropdownPopover
                            aria-label={`PO PDF options for ${group.vendorName}`}
                            placement="bottom end"
                            offset={6}
                            variant="compact"
                            className={cx(COMPACT_MENU_POPOVER_CLASS, 'w-48')}
                        >
                            <DropdownGroup>
                                <DropdownItem
                                    onSelect={() =>
                                        onExportVendorPdf(group.vendorName, group.orders)
                                    }
                                    className={COMPACT_MENU_ITEM_CLASS}
                                >
                                    <RiDownload2Line
                                        className="size-3.5 shrink-0 text-foreground-icon-secondary"
                                        aria-hidden
                                    />
                                    <span>Download A4 PDF</span>
                                </DropdownItem>
                                {group.pendingCount > 0 && (
                                    <DropdownItem
                                        onSelect={() =>
                                            void onExportAndMarkOrdered(
                                                group.vendorName,
                                                group.orders,
                                            )
                                        }
                                        className={COMPACT_MENU_ITEM_CLASS}
                                    >
                                        <RiPrinterLine
                                            className="size-3.5 shrink-0 text-foreground-icon-secondary"
                                            aria-hidden
                                        />
                                        <span>PDF + Mark Ordered</span>
                                    </DropdownItem>
                                )}
                            </DropdownGroup>
                            {group.pendingCount > 0 && completableBatch.length > 0 && (
                                <>
                                    <DropdownDivider className={COMPACT_MENU_DIVIDER_CLASS} />
                                    <DropdownGroup>
                                        <DropdownItem
                                            onSelect={() =>
                                                onRequestCompleteOrders(completableBatch)
                                            }
                                            className={COMPACT_MENU_ITEM_CLASS}
                                        >
                                            <RiCheckDoubleLine
                                                className="size-3.5 shrink-0 text-foreground-icon-secondary"
                                                aria-hidden
                                            />
                                            <span>Mark batch arrived</span>
                                        </DropdownItem>
                                    </DropdownGroup>
                                </>
                            )}
                        </DropdownPopover>
                    </Dropdown>

                    {group.pendingCount > 0 ? (
                        <Button
                            type="button"
                            size="small"
                            variant="primary"
                            leadingIcon={RiCheckLine}
                            onClick={() => void onMarkVendorOrdered(group.vendorName)}
                        >
                            Mark Ordered
                        </Button>
                    ) : completableBatch.length > 0 ? (
                        <Button
                            type="button"
                            size="small"
                            variant="primary"
                            leadingIcon={RiCheckDoubleLine}
                            onClick={() => onRequestCompleteOrders(completableBatch)}
                        >
                            {orderedOnly.length > 1
                                ? `Mark ${orderedOnly.length} Arrived`
                                : 'Mark Arrived'}
                        </Button>
                    ) : null}
                </div>
            </div>

            {/* Scannable Order Lines (table-fixed keeps every column aligned identically across all vendor cards) */}
            <Table
                aria-label={`Floor orders for ${group.vendorName}`}
                size="sm"
                selectionMode="none"
                className="min-w-[860px] table-fixed"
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
                    <TableColumn id="item" isRowHeader className="w-[30%]">
                        Item
                    </TableColumn>
                    <TableColumn id="spec" className="w-[18%]">
                        Model / size
                    </TableColumn>
                    <TableColumn id="qty" className="w-40 text-center">
                        <span className="block text-center">Qty</span>
                    </TableColumn>
                    <TableColumn id="notes" className="w-[20%]">
                        Notes
                    </TableColumn>
                    <TableColumn id="status" className="w-28">
                        Status
                    </TableColumn>
                    <TableColumn id="actions" className="w-32 text-end">
                        <span className="block text-end">Actions</span>
                    </TableColumn>
                </TableHeader>
                <TableBody>
                    {group.orders.map((order) => {
                        const isSelected = selectedIds.has(order._id);
                        const isEditingQty = editingOrderId === order._id;
                        const draftQtyNumber = Math.max(1, parseInt(editQtyValue, 10) || 1);
                        const isCompleted = order.status === 'COMPLETED';
                        const isPending = order.status === 'PENDING';
                        const receivedQty = getEffectiveReceivedQty(order);
                        const spec = formatModelAndSize(order);

                        return (
                            <TableRow
                                key={order._id}
                                id={order._id}
                                className={cx(
                                    'cursor-pointer transition-colors duration-150 hover:bg-background-secondary-default/60',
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
                                    <div className="flex min-w-0 flex-col">
                                        <span
                                            title={order.item_name}
                                            className="truncate text-body-medium text-text-primary"
                                        >
                                            {order.item_name}
                                        </span>
                                        <span className="truncate text-caption-1-regular text-text-tertiary tabular-nums">
                                            {isCompleted && order.completed_at
                                                ? `Arrived ${formatFloorOrderTimestamp(order.completed_at)}`
                                                : formatFloorOrderTimestamp(order.createdAt)}
                                            {` · By ${sanitizeRequesterLabel(order.requested_by)}`}
                                        </span>
                                    </div>
                                </TableCell>

                                <TableCell>
                                    <span
                                        title={spec !== '-' ? spec : undefined}
                                        className="block truncate text-caption-1-medium text-text-secondary"
                                    >
                                        {spec !== '-' ? spec : '—'}
                                    </span>
                                </TableCell>

                                <TableCell
                                    onClick={(e) => {
                                        if (isEditingQty || isPending) e.stopPropagation();
                                    }}
                                >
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
                                                fieldClassName="w-14"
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
                                                iconOnly
                                                leadingIcon={RiCheckLine}
                                                aria-label="Save quantity"
                                                onClick={() => void onSaveQty(order)}
                                            />
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="secondary"
                                                iconOnly
                                                leadingIcon={RiCloseLine}
                                                aria-label="Cancel quantity edit"
                                                onClick={onCancelEditQty}
                                            />
                                        </div>
                                    ) : isPending ? (
                                        <div className="flex justify-center">
                                            <TooltipTrigger delay={200}>
                                                <Focusable>
                                                    <button
                                                        type="button"
                                                        onClick={() => onStartEditQty(order)}
                                                        aria-label={`Edit quantity for ${order.item_name}`}
                                                        className={cx(
                                                            'inline-flex cursor-pointer items-center gap-1 rounded-md border border-border-button-default bg-background-secondary-default px-2 py-0.5 text-caption-1-medium text-text-primary tabular-nums',
                                                            'outline-none transition-colors duration-150 hover:border-border-button-hover hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                        )}
                                                    >
                                                        <span>{order.quantity}</span>
                                                        <RiEditLine
                                                            className="size-3 text-foreground-icon-tertiary"
                                                            aria-hidden
                                                        />
                                                    </button>
                                                </Focusable>
                                                <Tooltip size="sm">Click to edit qty</Tooltip>
                                            </TooltipTrigger>
                                        </div>
                                    ) : (
                                        <div className="flex justify-center">
                                            <Chip variant="caption" color="neutral" className="tabular-nums">
                                                {isCompleted && receivedQty !== order.quantity
                                                    ? `${receivedQty} / ${order.quantity}`
                                                    : `${order.quantity}`}
                                            </Chip>
                                        </div>
                                    )}
                                </TableCell>

                                <TableCell>
                                    <span
                                        title={order.completion_notes || order.notes || undefined}
                                        className="block truncate text-caption-1-regular text-text-secondary"
                                    >
                                        {order.completion_notes || order.notes || '—'}
                                    </span>
                                </TableCell>

                                <TableCell>
                                    <FloorOrderStatusChip status={order.status} />
                                </TableCell>

                                <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                                    <div className="inline-flex items-center justify-end gap-1.5">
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

                                        <Dropdown>
                                            <DropdownTrigger
                                                aria-label={`More actions for ${order.item_name}`}
                                                className={cx(
                                                    'inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border-button-default bg-background-primary-default text-foreground-icon-secondary shadow-2xs',
                                                    'outline-none transition-colors duration-150 ease hover:border-border-button-hover hover:bg-background-primary-hover hover:text-foreground-icon-primary',
                                                    'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                )}
                                            >
                                                <RiMore2Fill className="size-3.5" aria-hidden />
                                            </DropdownTrigger>
                                            <DropdownPopover
                                                aria-label={`Actions for ${order.item_name}`}
                                                placement="bottom end"
                                                offset={6}
                                                variant="compact"
                                                className={cx(COMPACT_MENU_POPOVER_CLASS, 'w-44')}
                                            >
                                                <DropdownGroup>
                                                    <DropdownItem
                                                        onSelect={() => onInspectOrder(order)}
                                                        className={COMPACT_MENU_ITEM_CLASS}
                                                    >
                                                        <RiEyeLine
                                                            className="size-3.5 shrink-0 text-foreground-icon-secondary"
                                                            aria-hidden
                                                        />
                                                        <span>View details</span>
                                                    </DropdownItem>
                                                    {isPending && (
                                                        <DropdownItem
                                                            onSelect={() => onStartEditQty(order)}
                                                            className={COMPACT_MENU_ITEM_CLASS}
                                                        >
                                                            <RiEditLine
                                                                className="size-3.5 shrink-0 text-foreground-icon-secondary"
                                                                aria-hidden
                                                            />
                                                            <span>Edit quantity</span>
                                                        </DropdownItem>
                                                    )}
                                                </DropdownGroup>
                                                <DropdownDivider
                                                    className={COMPACT_MENU_DIVIDER_CLASS}
                                                />
                                                <DropdownGroup>
                                                    <DropdownItem
                                                        onSelect={() => onDeleteOrder(order)}
                                                        className={cx(
                                                            COMPACT_MENU_ITEM_CLASS,
                                                            'text-text-error-primary hover:bg-background-tertiary-error focus-visible:bg-background-tertiary-error',
                                                        )}
                                                    >
                                                        <RiDeleteBin6Line
                                                            className="size-3.5 shrink-0"
                                                            aria-hidden
                                                        />
                                                        <span>Remove item</span>
                                                    </DropdownItem>
                                                </DropdownGroup>
                                            </DropdownPopover>
                                        </Dropdown>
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
