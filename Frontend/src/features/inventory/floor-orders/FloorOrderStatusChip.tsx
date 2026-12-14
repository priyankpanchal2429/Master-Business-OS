import React from 'react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { cx } from '@/utils/cx';
import type { FloorOrderStatus } from '../floorOrder.service';

const STATUS_DISPLAY: Record<
    FloorOrderStatus,
    { label: string; chipColor: ChipColor; dotColor: 'yellow' | 'indigo' | 'green' }
> = {
    PENDING: { label: 'Pending', chipColor: 'yellow', dotColor: 'yellow' },
    ORDERED: { label: 'Ordered', chipColor: 'blue', dotColor: 'indigo' },
    COMPLETED: { label: 'Arrived', chipColor: 'lime', dotColor: 'green' },
};

interface FloorOrderStatusChipProps {
    status: FloorOrderStatus;
    className?: string;
}

/** Single source of truth for displaying FloorOrder workflow status pills. */
export const FloorOrderStatusChip: React.FC<FloorOrderStatusChipProps> = ({ status, className }) => {
    const config = STATUS_DISPLAY[status] ?? STATUS_DISPLAY.PENDING;
    return (
        <Chip variant="caption" color={config.chipColor} className={cx('gap-1.5', className)}>
            <StatusDot color={config.dotColor} halo={false} />
            <span>{config.label}</span>
        </Chip>
    );
};
