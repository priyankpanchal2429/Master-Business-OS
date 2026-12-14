import React, { useEffect, useState } from 'react';
import { RiAddLine, RiFileList3Line } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Input, InputBase } from '@/components/base/input/input';
import { Label } from '@/components/base/input/label';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { NumberField } from '@/components/base/number-field/number-field';
import { Select, SelectItem } from '@/components/base/select/select';
import type { InventoryItem } from '../inventory.service';
import { formatModelAndSize, normalizeVendorName } from '../floorOrder.service';

const CUSTOM_ITEM_KEY = '__CUSTOM_ITEM__';

export interface AddFloorOrderSubmitPayload {
    inventory_item_id: string | null;
    item_name: string;
    sku: string;
    model_number: string;
    size: string;
    vendor_name: string;
    quantity: number;
    notes: string;
}

interface AddFloorOrderModalProps {
    isOpen: boolean;
    isSubmitting: boolean;
    inventoryItems: InventoryItem[];
    vendorSuggestions: string[];
    onClose: () => void;
    onSubmit: (payload: AddFloorOrderSubmitPayload) => Promise<void>;
}

/** Focused BoardUI Modal for quickly adding a catalog or custom Floor Order request. */
export const AddFloorOrderModal: React.FC<AddFloorOrderModalProps> = ({
    isOpen,
    isSubmitting,
    inventoryItems,
    vendorSuggestions,
    onClose,
    onSubmit,
}) => {
    const [selectedCatalogId, setSelectedCatalogId] = useState('');
    const [itemName, setItemName] = useState('');
    const [spec, setSpec] = useState('');
    const [vendorName, setVendorName] = useState('');
    const [qty, setQty] = useState<number>(1);
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setSelectedCatalogId('');
        setItemName('');
        setSpec('');
        setVendorName('');
        setQty(1);
        setNotes('');
    }, [isOpen]);

    const handleCatalogSelect = (catalogId: string) => {
        const nextId = catalogId === CUSTOM_ITEM_KEY ? '' : catalogId;
        setSelectedCatalogId(nextId);
        const found = inventoryItems.find((i) => i._id === nextId);
        if (found) {
            setItemName(found.name);
            setSpec(formatModelAndSize(found));
            setVendorName(found.vendor_name || '');
        }
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = itemName.trim();
        if (!trimmedName || isSubmitting) return;

        const matched = selectedCatalogId
            ? inventoryItems.find((i) => i._id === selectedCatalogId)
            : undefined;

        await onSubmit({
            inventory_item_id: matched ? matched._id : null,
            item_name: trimmedName,
            sku: matched?.sku || '',
            model_number: matched?.model_number || (spec !== '-' ? spec.trim() : ''),
            size: matched?.size || '',
            vendor_name: normalizeVendorName(vendorName),
            quantity: Math.max(1, Math.round(Number(qty) || 1)),
            notes: notes.trim(),
        });
    };

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={(open) => {
                if (!open && !isSubmitting) onClose();
            }}
            size="md"
            isDismissable={!isSubmitting}
        >
            {({ close }) => (
                <>
                    <ModalHeader
                        icon={RiFileList3Line}
                        title="Add floor order item"
                        description="Pick from inventory catalog or enter a custom item."
                        showCloseButton={!isSubmitting}
                    />
                    <ModalBody>
                        <datalist id="floor-order-modal-vendor-list">
                            {vendorSuggestions.map((v) => (
                                <option key={v} value={v} />
                            ))}
                        </datalist>

                        <form
                            id="add-floor-order-form"
                            onSubmit={handleFormSubmit}
                            className="flex flex-col gap-3.5 pt-1"
                        >
                            <Select
                                size="sm"
                                label="Catalog item (optional)"
                                selectedKey={selectedCatalogId || CUSTOM_ITEM_KEY}
                                onSelectionChange={(key) => handleCatalogSelect(String(key))}
                            >
                                <SelectItem id={CUSTOM_ITEM_KEY}>Custom / Manual item</SelectItem>
                                {inventoryItems.map((item) => (
                                    <SelectItem key={item._id} id={item._id}>
                                        {`${item.name}${item.model_number ? ` (${item.model_number})` : ''} — ${item.vendor_name || 'No vendor'}`}
                                    </SelectItem>
                                ))}
                            </Select>

                            <Input
                                size="small"
                                label="Item name"
                                isRequired
                                autoFocus
                                placeholder="e.g. Pillow Block Bearing UCP 208"
                                value={itemName}
                                onChange={setItemName}
                            />

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="flex flex-col gap-1 sm:col-span-2">
                                    <Label>Vendor name</Label>
                                    <InputBase
                                        size="small"
                                        aria-label="Vendor name"
                                        placeholder="Supplier / Vendor"
                                        list="floor-order-modal-vendor-list"
                                        value={vendorName}
                                        onChange={(e) => setVendorName(e.target.value)}
                                    />
                                </div>

                                <NumberField
                                    size="small"
                                    label="Qty"
                                    minValue={1}
                                    value={qty}
                                    onChange={(val) =>
                                        setQty(Number.isFinite(val) ? Math.max(1, val) : 1)
                                    }
                                />
                            </div>

                            <Input
                                size="small"
                                label="Notes (optional)"
                                placeholder="Machine name, size, or urgency note"
                                value={notes}
                                onChange={setNotes}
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
                            form="add-floor-order-form"
                            disabled={isSubmitting || !itemName.trim()}
                            leadingIcon={RiAddLine}
                        >
                            {isSubmitting ? 'Adding...' : 'Add item'}
                        </Button>
                    </ModalFooter>
                </>
            )}
        </Modal>
    );
};
