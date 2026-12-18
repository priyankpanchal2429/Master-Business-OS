import React, { useEffect, useState } from 'react';
import {
    RiArrowGoBackLine,
    RiCheckDoubleLine,
    RiDeleteBin6Line,
    RiEditLine,
    RiFileTextLine,
    RiStore2Line,
    RiUserLine,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button } from '@/components/base/buttons/button';
import { Divider } from '@/components/base/divider/divider';
import {
    Drawer,
    DrawerBody,
    DrawerFooter,
    DrawerHeader,
} from '@/components/base/drawer/drawer';
import { cx } from '@/utils/cx';
import {
    formatFloorOrderTimestamp,
    formatModelAndSize,
    getEffectiveReceivedQty,
    normalizeVendorName,
    type FloorOrder,
} from '../floorOrder.service';
import { FloorOrderStatusChip } from './FloorOrderStatusChip';
import { sanitizeRequesterLabel } from '../floorOrderRequester';

interface FloorOrderDetailDrawerProps {
    order: FloorOrder | null;
    vendorOptions?: string[];
    onUpdateVendor?: (order: FloorOrder, vendorName: string) => Promise<void>;
    onClose: () => void;
    onRequestComplete: (order: FloorOrder) => void;
    onReopenToOrdered: (order: FloorOrder) => void;
    onRequestDelete: (order: FloorOrder) => void;
}

const CUSTOM_VENDOR_SENTINEL = '__CUSTOM_VENDOR__';

interface TimelineStep {
    label: string;
    timestamp: string;
    actor?: string;
    reached: boolean;
    dotColor: 'green' | 'yellow' | 'indigo';
}

/** Slide-over detail viewer inspecting lifecycle timestamps, quantities, and delivery notes. */
export const FloorOrderDetailDrawer: React.FC<FloorOrderDetailDrawerProps> = ({
    order,
    vendorOptions = [],
    onUpdateVendor,
    onClose,
    onRequestComplete,
    onReopenToOrdered,
    onRequestDelete,
}) => {
    const [editingVendor, setEditingVendor] = useState(false);
    const [typingCustomVendor, setTypingCustomVendor] = useState(false);
    const [draftVendor, setDraftVendor] = useState('');
    const [savingVendor, setSavingVendor] = useState(false);

    useEffect(() => {
        setEditingVendor(false);
        setTypingCustomVendor(false);
        setSavingVendor(false);
        setDraftVendor(
            order ? (normalizeVendorName(order.vendor_name) === 'Unassigned Vendor' ? '' : normalizeVendorName(order.vendor_name)) : '',
        );
    }, [order?._id, order?.vendor_name]);

    const isCompleted = order?.status === 'COMPLETED';
    const isOrdered = order?.status === 'ORDERED';
    const orderedQty = order?.quantity ?? 0;
    const receivedQty = order ? getEffectiveReceivedQty(order) : 0;
    const hasShortfall = isCompleted && receivedQty < orderedQty;
    const specLabel = order ? formatModelAndSize(order) : '-';
    const vendorLabel = order ? normalizeVendorName(order.vendor_name) : '';

    const handleSaveVendor = async () => {
        if (!order || !onUpdateVendor || savingVendor) return;
        const nextVendor = normalizeVendorName(draftVendor);
        if (nextVendor === vendorLabel) {
            setEditingVendor(false);
            return;
        }
        setSavingVendor(true);
        try {
            await onUpdateVendor(order, nextVendor === 'Unassigned Vendor' ? '' : nextVendor);
            setEditingVendor(false);
            setTypingCustomVendor(false);
        } finally {
            setSavingVendor(false);
        }
    };

    const timeline: TimelineStep[] = order
        ? [
              {
                  label: 'Requested from Floor',
                  timestamp: formatFloorOrderTimestamp(order.createdAt),
                  actor: sanitizeRequesterLabel(order.requested_by),
                  reached: true,
                  dotColor: 'yellow',
              },
              {
                  label: 'Marked Ordered with Vendor',
                  timestamp: order.ordered_at
                      ? formatFloorOrderTimestamp(order.ordered_at)
                      : isCompleted
                        ? 'Skipped / local purchase'
                        : 'Awaiting PO dispatch',
                  reached: Boolean(order.ordered_at) || isOrdered,
                  dotColor: 'indigo',
              },
              {
                  label: 'Arrived / Completed',
                  timestamp: isCompleted
                      ? formatFloorOrderTimestamp(order.completed_at)
                      : 'Pending arrival',
                  actor: isCompleted && order.completed_by ? order.completed_by : undefined,
                  reached: isCompleted,
                  dotColor: 'green',
              },
          ]
        : [];

    return (
        <Drawer
            isOpen={Boolean(order)}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
            placement="end"
            size="md"
        >
            {({ close }) =>
                order ? (
                    <>
                        <DrawerHeader
                            title={order.item_name}
                            description={
                                specLabel !== '-'
                                    ? `Spec: ${specLabel}`
                                    : 'Floor order item details'
                            }
                        />

                        <DrawerBody>
                            <div className="flex flex-col gap-5">
                                {/* Status + Vendor Overview */}
                                <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-3.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <RiStore2Line
                                                className="size-4 shrink-0 text-foreground-icon-secondary"
                                                aria-hidden
                                            />
                                            <span className="truncate text-body-medium text-text-primary">
                                                {vendorLabel}
                                            </span>
                                            {onUpdateVendor && !editingVendor && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const initial = vendorLabel === 'Unassigned Vendor' ? '' : vendorLabel;
                                                        setDraftVendor(initial);
                                                        setTypingCustomVendor(
                                                            Boolean(initial) &&
                                                                vendorOptions.length > 0 &&
                                                                !vendorOptions.some(
                                                                    (v) => v.toLowerCase() === initial.toLowerCase(),
                                                                ),
                                                        );
                                                        setEditingVendor(true);
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-primary-hover hover:text-text-primary"
                                                    title="Change vendor"
                                                    aria-label="Change vendor"
                                                >
                                                    <RiEditLine className="size-3.5" aria-hidden />
                                                    <span>Change</span>
                                                </button>
                                            )}
                                        </div>
                                        <FloorOrderStatusChip status={order.status} />
                                    </div>

                                    {editingVendor && (
                                        <div className="flex flex-wrap items-center gap-2 border-t border-separator-border pt-2.5">
                                            {vendorOptions.length > 0 && !typingCustomVendor ? (
                                                <select
                                                    value={
                                                        vendorOptions.find(
                                                            (v) => v.toLowerCase() === draftVendor.trim().toLowerCase(),
                                                        ) || ''
                                                    }
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        if (val === CUSTOM_VENDOR_SENTINEL) {
                                                            setTypingCustomVendor(true);
                                                            setDraftVendor('');
                                                        } else {
                                                            setDraftVendor(val);
                                                        }
                                                    }}
                                                    aria-label="Select vendor for floor order"
                                                    className="h-8 min-w-[180px] flex-1 rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-body-2-medium text-text-primary focus:ring-2 focus:ring-border-focus-ring focus:outline-none"
                                                >
                                                    <option value="">Unassigned Vendor</option>
                                                    {vendorOptions.map((v) => (
                                                        <option key={v} value={v}>
                                                            {v}
                                                        </option>
                                                    ))}
                                                    <option value={CUSTOM_VENDOR_SENTINEL}>
                                                        + Type custom vendor...
                                                    </option>
                                                </select>
                                            ) : (
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    value={draftVendor}
                                                    onChange={(e) => setDraftVendor(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            void handleSaveVendor();
                                                        }
                                                    }}
                                                    placeholder="Vendor / supplier name"
                                                    aria-label="Vendor name"
                                                    className="h-8 min-w-[180px] flex-1 rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-body-2-medium text-text-primary focus:ring-2 focus:ring-border-focus-ring focus:outline-none"
                                                />
                                            )}
                                            <Button
                                                type="button"
                                                size="small"
                                                onClick={() => void handleSaveVendor()}
                                                disabled={savingVendor}
                                            >
                                                {savingVendor ? 'Saving...' : 'Save'}
                                            </Button>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="secondary"
                                                onClick={() => {
                                                    setEditingVendor(false);
                                                    setTypingCustomVendor(false);
                                                }}
                                            >
                                                Cancel
                                            </Button>
                                        </div>
                                    )}
                                </div>

                                {/* Quantity Summary Tiles */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-primary-default p-3.5">
                                        <span className="text-caption-1-medium text-text-tertiary">
                                            Ordered Qty
                                        </span>
                                        <span className="text-title-3-semibold text-text-primary tabular-nums">
                                            {orderedQty}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-primary-default p-3.5">
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="text-caption-1-medium text-text-tertiary">
                                                Received Qty
                                            </span>
                                            {hasShortfall && (
                                                <Chip variant="caption" color="yellow">
                                                    Short
                                                </Chip>
                                            )}
                                        </div>
                                        <span className="text-title-3-semibold text-text-primary tabular-nums">
                                            {isCompleted ? receivedQty : '—'}
                                        </span>
                                    </div>
                                </div>

                                {/* Lifecycle Timeline */}
                                <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4">
                                    <span className="text-caption-1-semibold text-text-tertiary">
                                        Order timeline
                                    </span>
                                    <div className="flex flex-col gap-3">
                                        {timeline.map((step, index) => (
                                            <div key={step.label} className="relative flex gap-3">
                                                <div className="flex flex-col items-center pt-1">
                                                    {step.reached ? (
                                                        <StatusDot color={step.dotColor} halo />
                                                    ) : (
                                                        <span
                                                            aria-hidden
                                                            className="m-0.5 size-2 rounded-full border border-border-button-default bg-background-secondary-default"
                                                        />
                                                    )}
                                                    {index < timeline.length - 1 && (
                                                        <span
                                                            aria-hidden
                                                            className="mt-1.5 h-full w-px bg-separator-border"
                                                        />
                                                    )}
                                                </div>
                                                <div
                                                    className={cx(
                                                        'flex min-w-0 flex-1 flex-col gap-0.5',
                                                        index < timeline.length - 1 && 'pb-2',
                                                    )}
                                                >
                                                    <span
                                                        className={cx(
                                                            'text-body-medium',
                                                            step.reached
                                                                ? 'text-text-primary'
                                                                : 'text-text-tertiary',
                                                        )}
                                                    >
                                                        {step.label}
                                                    </span>
                                                    <span className="text-caption-1-regular text-text-secondary tabular-nums">
                                                        {step.timestamp}
                                                    </span>
                                                    {step.actor && (
                                                        <span className="inline-flex items-center gap-1 text-caption-1-regular text-text-tertiary">
                                                            <RiUserLine className="size-3 shrink-0" aria-hidden />
                                                            <span>{step.actor}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Request & Delivery Notes */}
                                <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4">
                                    <div className="flex items-center gap-1.5 text-caption-1-semibold text-text-tertiary">
                                        <RiFileTextLine className="size-3.5" aria-hidden />
                                        <span>Notes</span>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <span className="text-caption-1-medium text-text-tertiary">
                                            Request note
                                        </span>
                                        <p className="text-body-regular text-text-primary">
                                            {order.notes || 'No request notes'}
                                        </p>
                                    </div>
                                    {isCompleted && (
                                        <>
                                            <Divider />
                                            <div className="flex flex-col gap-1">
                                                <span className="text-caption-1-medium text-text-tertiary">
                                                    Arrival / Delivery note
                                                </span>
                                                <p className="text-body-regular text-text-primary">
                                                    {order.completion_notes || 'No delivery notes recorded'}
                                                </p>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </DrawerBody>

                        <DrawerFooter className="sm:justify-between">
                            <Button
                                type="button"
                                variant="ghost"
                                leadingIcon={RiDeleteBin6Line}
                                onClick={() => {
                                    onRequestDelete(order);
                                    close();
                                }}
                            >
                                Delete
                            </Button>
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                {isCompleted ? (
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        leadingIcon={RiArrowGoBackLine}
                                        onClick={() => onReopenToOrdered(order)}
                                    >
                                        Reopen to Ordered
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        leadingIcon={RiCheckDoubleLine}
                                        onClick={() => {
                                            close();
                                            onRequestComplete(order);
                                        }}
                                    >
                                        Mark Arrived
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant={isCompleted ? 'primary' : 'secondary'}
                                    onClick={close}
                                >
                                    Close
                                </Button>
                            </div>
                        </DrawerFooter>
                    </>
                ) : null
            }
        </Drawer>
    );
};
