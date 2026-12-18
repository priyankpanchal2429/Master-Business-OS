import React, { useEffect, useMemo, useState } from 'react';
import {
    RiDeleteBin6Line,
    RiEyeLine,
    RiHistoryLine,
} from '@remixicon/react';
import {
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
    type ColumnDef,
    type PaginationState,
    type SortingState,
} from '@tanstack/react-table';
import { Focusable } from 'react-aria-components';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Pagination } from '@/components/base/pagination/pagination';
import {
    SegmentedControl,
    SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import {
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from '@/components/base/table/table';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { ChevronSortDown } from '@/components/foundations/icons/chevrons';
import { cx } from '@/utils/cx';
import {
    formatFloorOrderDate,
    formatFloorOrderTime,
    formatFloorOrderTimestamp,
    formatModelAndSize,
    getEffectiveReceivedQty,
    groupHistoryOrdersByVendor,
    groupVendorOrdersByArrivalDate,
    normalizeVendorName,
    type FloorOrder,
} from '../floorOrder.service';
import { sanitizeRequesterLabel } from '../floorOrderRequester';

interface FloorOrderHistoryTableProps {
    orders: FloorOrder[];
    canonicalVendorNames?: string[];
    selectedIds: ReadonlySet<string>;
    onToggleSelect: (id: string) => void;
    onToggleSelectAllVisible: (orders: FloorOrder[]) => void;
    onInspect: (order: FloorOrder) => void;
    onDelete: (order: FloorOrder) => void;
}

type HistoryViewMode = 'vendor' | 'timeline';

const PAGE_SIZE = 10;

const getOrderArrivalMs = (order: FloorOrder): number =>
    new Date(order.completed_at || order.updatedAt || order.createdAt).getTime() || 0;

function SortChevron({ dir }: { dir: false | 'asc' | 'desc' }) {
    if (!dir) {
        return <ChevronSortDown className="size-3.5 text-foreground-icon-tertiary opacity-40" />;
    }
    return (
        <ChevronSortDown
            className={cx(
                'size-3.5 text-text-primary transition-transform duration-150',
                dir === 'asc' && 'rotate-180',
            )}
        />
    );
}

const renderItemSpecCell = (order: FloorOrder) => {
    const spec = formatModelAndSize(order);
    return (
        <div className="flex min-w-0 flex-col">
            <span className="truncate text-body-medium text-text-primary">{order.item_name}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">
                {spec !== '-' ? spec : 'Standard item'}
                {` · By ${sanitizeRequesterLabel(order.requested_by)}`}
            </span>
        </div>
    );
};

const renderQtyCell = (order: FloorOrder, includeUnitSuffix = false) => {
    const ordered = order.quantity;
    const received = getEffectiveReceivedQty(order);
    const isShort = received < ordered;
    return (
        <div className="flex items-center gap-1.5 tabular-nums">
            <span className="text-body-medium text-text-primary">{received}</span>
            <span className="text-caption-1-regular text-text-tertiary">
                / {ordered}
                {includeUnitSuffix ? ' qty' : ''}
            </span>
            {isShort && (
                <Chip variant="caption" color="yellow">
                    Short
                </Chip>
            )}
        </div>
    );
};

const renderRowActionsCell = (
    order: FloorOrder,
    onInspect: (order: FloorOrder) => void,
    onDelete: (order: FloorOrder) => void,
) => (
    <div
        className="flex items-center justify-end gap-1"
        onClick={(e) => e.stopPropagation()}
    >
        <TooltipTrigger delay={200}>
            <Focusable>
                <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    iconOnly
                    leadingIcon={RiEyeLine}
                    aria-label={`View arrival details for ${order.item_name}`}
                    onClick={() => onInspect(order)}
                />
            </Focusable>
            <Tooltip size="sm">View details</Tooltip>
        </TooltipTrigger>
        <TooltipTrigger delay={200}>
            <Focusable>
                <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    iconOnly
                    leadingIcon={RiDeleteBin6Line}
                    aria-label={`Delete ${order.item_name}`}
                    onClick={() => onDelete(order)}
                />
            </Focusable>
            <Tooltip size="sm">Delete</Tooltip>
        </TooltipTrigger>
    </div>
);

/**
 * Clean Option A Floor Order History:
 * Left sticky Vendor Directory + right date-grouped arrival ledger by default,
 * with a 1-click toggle to view a flat chronological Timeline table.
 */
export const FloorOrderHistoryTable: React.FC<FloorOrderHistoryTableProps> = ({
    orders,
    canonicalVendorNames = [],
    selectedIds,
    onToggleSelect,
    onToggleSelectAllVisible,
    onInspect,
    onDelete,
}) => {
    const [viewMode, setViewMode] = useState<HistoryViewMode>('vendor');
    const [selectedVendorName, setSelectedVendorName] = useState<string>('');
    const [sorting, setSorting] = useState<SortingState>([
        { id: 'completedAt', desc: true },
    ]);
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: PAGE_SIZE,
    });

    useEffect(() => {
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, [orders.length]);

    const vendorGroups = useMemo(
        () => groupHistoryOrdersByVendor(orders, canonicalVendorNames),
        [orders, canonicalVendorNames],
    );

    const activeGroup = useMemo(() => {
        if (vendorGroups.length === 0) return null;
        if (selectedVendorName) {
            const match = vendorGroups.find(
                (g) => g.vendorName.toLowerCase() === selectedVendorName.toLowerCase(),
            );
            if (match) return match;
        }
        return vendorGroups[0];
    }, [vendorGroups, selectedVendorName]);

    const activeDateBatches = useMemo(
        () => (activeGroup ? groupVendorOrdersByArrivalDate(activeGroup.orders) : []),
        [activeGroup],
    );

    const activeAllChecked = Boolean(
        activeGroup &&
            activeGroup.orders.length > 0 &&
            activeGroup.orders.every((o) => selectedIds.has(o._id)),
    );
    const activeSomeChecked = Boolean(
        activeGroup &&
            activeGroup.orders.some((o) => selectedIds.has(o._id)) &&
            !activeAllChecked,
    );

    const columns = useMemo<ColumnDef<FloorOrder>[]>(
        () => [
            {
                id: 'item',
                accessorFn: (row) => row.item_name,
                header: 'Item & spec',
                cell: ({ row }) => renderItemSpecCell(row.original),
            },
            {
                id: 'vendor',
                accessorFn: (row) => normalizeVendorName(row.vendor_name),
                header: 'Vendor',
                cell: ({ row }) => (
                    <span className="text-body-regular text-text-primary">
                        {normalizeVendorName(row.original.vendor_name)}
                    </span>
                ),
            },
            {
                id: 'quantity',
                accessorFn: (row) => getEffectiveReceivedQty(row),
                header: 'Arrived / Ordered',
                cell: ({ row }) => renderQtyCell(row.original, false),
            },
            {
                id: 'completedAt',
                accessorFn: (row) => getOrderArrivalMs(row),
                header: 'Arrived at',
                cell: ({ row }) => (
                    <div className="flex flex-col">
                        <span className="text-body-regular text-text-primary tabular-nums">
                            {formatFloorOrderTimestamp(
                                row.original.completed_at || row.original.updatedAt,
                            )}
                        </span>
                        {row.original.completed_by && (
                            <span className="text-caption-1-regular text-text-tertiary">
                                by {row.original.completed_by}
                            </span>
                        )}
                    </div>
                ),
            },
            {
                id: 'notes',
                accessorFn: (row) => row.completion_notes || row.notes || '',
                header: 'Notes',
                enableSorting: false,
                cell: ({ row }) => {
                    const remark = (row.original.completion_notes || row.original.notes || '').trim();
                    return remark ? (
                        <span className="max-w-[220px] truncate text-caption-1-regular text-text-secondary">
                            {remark}
                        </span>
                    ) : (
                        <span className="text-caption-1-regular text-text-tertiary">—</span>
                    );
                },
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Actions</span>,
                enableSorting: false,
                cell: ({ row }) => renderRowActionsCell(row.original, onInspect, onDelete),
            },
        ],
        [onDelete, onInspect],
    );

    const table = useReactTable({
        data: orders,
        columns,
        state: { sorting, pagination },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });

    const rows = table.getRowModel().rows;
    const pageOrders = useMemo(() => rows.map((r) => r.original), [rows]);
    const allPageSelected =
        pageOrders.length > 0 && pageOrders.every((o) => selectedIds.has(o._id));
    const somePageSelected =
        pageOrders.some((o) => selectedIds.has(o._id)) && !allPageSelected;

    const colWidths: Record<string, string> = {
        item: 'w-[28%]',
        vendor: 'w-[18%]',
        quantity: 'w-32',
        completedAt: 'w-44',
        notes: 'w-[20%]',
        actions: 'w-24 text-end',
    };

    const viewToggle = (
        <SegmentedControl
            aria-label="History grouping mode"
            selectedKeys={[viewMode]}
            onSelectionChange={(keys) => {
                const next = Array.from(keys)[0] as HistoryViewMode | undefined;
                if (next === 'vendor' || next === 'timeline') {
                    setViewMode(next);
                }
            }}
        >
            <SegmentedControlItem id="vendor">By Vendor</SegmentedControlItem>
            <SegmentedControlItem id="timeline">All Timeline</SegmentedControlItem>
        </SegmentedControl>
    );

    if (viewMode === 'timeline') {
        return (
            <div className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                        <RiHistoryLine
                            className="size-4 text-foreground-icon-secondary"
                            aria-hidden
                        />
                        <span className="text-body-medium text-text-primary">
                            All completed arrivals
                        </span>
                        <Chip variant="caption" color="neutral">
                            {orders.length} {orders.length === 1 ? 'record' : 'records'}
                        </Chip>
                    </div>
                    {viewToggle}
                </div>

                <div className="overflow-x-auto">
                    <Table
                        aria-label="Completed floor orders timeline"
                        size="sm"
                        selectionMode="none"
                        className="min-w-[840px] table-fixed"
                        onRowAction={(key) => {
                            const found = orders.find((o) => o._id === String(key));
                            if (found) onInspect(found);
                        }}
                    >
                        <TableHeader>
                            <TableColumn id="select" className="w-10">
                                <Checkbox
                                    slot={null}
                                    aria-label="Select all visible history orders"
                                    isSelected={allPageSelected}
                                    isIndeterminate={somePageSelected}
                                    onChange={() => onToggleSelectAllVisible(pageOrders)}
                                    size="sm"
                                />
                            </TableColumn>
                            {table.getHeaderGroups()[0].headers.map((header) => {
                                const canSort = header.column.getCanSort();
                                const sorted = header.column.getIsSorted();
                                const isActions = header.id === 'actions';
                                return (
                                    <TableColumn
                                        key={header.id}
                                        id={header.id}
                                        isRowHeader={header.id === 'item'}
                                        className={cx(colWidths[header.id], isActions && 'text-end')}
                                    >
                                        {canSort ? (
                                            <button
                                                type="button"
                                                onClick={header.column.getToggleSortingHandler()}
                                                className="inline-flex cursor-pointer items-center gap-1 outline-none hover:text-text-primary focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                                            >
                                                {flexRender(
                                                    header.column.columnDef.header,
                                                    header.getContext(),
                                                )}
                                                <SortChevron dir={sorted} />
                                            </button>
                                        ) : isActions ? (
                                            <span className="block text-end">Actions</span>
                                        ) : (
                                            flexRender(
                                                header.column.columnDef.header,
                                                header.getContext(),
                                            )
                                        )}
                                    </TableColumn>
                                );
                            })}
                        </TableHeader>

                        <TableBody>
                            {rows.map((row) => {
                                const isChecked = selectedIds.has(row.original._id);
                                return (
                                    <TableRow
                                        key={row.original._id}
                                        id={row.original._id}
                                        className={cx(
                                            'cursor-pointer transition-colors duration-150',
                                            isChecked && 'bg-background-secondary-default',
                                        )}
                                    >
                                        <TableCell
                                            onClick={(e) => e.stopPropagation()}
                                            className="w-10"
                                        >
                                            <Checkbox
                                                slot={null}
                                                aria-label={`Select ${row.original.item_name}`}
                                                isSelected={isChecked}
                                                onChange={() => onToggleSelect(row.original._id)}
                                                size="sm"
                                            />
                                        </TableCell>
                                        {row.getVisibleCells().map((cell) => (
                                            <TableCell
                                                key={cell.id}
                                                className={cx(
                                                    cell.column.id === 'actions' && 'text-end',
                                                )}
                                            >
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext(),
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>

                {table.getPageCount() > 1 && (
                    <div className="flex items-center justify-between border-t border-separator-border pt-3">
                        <span className="text-caption-1-regular text-text-secondary">
                            Page {pagination.pageIndex + 1} of {table.getPageCount()}
                        </span>
                        <Pagination
                            page={pagination.pageIndex + 1}
                            totalPages={table.getPageCount()}
                            onChange={(nextPage) =>
                                setPagination((prev) => ({
                                    ...prev,
                                    pageIndex: nextPage - 1,
                                }))
                            }
                        />
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-12">
            {/* Left Column: Vendor Directory */}
            <aside className="overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default shadow-2xs lg:sticky lg:top-0 lg:col-span-4 xl:col-span-3">
                <div className="flex items-center justify-between border-b border-separator-border px-3.5 py-2.5">
                    <span className="text-body-2-medium text-text-primary">
                        Vendors ({vendorGroups.length})
                    </span>
                    <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                        {orders.length} {orders.length === 1 ? 'order' : 'orders'}
                    </span>
                </div>

                <div className="flex max-h-[540px] flex-col gap-1 overflow-y-auto p-1.5">
                    {vendorGroups.map((group) => {
                        const isActive =
                            activeGroup?.vendorName.toLowerCase() ===
                            group.vendorName.toLowerCase();
                        const lastDate = group.latestArrivalAt
                            ? formatFloorOrderDate(group.latestArrivalAt)
                            : '';

                        return (
                            <button
                                key={group.vendorName}
                                type="button"
                                onClick={() => setSelectedVendorName(group.vendorName)}
                                className={cx(
                                    'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-start transition-colors',
                                    isActive
                                        ? 'border-accent-200 bg-accent-50/70 dark:border-accent-800 dark:bg-accent-950/30'
                                        : 'border-transparent hover:bg-background-secondary-default',
                                )}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={cx(
                                            'flex size-7 shrink-0 items-center justify-center rounded-md text-caption-1-semibold',
                                            isActive
                                                ? 'bg-accent-600 text-white'
                                                : 'bg-background-secondary-default text-text-secondary',
                                        )}
                                    >
                                        {group.vendorName.charAt(0).toUpperCase()}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-body-2-medium text-text-primary">
                                            {group.vendorName}
                                        </p>
                                        {lastDate && (
                                            <p className="truncate text-caption-1-regular text-text-tertiary">
                                                Last: {lastDate}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <span
                                    className={cx(
                                        'shrink-0 rounded-full px-2 py-0.5 text-caption-1-semibold tabular-nums',
                                        isActive
                                            ? 'bg-accent-600 text-white'
                                            : 'bg-background-secondary-default text-text-secondary',
                                    )}
                                >
                                    {group.orders.length}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </aside>

            {/* Right Column: Selected Vendor Date-Grouped Arrival Ledger */}
            {activeGroup && (
                <section className="overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default shadow-2xs lg:col-span-8 xl:col-span-9">
                    {/* Single Clean Ledger Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border px-4 py-3 sm:px-5">
                        <div className="flex min-w-0 items-center gap-3">
                            <Checkbox
                                slot={null}
                                aria-label={`Select all arrived orders from ${activeGroup.vendorName}`}
                                isSelected={activeAllChecked}
                                isIndeterminate={activeSomeChecked}
                                onChange={() => onToggleSelectAllVisible(activeGroup.orders)}
                                size="sm"
                            />
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-body-medium text-accent-600">
                                {activeGroup.vendorName.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                                <h4 className="truncate text-body-medium text-text-primary">
                                    {activeGroup.vendorName}
                                </h4>
                                <p className="text-caption-1-regular text-text-secondary tabular-nums">
                                    {activeGroup.orders.length}{' '}
                                    {activeGroup.orders.length === 1 ? 'order' : 'orders'} ·{' '}
                                    {activeGroup.receivedQtyTotal} arrived qty
                                    {activeGroup.latestArrivalAt
                                        ? ` · Last arrived ${formatFloorOrderDate(
                                              activeGroup.latestArrivalAt,
                                          )}`
                                        : ''}
                                </p>
                            </div>
                        </div>

                        {viewToggle}
                    </div>

                    {/* Date-Batched Items */}
                    <div>
                        {activeDateBatches.map((batch) => (
                            <div key={batch.dateKey}>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-y first:border-t-0 border-separator-border bg-background-secondary-default px-4 py-1.5 text-caption-1-semibold text-text-secondary sm:px-5">
                                    <span>{batch.dateLabel}</span>
                                    {batch.receivedByLabel && (
                                        <span className="font-normal text-text-tertiary">
                                            {batch.receivedByLabel}
                                        </span>
                                    )}
                                </div>

                                <div className="divide-y divide-separator-border">
                                    {batch.orders.map((order) => {
                                        const isChecked = selectedIds.has(order._id);
                                        const timeStr = formatFloorOrderTime(
                                            order.completed_at || order.updatedAt,
                                        );
                                        const remark = (
                                            order.completion_notes ||
                                            order.notes ||
                                            ''
                                        ).trim();

                                        return (
                                            <div
                                                key={order._id}
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => onInspect(order)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        onInspect(order);
                                                    }
                                                }}
                                                className={cx(
                                                    'grid cursor-pointer grid-cols-1 items-center gap-2 px-4 py-2.5 transition-colors hover:bg-background-secondary-default/50 sm:grid-cols-[24px_1.5fr_0.9fr_1.1fr_72px] sm:gap-3 sm:px-5',
                                                    isChecked && 'bg-background-secondary-default',
                                                )}
                                            >
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="hidden sm:flex items-center"
                                                >
                                                    <Checkbox
                                                        slot={null}
                                                        aria-label={`Select ${order.item_name}`}
                                                        isSelected={isChecked}
                                                        onChange={() => onToggleSelect(order._id)}
                                                        size="sm"
                                                    />
                                                </div>

                                                <div className="min-w-0">
                                                    {renderItemSpecCell(order)}
                                                </div>

                                                <div>{renderQtyCell(order, true)}</div>

                                                <div className="min-w-0">
                                                    {remark ? (
                                                        <p
                                                            className="truncate text-caption-1-regular text-text-secondary"
                                                            title={remark}
                                                        >
                                                            {remark}
                                                        </p>
                                                    ) : (
                                                        <span className="text-caption-1-regular text-text-tertiary">
                                                            {timeStr || '—'}
                                                        </span>
                                                    )}
                                                    {remark && timeStr && (
                                                        <p className="text-[11px] text-text-tertiary tabular-nums">
                                                            {timeStr}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex justify-end">
                                                    {renderRowActionsCell(
                                                        order,
                                                        onInspect,
                                                        onDelete,
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};
