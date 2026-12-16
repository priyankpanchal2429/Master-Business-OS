import React, { useEffect, useMemo, useState } from 'react';
import {
    RiArrowDownSLine,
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
    formatFloorOrderTimestamp,
    formatModelAndSize,
    getEffectiveReceivedQty,
    groupHistoryOrdersByVendor,
    normalizeVendorName,
    type FloorOrder,
} from '../floorOrder.service';
import { FloorOrderStatusChip } from './FloorOrderStatusChip';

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
            </span>
        </div>
    );
};

const renderQtyCell = (order: FloorOrder) => {
    const ordered = order.quantity;
    const received = getEffectiveReceivedQty(order);
    const isShort = received < ordered;
    return (
        <div className="flex items-center gap-1.5 tabular-nums">
            <span className="text-body-medium text-text-primary">{received}</span>
            <span className="text-caption-1-regular text-text-tertiary">/ {ordered}</span>
            {isShort && (
                <Chip variant="caption" color="yellow">
                    Short
                </Chip>
            )}
        </div>
    );
};

const renderCompletedAtCell = (order: FloorOrder) => (
    <div className="flex flex-col">
        <span className="text-body-regular text-text-primary tabular-nums">
            {formatFloorOrderTimestamp(order.completed_at || order.updatedAt)}
        </span>
        {order.completed_by && (
            <span className="text-caption-1-regular text-text-tertiary">
                by {order.completed_by}
            </span>
        )}
    </div>
);

const renderStatusNotesCell = (order: FloorOrder) => {
    const remark = order.completion_notes || order.notes;
    return (
        <div className="flex min-w-0 flex-col items-start gap-1">
            <FloorOrderStatusChip status={order.status} />
            {remark && (
                <span className="max-w-[200px] truncate text-caption-1-regular text-text-secondary">
                    {remark}
                </span>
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
 * Completed floor-order history grouped by Vendor by default for fast lookup,
 * with a toggle to view a flat chronological arrival timeline.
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
    const [focusedVendor, setFocusedVendor] = useState<string>('');
    const [collapsedVendors, setCollapsedVendors] = useState<ReadonlySet<string>>(
        () => new Set(),
    );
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

    const activeFocusedVendor =
        focusedVendor &&
        vendorGroups.some((g) => g.vendorName.toLowerCase() === focusedVendor.toLowerCase())
            ? focusedVendor
            : '';

    const visibleVendorGroups = useMemo(() => {
        if (!activeFocusedVendor) return vendorGroups;
        return vendorGroups.filter(
            (g) => g.vendorName.toLowerCase() === activeFocusedVendor.toLowerCase(),
        );
    }, [vendorGroups, activeFocusedVendor]);

    const vendorQuickChips = useMemo(
        () =>
            vendorGroups
                .slice()
                .sort((a, b) => a.vendorName.localeCompare(b.vendorName)),
        [vendorGroups],
    );

    const areAllCollapsed =
        visibleVendorGroups.length > 0 &&
        visibleVendorGroups.every((g) => collapsedVendors.has(g.vendorName));

    const toggleVendorCollapse = (vendorName: string) => {
        setCollapsedVendors((prev) => {
            const next = new Set(prev);
            if (next.has(vendorName)) next.delete(vendorName);
            else next.add(vendorName);
            return next;
        });
    };

    const toggleAllVendorCards = () => {
        if (areAllCollapsed) {
            setCollapsedVendors(new Set());
        } else {
            setCollapsedVendors(new Set(visibleVendorGroups.map((g) => g.vendorName)));
        }
    };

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
                cell: ({ row }) => renderQtyCell(row.original),
            },
            {
                id: 'completedAt',
                accessorFn: (row) => getOrderArrivalMs(row),
                header: 'Arrived at',
                cell: ({ row }) => renderCompletedAtCell(row.original),
            },
            {
                id: 'status',
                accessorFn: (row) => row.status,
                header: 'Status & notes',
                enableSorting: false,
                cell: ({ row }) => renderStatusNotesCell(row.original),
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
        status: 'w-[18%]',
        actions: 'w-24 text-end',
    };

    return (
        <div className="flex flex-col gap-3.5">
            {/* History Controls & Quick Vendor Jump Bar */}
            <div className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-3.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                        <RiHistoryLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                        <span className="text-body-medium text-text-primary">
                            Completed arrival log
                        </span>
                        <Chip variant="caption" color="neutral">
                            {orders.length} {orders.length === 1 ? 'record' : 'records'} ·{' '}
                            {vendorGroups.length} {vendorGroups.length === 1 ? 'vendor' : 'vendors'}
                        </Chip>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <span className="hidden text-caption-1-regular text-text-tertiary md:inline">
                            Click any row to inspect timeline
                        </span>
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
                            <SegmentedControlItem id="timeline">Timeline</SegmentedControlItem>
                        </SegmentedControl>
                    </div>
                </div>

                {viewMode === 'vendor' && vendorGroups.length > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setFocusedVendor('')}
                                className={cx(
                                    'cursor-pointer rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors',
                                    !activeFocusedVendor
                                        ? 'border-accent-600 bg-accent-600 text-white'
                                        : 'border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary',
                                )}
                            >
                                All vendors ({orders.length})
                            </button>
                            {vendorQuickChips.map((group) => {
                                const isActive =
                                    activeFocusedVendor.toLowerCase() ===
                                    group.vendorName.toLowerCase();
                                return (
                                    <button
                                        key={group.vendorName}
                                        type="button"
                                        onClick={() =>
                                            setFocusedVendor((prev) =>
                                                prev.toLowerCase() === group.vendorName.toLowerCase()
                                                    ? ''
                                                    : group.vendorName,
                                            )
                                        }
                                        className={cx(
                                            'cursor-pointer rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors tabular-nums',
                                            isActive
                                                ? 'border-accent-600 bg-accent-600 text-white'
                                                : 'border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary',
                                        )}
                                    >
                                        {group.vendorName} ({group.orders.length})
                                    </button>
                                );
                            })}
                        </div>

                        {visibleVendorGroups.length > 1 && (
                            <button
                                type="button"
                                onClick={toggleAllVendorCards}
                                className="cursor-pointer text-caption-1-medium text-text-secondary hover:text-text-primary shrink-0"
                            >
                                {areAllCollapsed ? 'Expand all' : 'Collapse all'}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {viewMode === 'vendor' ? (
                <div className="flex flex-col gap-3.5">
                    {visibleVendorGroups.map((group) => {
                        const isCollapsed = collapsedVendors.has(group.vendorName);
                        const allChecked =
                            group.orders.length > 0 &&
                            group.orders.every((o) => selectedIds.has(o._id));
                        const someChecked =
                            group.orders.some((o) => selectedIds.has(o._id)) && !allChecked;
                        const lastArrivedLabel = group.latestArrivalAt
                            ? formatFloorOrderTimestamp(group.latestArrivalAt)
                            : '';

                        return (
                            <section
                                key={group.vendorName}
                                className="overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default shadow-2xs"
                            >
                                {/* Vendor History Card Header */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => toggleVendorCollapse(group.vendorName)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            toggleVendorCollapse(group.vendorName);
                                        }
                                    }}
                                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-separator-border bg-background-secondary-default px-4 py-3 sm:px-5"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="flex items-center"
                                        >
                                            <Checkbox
                                                slot={null}
                                                aria-label={`Select all arrived orders from ${group.vendorName}`}
                                                isSelected={allChecked}
                                                isIndeterminate={someChecked}
                                                onChange={() => onToggleSelectAllVisible(group.orders)}
                                                size="sm"
                                            />
                                        </div>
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
                                                {group.orders.length}{' '}
                                                {group.orders.length === 1 ? 'order' : 'orders'} ·{' '}
                                                {group.receivedQtyTotal} arrived qty
                                                {lastArrivedLabel
                                                    ? ` · Last arrived ${lastArrivedLabel}`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Chip variant="caption" color="green">
                                            Completed
                                        </Chip>
                                        <RiArrowDownSLine
                                            className={cx(
                                                'size-4 text-foreground-icon-secondary transition-transform duration-150',
                                                isCollapsed && '-rotate-90',
                                            )}
                                            aria-hidden
                                        />
                                    </div>
                                </div>

                                {/* Vendor History Items Table */}
                                {!isCollapsed && (
                                    <div className="overflow-x-auto">
                                        <Table
                                            aria-label={`Completed floor orders from ${group.vendorName}`}
                                            size="sm"
                                            selectionMode="none"
                                            className="min-w-[740px] table-fixed"
                                            onRowAction={(key) => {
                                                const found = group.orders.find(
                                                    (o) => o._id === String(key),
                                                );
                                                if (found) onInspect(found);
                                            }}
                                        >
                                            <TableHeader>
                                                <TableColumn id="select" className="w-10">
                                                    <Checkbox
                                                        slot={null}
                                                        aria-label={`Select all ${group.vendorName} history rows`}
                                                        isSelected={allChecked}
                                                        isIndeterminate={someChecked}
                                                        onChange={() =>
                                                            onToggleSelectAllVisible(group.orders)
                                                        }
                                                        size="sm"
                                                    />
                                                </TableColumn>
                                                <TableColumn id="item" isRowHeader className="w-[34%]">
                                                    Item &amp; spec
                                                </TableColumn>
                                                <TableColumn id="quantity" className="w-32">
                                                    Arrived / Ordered
                                                </TableColumn>
                                                <TableColumn id="completedAt" className="w-44">
                                                    Arrived at
                                                </TableColumn>
                                                <TableColumn id="status" className="w-[22%]">
                                                    Status &amp; notes
                                                </TableColumn>
                                                <TableColumn id="actions" className="w-24 text-end">
                                                    <span className="block text-end">Actions</span>
                                                </TableColumn>
                                            </TableHeader>

                                            <TableBody>
                                                {group.orders.map((order) => {
                                                    const isChecked = selectedIds.has(order._id);
                                                    return (
                                                        <TableRow
                                                            key={order._id}
                                                            id={order._id}
                                                            className={cx(
                                                                'cursor-pointer transition-colors duration-150',
                                                                isChecked &&
                                                                    'bg-background-secondary-default',
                                                            )}
                                                        >
                                                            <TableCell
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="w-10"
                                                            >
                                                                <Checkbox
                                                                    slot={null}
                                                                    aria-label={`Select ${order.item_name}`}
                                                                    isSelected={isChecked}
                                                                    onChange={() =>
                                                                        onToggleSelect(order._id)
                                                                    }
                                                                    size="sm"
                                                                />
                                                            </TableCell>
                                                            <TableCell>
                                                                {renderItemSpecCell(order)}
                                                            </TableCell>
                                                            <TableCell>
                                                                {renderQtyCell(order)}
                                                            </TableCell>
                                                            <TableCell>
                                                                {renderCompletedAtCell(order)}
                                                            </TableCell>
                                                            <TableCell>
                                                                {renderStatusNotesCell(order)}
                                                            </TableCell>
                                                            <TableCell className="text-end">
                                                                {renderRowActionsCell(
                                                                    order,
                                                                    onInspect,
                                                                    onDelete,
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-4">
                    <div className="overflow-x-auto">
                        <Table
                            aria-label="Completed floor orders timeline"
                            size="sm"
                            selectionMode="none"
                            className="min-w-[860px] table-fixed"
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
                                            className={cx(
                                                colWidths[header.id],
                                                isActions && 'text-end',
                                            )}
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
                                                    onChange={() =>
                                                        onToggleSelect(row.original._id)
                                                    }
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
            )}
        </div>
    );
};
