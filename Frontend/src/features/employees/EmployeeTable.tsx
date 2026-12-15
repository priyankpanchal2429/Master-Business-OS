import React, { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
    RiBankCardLine,
    RiDeleteBin6Line,
    RiEditLine,
    RiEyeLine,
    RiLogoutBoxRLine,
    RiMore2Fill,
    RiPhoneLine,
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
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button } from '@/components/base/buttons/button';
import {
    Dropdown,
    DropdownDivider,
    DropdownGroup,
    DropdownItem,
    DropdownPopover,
    DropdownTrigger,
} from '@/components/base/dropdown/dropdown';
import { Pagination } from '@/components/base/pagination/pagination';
import { Skeleton } from '@/components/base/skeleton/skeleton';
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
import { LazyAvatar } from '@/components/ui/LazyAvatar';
import { cx } from '@/utils/cx';
import { EmployeeEmptyState } from './EmployeeEmptyState';
import {
    EMPLOYEE_STATUS_STYLE,
    formatPerDayPay,
    formatShiftRange,
    type UIEmployee,
} from './employee.mapper';

interface EmployeeTableProps {
    employees: UIEmployee[];
    isLoading: boolean;
    isResignedView: boolean;
    hasSearch: boolean;
    onEdit: (emp: UIEmployee) => void;
    onManageLoans: (emp: UIEmployee) => void;
    onResign: (emp: UIEmployee) => void;
    onDelete: (emp: UIEmployee) => void;
    onAddNew: () => void;
    onClearSearch: () => void;
    footerLabel?: string;
}

type IconComponent = ComponentType<{
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
}>;

const PAGE_SIZE = 10;
const SKELETON_ROWS = [
    { name: 'w-32', sub: 'w-24', shift: 'w-28', pay: 'w-16' },
    { name: 'w-24', sub: 'w-20', shift: 'w-24', pay: 'w-14' },
    { name: 'w-36', sub: 'w-28', shift: 'w-28', pay: 'w-16' },
    { name: 'w-28', sub: 'w-20', shift: 'w-24', pay: 'w-14' },
    { name: 'w-32', sub: 'w-24', shift: 'w-28', pay: 'w-16' },
    { name: 'w-26', sub: 'w-20', shift: 'w-24', pay: 'w-14' },
] as const;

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

function RowIconAction({
    icon,
    label,
    onClick,
}: {
    icon: IconComponent;
    label: string;
    onClick: () => void;
}) {
    return (
        <TooltipTrigger delay={200}>
            <Focusable>
                <Button
                    variant="secondary"
                    size="small"
                    iconOnly
                    leadingIcon={icon}
                    aria-label={label}
                    onClick={onClick}
                />
            </Focusable>
            <Tooltip size="sm">{label}</Tooltip>
        </TooltipTrigger>
    );
}

/** Clean 5-column BoardUI DataTable with TanStack sorting, pagination, and Skeleton rows. */
export const EmployeeTable: React.FC<EmployeeTableProps> = ({
    employees,
    isLoading,
    isResignedView,
    hasSearch,
    onEdit,
    onManageLoans,
    onResign,
    onDelete,
    onAddNew,
    onClearSearch,
    footerLabel,
}) => {
    const [sorting, setSorting] = useState<SortingState>([]);
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: PAGE_SIZE,
    });

    useEffect(() => {
        const maxPage = Math.max(0, Math.ceil(employees.length / pagination.pageSize) - 1);
        if (pagination.pageIndex > maxPage) {
            setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }
    }, [employees.length, pagination.pageIndex, pagination.pageSize]);

    const columns = useMemo<ColumnDef<UIEmployee>[]>(
        () => [
            {
                accessorKey: 'name',
                header: 'Employee',
                cell: ({ row }) => {
                    const emp = row.original;
                    return (
                        <div className="flex min-w-0 items-center gap-3">
                            <LazyAvatar
                                employeeId={emp.id}
                                name={emp.name}
                                size={36}
                                shape="circle"
                                className="shrink-0 rounded-full border border-border-button-default"
                            />
                            <div className="flex min-w-0 flex-col">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => onEdit(emp)}
                                        className="cursor-pointer truncate text-start text-body-medium text-text-primary transition-colors duration-150 hover:text-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                                    >
                                        {emp.name || 'Unnamed'}
                                    </button>
                                    {emp.hasActiveLoan && (
                                        <Chip variant="caption" color="orange">
                                            Loan
                                        </Chip>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5 text-caption-1-regular text-text-secondary">
                                    {emp.mobile_number ? (
                                        <span className="inline-flex items-center gap-1 truncate tabular-nums">
                                            <RiPhoneLine className="size-3 shrink-0" aria-hidden />
                                            {emp.mobile_number}
                                        </span>
                                    ) : (
                                        <span className="truncate">{emp.role || emp.department}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                },
            },
            {
                accessorKey: 'status',
                header: 'Status',
                cell: ({ row }) => {
                    const status = row.original.status;
                    const display = EMPLOYEE_STATUS_STYLE[status];
                    return (
                        <Chip variant="bold" color={display.chipColor} className="gap-1.5">
                            {status !== 'Resigned' && (
                                <StatusDot color={display.dotColor} halo={false} />
                            )}
                            {status}
                        </Chip>
                    );
                },
            },
            {
                id: 'shift',
                accessorFn: (emp) => emp.shift_start_time || '',
                header: 'Shift',
                cell: ({ row }) => (
                    <span className="whitespace-nowrap text-body-regular text-text-secondary tabular-nums">
                        {formatShiftRange(row.original.shift_start_time, row.original.shift_end_time)}
                    </span>
                ),
            },
            {
                id: 'pay',
                accessorFn: (emp) => Number(emp.per_day_salary || 0),
                header: 'Pay / day',
                cell: ({ row }) => (
                    <span className="whitespace-nowrap text-body-medium text-text-primary tabular-nums">
                        {formatPerDayPay(row.original.per_day_salary)}
                    </span>
                ),
            },
            {
                id: 'actions',
                enableSorting: false,
                header: 'Actions',
                cell: ({ row }) => {
                    const emp = row.original;
                    return (
                        <div className="flex items-center justify-end gap-1.5">
                            <RowIconAction
                                icon={isResignedView ? RiEyeLine : RiEditLine}
                                label={isResignedView ? 'View profile' : 'Edit employee'}
                                onClick={() => onEdit(emp)}
                            />
                            <RowIconAction
                                icon={RiBankCardLine}
                                label={emp.hasActiveLoan ? 'Loans (Active)' : 'Manage loans'}
                                onClick={() => onManageLoans(emp)}
                            />
                            <Dropdown>
                                <TooltipTrigger delay={200}>
                                    <DropdownTrigger
                                        aria-label={`More actions for ${emp.name}`}
                                        className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-xs transition-[background-color,border-color,color] duration-150 ease hover:border-border-button-hover hover:bg-background-primary-hover active:bg-background-primary-active"
                                    >
                                        <RiMore2Fill className="size-[18px] shrink-0" aria-hidden />
                                    </DropdownTrigger>
                                    <Tooltip size="sm">More</Tooltip>
                                </TooltipTrigger>
                                <DropdownPopover
                                    aria-label={`More actions for ${emp.name}`}
                                    placement="bottom end"
                                    variant="compact"
                                >
                                    <DropdownGroup>
                                        {!isResignedView && (
                                            <>
                                                <DropdownItem onSelect={() => onResign(emp)}>
                                                    <RiLogoutBoxRLine
                                                        className="size-4 text-foreground-icon-secondary"
                                                        aria-hidden
                                                    />
                                                    <span>Mark as resigned</span>
                                                </DropdownItem>
                                                <DropdownDivider />
                                            </>
                                        )}
                                        <DropdownItem
                                            onSelect={() => onDelete(emp)}
                                            className="text-text-error-primary hover:bg-background-tertiary-error"
                                        >
                                            <RiDeleteBin6Line className="size-4" aria-hidden />
                                            <span>Delete employee</span>
                                        </DropdownItem>
                                    </DropdownGroup>
                                </DropdownPopover>
                            </Dropdown>
                        </div>
                    );
                },
            },
        ],
        [isResignedView, onDelete, onEdit, onManageLoans, onResign],
    );

    const table = useReactTable({
        data: employees,
        columns,
        getRowId: (row) => row.id,
        state: { sorting, pagination },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });

    const headers = table.getHeaderGroups()[0].headers;
    const rows = table.getRowModel().rows;
    const totalPages = table.getPageCount();
    const showLoadingSkeleton = isLoading && employees.length === 0;

    return (
        <div
            aria-busy={showLoadingSkeleton || undefined}
            className="flex w-full flex-col"
        >
            <Table aria-label="Team directory" size="md" selectionMode="none" className="min-w-[680px]">
                <TableHeader>
                    {headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const label = flexRender(header.column.columnDef.header, header.getContext());
                        return (
                            <TableColumn
                                key={header.id}
                                id={header.id}
                                isRowHeader={header.column.id === 'name'}
                                className={header.column.id === 'actions' ? 'text-end' : undefined}
                            >
                                {canSort ? (
                                    <button
                                        type="button"
                                        onClick={header.column.getToggleSortingHandler()}
                                        className="flex cursor-pointer items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                                    >
                                        {label}
                                        <SortChevron dir={header.column.getIsSorted()} />
                                    </button>
                                ) : (
                                    <span className={header.column.id === 'actions' ? 'block text-end' : undefined}>
                                        {label}
                                    </span>
                                )}
                            </TableColumn>
                        );
                    })}
                </TableHeader>

                <TableBody
                    renderEmptyState={() => (
                        <EmployeeEmptyState
                            hasSearch={hasSearch}
                            isResignedView={isResignedView}
                            onAddNew={onAddNew}
                            onClearSearch={onClearSearch}
                        />
                    )}
                >
                    {showLoadingSkeleton
                        ? SKELETON_ROWS.map((widths, index) => (
                              <TableRow key={`loading-${index}`} id={`loading-${index}`}>
                                  <TableCell>
                                      <div className="flex items-center gap-3">
                                          <Skeleton shape="circle" className="size-9 shrink-0" />
                                          <div className="flex flex-col gap-1.5">
                                              <Skeleton shape="text" className={cx('h-3.5', widths.name)} />
                                              <Skeleton shape="text" className={cx('h-3', widths.sub)} />
                                          </div>
                                      </div>
                                  </TableCell>
                                  <TableCell>
                                      <Skeleton className="h-6 w-20 rounded-md" />
                                  </TableCell>
                                  <TableCell>
                                      <Skeleton shape="text" className={cx('h-3.5', widths.shift)} />
                                  </TableCell>
                                  <TableCell>
                                      <Skeleton shape="text" className={cx('h-3.5', widths.pay)} />
                                  </TableCell>
                                  <TableCell>
                                      <div className="flex justify-end gap-1.5">
                                          <Skeleton className="size-8 rounded-lg" />
                                          <Skeleton className="size-8 rounded-lg" />
                                          <Skeleton className="size-8 rounded-lg" />
                                      </div>
                                  </TableCell>
                              </TableRow>
                          ))
                        : rows.map((row) => (
                              <TableRow key={row.id} id={row.id}>
                                  {row.getVisibleCells().map((cell) => (
                                      <TableCell key={cell.id}>
                                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                      </TableCell>
                                  ))}
                              </TableRow>
                          ))}
                </TableBody>
            </Table>

            {(totalPages > 1 || (footerLabel && rows.length > 0)) && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-separator-border px-5 py-3 text-caption-1-regular text-text-secondary">
                    <span className="tabular-nums">{footerLabel ?? ''}</span>
                    {totalPages > 1 && (
                        <Pagination
                            page={pagination.pageIndex + 1}
                            totalPages={totalPages}
                            onChange={(page) => table.setPageIndex(page - 1)}
                        />
                    )}
                </div>
            )}
        </div>
    );
};
