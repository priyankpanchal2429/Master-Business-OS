import React, { useEffect, useMemo, useState } from 'react';
import { RiCheckDoubleLine, RiTruckLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { NumberField } from '@/components/base/number-field/number-field';
import { Textarea } from '@/components/base/textarea/textarea';
import {
    formatModelAndSize,
    normalizeVendorName,
    type CompleteFloorOrderInput,
    type FloorOrder,
} from '../floorOrder.service';

interface CompleteFloorOrderModalProps {
    orders: FloorOrder[];
    isSubmitting?: boolean;
    onClose: () => void;
    onConfirm: (items: CompleteFloorOrderInput[], completionNotes: string) => Promise<void>;
}

/**
 * Arrival confirmation dialog pre-filled with ordered quantities so users can mark one item
 * or an entire vendor batch as completed/arrived in one step while logging delivery notes.
 */
export const CompleteFloorOrderModal: React.FC<CompleteFloorOrderModalProps> = ({
    orders,
    isSubmitting = false,
    onClose,
    onConfirm,
}) => {
    const [receivedByOrderId, setReceivedByOrderId] = useState<Record<string, number>>({});
    const [completionNotes, setCompletionNotes] = useState('');

    useEffect(() => {
        if (orders.length === 0) return;
        const initialQty: Record<string, number> = {};
        for (const order of orders) {
            initialQty[order._id] = order.quantity;
        }
        setReceivedByOrderId(initialQty);
        setCompletionNotes('');
    }, [orders]);

    const summary = useMemo(() => {
        let orderedTotal = 0;
        let receivedTotal = 0;
        for (const order of orders) {
            orderedTotal += Number(order.quantity) || 0;
            const rec = receivedByOrderId[order._id];
            receivedTotal += Number.isFinite(rec) ? rec : Number(order.quantity) || 0;
        }
        const uniqueVendors = Array.from(
            new Set(orders.map((o) => normalizeVendorName(o.vendor_name))),
        );
        return { orderedTotal, receivedTotal, uniqueVendors };
    }, [orders, receivedByOrderId]);

    const isOpen = orders.length > 0;
    const isSingle = orders.length === 1;
    const vendorLabel =
        summary.uniqueVendors.length === 1
            ? summary.uniqueVendors[0]
            : `${summary.uniqueVendors.length} vendors`;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting || orders.length === 0) return;
        const items: CompleteFloorOrderInput[] = orders.map((order) => {
            const val = receivedByOrderId[order._id];
            return {
                id: order._id,
                received_quantity: Number.isFinite(val) ? Math.max(0, Math.round(val)) : order.quantity,
            };
        });
        await onConfirm(items, completionNotes.trim());
    };

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={(open) => {
                if (!open && !isSubmitting) onClose();
            }}
            size={isSingle ? 'md' : 'lg'}
            isDismissable={!isSubmitting}
        >
            {({ close }) => (
                <>
                    <ModalHeader
                        icon={RiTruckLine}
                        title={
                            isSingle
                                ? `Mark "${orders[0]?.item_name}" as arrived`
                                : `Mark ${orders.length} orders as arrived`
                        }
                        description={`${vendorLabel} · ${summary.orderedTotal} total ordered qty`}
                        showCloseButton={!isSubmitting}
                    />
                    <ModalBody>
                        <form
                            id="complete-floor-order-form"
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4 pt-1"
                        >
                            <div className="flex max-h-64 flex-col divide-y divide-separator-border overflow-y-auto rounded-2xl border border-border-button-default bg-background-primary-default">
                                {orders.map((order) => {
                                    const spec = formatModelAndSize(order);
                                    const currentReceived =
                                        receivedByOrderId[order._id] ?? order.quantity;
                                    const isShort = currentReceived < order.quantity;
                                    return (
                                        <div
                                            key={order._id}
                                            className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="truncate text-body-medium text-text-primary">
                                                        {order.item_name}
                                                    </span>
                                                    {isShort && (
                                                        <Chip variant="caption" color="yellow">
                                                            Short ({currentReceived}/{order.quantity})
                                                        </Chip>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 truncate text-caption-1-regular text-text-secondary">
                                                    {spec !== '-' ? `${spec} · ` : ''}
                                                    {normalizeVendorName(order.vendor_name)} · Ordered:{' '}
                                                    <span className="font-medium text-text-primary tabular-nums">
                                                        {order.quantity}
                                                    </span>
                                                </p>
                                            </div>

                                            <div className="w-full shrink-0 sm:w-36">
                                                <NumberField
                                                    size="small"
                                                    aria-label={`Received quantity for ${order.item_name}`}
                                                    minValue={0}
                                                    step={1}
                                                    value={currentReceived}
                                                    onChange={(val) =>
                                                        setReceivedByOrderId((prev) => ({
                                                            ...prev,
                                                            [order._id]: Number.isFinite(val)
                                                                ? Math.max(0, Math.round(val))
                                                                : 0,
                                                        }))
                                                    }
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <Textarea
                                size="small"
                                label="Delivery / Arrival note (Optional)"
                                placeholder="e.g. Challan #412, received in full"
                                rows={2}
                                value={completionNotes}
                                onChange={setCompletionNotes}
                            />
                        </form>
                    </ModalBody>
                    <ModalFooter>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={isSubmitting}
                            onClick={() => {
                                onClose();
                                close();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="complete-floor-order-form"
                            disabled={isSubmitting}
                            leadingIcon={RiCheckDoubleLine}
                        >
                            {isSubmitting
                                ? 'Saving...'
                                : isSingle
                                  ? 'Confirm arrival'
                                  : `Confirm ${orders.length} arrivals`}
                        </Button>
                    </ModalFooter>
                </>
            )}
        </Modal>
    );
};
