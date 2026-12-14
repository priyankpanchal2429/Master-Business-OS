import React, { useEffect, useMemo, useState } from 'react';
import { RiDeleteBin6Line, RiEyeLine, RiHistoryLine } from '@remixicon/react';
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
    normalizeVendorName,
    type FloorOrder,
} from '../floorOrder.service';
import { FloorOrderStatusChip } from './FloorOrderStatusChip';

interface FloorOrderHistoryTableProps {
    orders: FloorOrder[];
    selectedIds: ReadonlySet<string>;
    onToggleSelect: (id: string) => void;
    onToggleSelectAllVisible: (orders: FloorOrder[]) => void;
    onInspect: (order: FloorOrder) => void;
    onDelete: (order: FloorOrder) => void;
}

const PAGE_SIZE = 10;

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

/**
 * Sortable BoardUI DataTable showing completed/arrived floor orders with click-to-inspect details.
 */
export const FloorOrderHistoryTable: React.FC<FloorOrderHistoryTableProps> = ({
    orders,
    selectedIds,
    onToggleSelect,
    onToggleSelectAllVisible,
    onInspect,
    onDelete,
}) => {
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

    const columns = useMemo<ColumnDef<FloorOrder>[]>(
        () => [
            {
                id: 'item',
                accessorFn: (row) => row.item_name,
                header: 'Item & spec',
                cell: ({ row }) => {
                    const spec = formatModelAndSize(row.original);
                    return (
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate text-body-medium text-text-primary">
                                {row.original.item_name}
                            </span>
                            <span className="truncate text-caption-1-regular text-text-secondary">
                                {spec !== '-' ? spec : 'Standard item'}
                            </span>
                        </div>
                    );
                },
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
                cell: ({ row }) => {
                    const ordered = row.original.quantity;
                    const received = getEffectiveReceivedQty(row.original);
                    const isShort = received < ordered;
                    return (
                        <div className="flex items-center gap-1.5 tabular-nums">
                            <span className="text-body-medium text-text-primary">
                                {received}
                            </span>
                            <span className="text-caption-1-regular text-text-tertiary">
                                / {ordered}
                            </span>
                            {isShort && (
                                <Chip variant="caption" color="yellow">
                                    Short
                                </Chip>
                            )}
                        </div>
                    );
                },
            },
            {
                id: 'completedAt',
                accessorFn: (row) =>
                    new Date(row.completed_at || row.updatedAt || row.createdAt).getTime(),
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
                id: 'status',
                accessorFn: (row) => row.status,
                header: 'Status & notes',
                enableSorting: false,
                cell: ({ row }) => {
                    const remark = row.original.completion_notes || row.original.notes;
                    return (
                        <div className="flex min-w-0 flex-col items-start gap-1">
                            <FloorOrderStatusChip status={row.original.status} />
                            {remark && (
                                <span className="max-w-[200px] truncate text-caption-1-regular text-text-secondary">
                                    {remark}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Actions</span>,
                enableSorting: false,
                cell: ({ row }) => (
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
                                    aria-label={`View arrival details for ${row.original.item_name}`}
                                    onClick={() => onInspect(row.original)}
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
                                    aria-label={`Delete ${row.original.item_name}`}
                                    onClick={() => onDelete(row.original)}
                                />
                            </Focusable>
                            <Tooltip size="sm">Delete</Tooltip>
                        </TooltipTrigger>
                    </div>
                ),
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
        <div className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-4">
            <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                    <RiHistoryLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                    <span className="text-body-medium text-text-primary">
                        Completed arrival log
                    </span>
                    <Chip variant="caption" color="neutral">
                        {orders.length} {orders.length === 1 ? 'record' : 'records'}
                    </Chip>
                </div>
                <span className="hidden text-caption-1-regular text-text-tertiary sm:inline">
                    Click any row to inspect full order timeline
                </span>
            </div>

            <div className="overflow-x-auto">
                <Table
                    aria-label="Completed floor orders history"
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
                            setPagination((prev) => ({ ...prev, pageIndex: nextPage - 1 }))
                        }
                    />
                </div>
            )}
        </div>
    );
};
