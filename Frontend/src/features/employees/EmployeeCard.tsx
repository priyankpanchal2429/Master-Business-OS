import React from 'react';
import {
    RiBankCardLine,
    RiDeleteBin6Line,
    RiDraggable,
    RiEditLine,
    RiEyeLine,
    RiLogoutBoxRLine,
    RiMore2Fill,
    RiPhoneLine,
} from '@remixicon/react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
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
import { LazyAvatar } from '@/components/ui/LazyAvatar';
import { cx } from '@/utils/cx';
import {
    formatPerDayPay,
    formatShiftRange,
    type EmployeeStatus,
    type UIEmployee,
} from './employee.mapper';

interface EmployeeCardProps {
    employee: UIEmployee;
    onEdit: () => void;
    onManageLoans: () => void;
    onResign: () => void;
    onDelete: () => void;
    isResignedView?: boolean;
    canDrag?: boolean;
}

const STATUS_STYLE: Record<
    EmployeeStatus,
    { chipColor: ChipColor; dotColor: 'green' | 'yellow' | 'indigo' }
> = {
    Active: { chipColor: 'lime', dotColor: 'green' },
    Inactive: { chipColor: 'yellow', dotColor: 'yellow' },
    Resigned: { chipColor: 'rose', dotColor: 'indigo' },
};

/** Crisp elevated BoardUI employee card with compact header, 2-col metric strip, and content-sized actions. */
export const EmployeeCard: React.FC<EmployeeCardProps> = ({
    employee,
    onEdit,
    onManageLoans,
    onResign,
    onDelete,
    isResignedView = false,
    canDrag = true,
}) => {
    const statusDisplay = STATUS_STYLE[employee.status];
    const subMeta = employee.role || employee.department;

    return (
        <article
            className={cx(
                'group flex h-full flex-col justify-between gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-4 shadow-2xs',
                'transition-[border-color,background-color] duration-150 ease hover:border-border-button-hover',
                isResignedView && 'opacity-75',
            )}
        >
            {/* Compact Header Row */}
            <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                        <LazyAvatar
                            employeeId={employee.id}
                            name={employee.name}
                            size={44}
                            shape="circle"
                            className="rounded-full border border-border-button-default"
                        />
                        {employee.hasActiveLoan && (
                            <span
                                title="Active Loan"
                                className="absolute -end-0.5 -bottom-0.5 size-3 rounded-full border-2 border-background-primary-default bg-status-orange-text"
                            />
                        )}
                    </div>

                    <div className="flex min-w-0 flex-col gap-0.5">
                        <button
                            type="button"
                            onClick={onEdit}
                            className="cursor-pointer truncate text-start text-headline-semibold text-text-primary transition-colors duration-150 hover:text-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                        >
                            {employee.name || 'Unnamed'}
                        </button>
                        <span className="inline-flex items-center gap-1 truncate text-caption-1-regular text-text-secondary tabular-nums">
                            {employee.mobile_number ? (
                                <>
                                    <RiPhoneLine className="size-3 shrink-0" aria-hidden />
                                    {employee.mobile_number}
                                </>
                            ) : (
                                subMeta
                            )}
                        </span>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                    <Chip variant="caption" color={statusDisplay.chipColor} className="gap-1">
                        {employee.status !== 'Resigned' && (
                            <StatusDot color={statusDisplay.dotColor} halo={false} />
                        )}
                        {employee.status}
                    </Chip>

                    <Dropdown>
                        <DropdownTrigger
                            aria-label={`More actions for ${employee.name}`}
                            className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 ease hover:bg-background-secondary-default hover:text-text-primary active:bg-background-secondary-hover"
                        >
                            <RiMore2Fill className="size-4" aria-hidden />
                        </DropdownTrigger>
                        <DropdownPopover
                            aria-label="Employee actions"
                            placement="bottom end"
                            variant="compact"
                        >
                            <DropdownGroup>
                                <DropdownItem onSelect={onEdit}>
                                    {isResignedView ? (
                                        <RiEyeLine
                                            className="size-4 text-foreground-icon-secondary"
                                            aria-hidden
                                        />
                                    ) : (
                                        <RiEditLine
                                            className="size-4 text-foreground-icon-secondary"
                                            aria-hidden
                                        />
                                    )}
                                    <span>{isResignedView ? 'View profile' : 'Edit details'}</span>
                                </DropdownItem>
                                {!isResignedView && (
                                    <DropdownItem onSelect={onResign}>
                                        <RiLogoutBoxRLine
                                            className="size-4 text-foreground-icon-secondary"
                                            aria-hidden
                                        />
                                        <span>Mark as resigned</span>
                                    </DropdownItem>
                                )}
                                <DropdownDivider />
                                <DropdownItem
                                    onSelect={onDelete}
                                    className="text-text-error-primary hover:bg-background-tertiary-error"
                                >
                                    <RiDeleteBin6Line className="size-4" aria-hidden />
                                    <span>Delete employee</span>
                                </DropdownItem>
                            </DropdownGroup>
                        </DropdownPopover>
                    </Dropdown>
                </div>
            </div>

            {/* Tight 2-Column Metric Strip */}
            <div className="grid grid-cols-2 divide-x divide-separator-border rounded-2xl bg-background-secondary-default px-3.5 py-2.5">
                <div className="flex min-w-0 flex-col gap-0.5 pe-3">
                    <span className="text-caption-1-regular text-text-tertiary">Pay / day</span>
                    <span className="truncate text-title-2-semibold text-text-primary tabular-nums">
                        {formatPerDayPay(employee.per_day_salary)}
                    </span>
                </div>
                <div className="flex min-w-0 flex-col justify-between gap-0.5 ps-3.5">
                    <span className="text-caption-1-regular text-text-tertiary">Shift</span>
                    <span className="truncate text-body-2-medium text-text-primary tabular-nums">
                        {formatShiftRange(employee.shift_start_time, employee.shift_end_time, 'No shift')}
                    </span>
                </div>
            </div>

            {/* Compact Footer Row */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                    {canDrag && (
                        <RiDraggable
                            className="size-4 shrink-0 text-foreground-icon-quaternary opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                            aria-hidden
                        />
                    )}
                    {employee.hasActiveLoan ? (
                        <Chip variant="caption" color="orange" className="py-0.5">
                            Loan active
                        </Chip>
                    ) : (
                        <span className="truncate text-caption-1-regular text-text-tertiary">
                            {subMeta}
                        </span>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                        variant="secondary"
                        size="small"
                        leadingIcon={isResignedView ? RiEyeLine : RiEditLine}
                        onClick={onEdit}
                    >
                        {isResignedView ? 'Profile' : 'Edit'}
                    </Button>
                    <Button
                        variant="secondary"
                        size="small"
                        leadingIcon={RiBankCardLine}
                        onClick={onManageLoans}
                        className={
                            employee.hasActiveLoan
                                ? 'border-status-orange-background bg-status-orange-background text-status-orange-text'
                                : undefined
                        }
                    >
                        Loans
                    </Button>
                </div>
            </div>
        </article>
    );
};
