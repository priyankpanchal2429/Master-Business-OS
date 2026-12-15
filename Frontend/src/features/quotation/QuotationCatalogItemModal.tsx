import React, { useMemo, useRef, useState } from 'react';
import {
    RiAlertLine,
    RiBox3Line,
    RiCheckLine,
    RiDeleteBin6Line,
    RiLinksLine,
    RiSparklingLine,
    RiUploadCloud2Line,
} from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import { Label } from '@/components/base/input/label';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import {
    SegmentedControl,
    SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import { TextareaBase } from '@/components/base/textarea/textarea';
import { cx } from '@/utils/cx';
import {
    cleanDataUrlDarkBackground,
    compressImageFileToDataUrl,
} from '@/utils/imageCompression';
import { extractQuotationError } from './quotation.service';
import {
    formatInr,
    GRINDER_NET_OPTIONS,
    QUOTATION_CATEGORY_PRIORITY,
    QUOTATION_GST_RATES,
    type QuotationCatalogInput,
    type QuotationCatalogItem,
    type QuotationCatalogItemType,
    type QuotationGstRate,
} from './quotation.types';

interface QuotationCatalogItemModalProps {
    isOpen: boolean;
    editingItem: QuotationCatalogItem | null;
    form: QuotationCatalogInput;
    setForm: React.Dispatch<React.SetStateAction<QuotationCatalogInput>>;
    priceInput: string;
    setPriceInput: React.Dispatch<React.SetStateAction<string>>;
    existingCategories: string[];
    imageSourceMode: 'upload' | 'url';
    setImageSourceMode: React.Dispatch<React.SetStateAction<'upload' | 'url'>>;
    imagePreviewError: boolean;
    setImagePreviewError: React.Dispatch<React.SetStateAction<boolean>>;
    saving: boolean;
    onClose: () => void;
    onSubmit: (e: React.FormEvent) => Promise<void>;
    showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

/**
 * Compact BoardUI 2-column dialog for creating or editing Quotation machines & accessories
 * with zero wasted vertical whitespace and automatic light/dark token contrast.
 */
export const QuotationCatalogItemModal: React.FC<QuotationCatalogItemModalProps> = ({
    isOpen,
    editingItem,
    form,
    setForm,
    priceInput,
    setPriceInput,
    existingCategories,
    imageSourceMode,
    setImageSourceMode,
    imagePreviewError,
    setImagePreviewError,
    saving,
    onClose,
    onSubmit,
    showToast,
}) => {
    const [uploadingImage, setUploadingImage] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const categoryPresets = useMemo(() => {
        const seen = new Map<string, string>();
        for (const cat of [...QUOTATION_CATEGORY_PRIORITY, ...existingCategories]) {
            const clean = cat.trim();
            if (!clean) continue;
            const key = clean.toLowerCase();
            if (!seen.has(key)) seen.set(key, clean);
        }
        return Array.from(seen.values());
    }, [existingCategories]);

    const taxInclusiveTotal = useMemo(() => {
        const base = Number(priceInput || 0);
        if (!Number.isFinite(base) || base <= 0) return 0;
        const rate = form.gst_rate === 5 ? 0.05 : 0.18;
        return Math.round(base * (1 + rate));
    }, [priceInput, form.gst_rate]);

    const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingImage(true);
        try {
            const compressed = await compressImageFileToDataUrl(file, 800, 0.9, 'transparent');
            setImagePreviewError(false);
            setForm((prev) => ({ ...prev, image_url: compressed }));
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to process selected image'), 'error');
        } finally {
            setUploadingImage(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleCleanExistingBackground = async () => {
        if (!form.image_url || !form.image_url.trim().startsWith('data:image/')) {
            showToast('Background cleanup only works on uploaded photos', 'warning');
            return;
        }
        setUploadingImage(true);
        try {
            const cleaned = await cleanDataUrlDarkBackground(form.image_url, 800, 0.9, 'transparent');
            setImagePreviewError(false);
            setForm((prev) => ({ ...prev, image_url: cleaned }));
            showToast('Removed dark background', 'success');
        } catch (error) {
            showToast(extractQuotationError(error, 'Unable to clean background'), 'error');
        } finally {
            setUploadingImage(false);
        }
    };

    const isMachine = form.item_type === 'machine';

    const descriptionSection = (
        <div className="flex flex-1 flex-col gap-1">
            <Label htmlFor="qc-item-description" className="text-caption-1-medium text-text-secondary">
                Description &amp; specifications
            </Label>
            <TextareaBase
                id="qc-item-description"
                size="small"
                rows={isMachine ? 5 : 4}
                resize="none"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Additional notes, dimensions, material grade..."
                fieldClassName="flex-1 min-h-[104px]"
                className="h-full"
            />
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
            size="xl"
            modalClassName="max-w-4xl"
            isDismissable={!saving}
        >
            {({ close }) => (
                <>
                    <ModalHeader
                        icon={RiBox3Line}
                        title={editingItem ? 'Edit Quotation Item' : 'Add Machine or Accessory'}
                        description="Catalog pricing, group, specs & picker photo."
                        showCloseButton={!saving}
                        className="border-b border-separator-border pb-3"
                    >
                        <div className="mt-2 flex items-center justify-between gap-2">
                            <SegmentedControl
                                aria-label="Catalog item type"
                                selectedKeys={[form.item_type]}
                                onSelectionChange={(keys) => {
                                    const next = Array.from(keys)[0] as QuotationCatalogItemType | undefined;
                                    if (next === 'machine' || next === 'accessory') {
                                        setForm((prev) => ({ ...prev, item_type: next }));
                                    }
                                }}
                            >
                                <SegmentedControlItem id="machine">Machine</SegmentedControlItem>
                                <SegmentedControlItem id="accessory">Accessory</SegmentedControlItem>
                            </SegmentedControl>
                        </div>
                    </ModalHeader>

                    <ModalBody className="py-3">
                        <form
                            id="quotation-catalog-item-form"
                            onSubmit={onSubmit}
                            className="grid grid-cols-1 gap-4 lg:grid-cols-12"
                        >
                            {/* Left Column: Identity, Category, Rate & Specs */}
                            <div className="flex flex-col gap-3 lg:col-span-7">
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    <div className="flex flex-col gap-1">
                                        <Label isRequired htmlFor="qc-item-name">
                                            Item name
                                        </Label>
                                        <InputBase
                                            id="qc-item-name"
                                            size="small"
                                            required
                                            value={form.name}
                                            onChange={(e) =>
                                                setForm((prev) => ({ ...prev, name: e.target.value }))
                                            }
                                            placeholder={
                                                isMachine
                                                    ? 'e.g., Hammer Mill Grinder'
                                                    : 'e.g., Cyclone Dust Collector'
                                            }
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <Label htmlFor="qc-item-model">Model number</Label>
                                        <InputBase
                                            id="qc-item-model"
                                            size="small"
                                            value={form.model_number}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    model_number: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., REG-1816"
                                            className="font-mono"
                                        />
                                    </div>
                                </div>

                                {/* Category Group */}
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="qc-item-category">Category group</Label>
                                    <InputBase
                                        id="qc-item-category"
                                        size="small"
                                        value={form.machine_category}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                machine_category: e.target.value,
                                            }))
                                        }
                                        placeholder="e.g., Grinder, Grinder Conveyor, Mixer, Store Tank"
                                    />
                                    <div className="flex flex-wrap gap-1">
                                        {categoryPresets.map((cat) => {
                                            const active =
                                                form.machine_category.trim().toLowerCase() ===
                                                cat.toLowerCase();
                                            return (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    onClick={() =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            machine_category: cat,
                                                        }))
                                                    }
                                                    className={cx(
                                                        'rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
                                                        active
                                                            ? 'border-accent-600 bg-accent-600 text-white'
                                                            : 'border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary',
                                                    )}
                                                >
                                                    {cat}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Compact Pricing + GST Row */}
                                <div className="grid grid-cols-1 items-end gap-2.5 rounded-xl border border-separator-border bg-background-secondary-default p-2.5 sm:grid-cols-12">
                                    <div className="flex flex-col gap-1 sm:col-span-6">
                                        <Label isRequired htmlFor="qc-item-rate">
                                            Unit rate (₹)
                                        </Label>
                                        <InputBase
                                            id="qc-item-rate"
                                            size="small"
                                            type="number"
                                            min={0}
                                            step="any"
                                            required
                                            leadingAddon={
                                                <span className="ps-1.5 text-caption-1-semibold text-text-tertiary">
                                                    ₹
                                                </span>
                                            }
                                            value={priceInput}
                                            onChange={(e) => setPriceInput(e.target.value)}
                                            placeholder="0"
                                            className="font-semibold tabular-nums"
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1 sm:col-span-6">
                                        <div className="flex items-center justify-between gap-2">
                                            <Label className="text-caption-1-medium">GST rate</Label>
                                            {taxInclusiveTotal > 0 && (
                                                <span className="text-caption-1-regular text-text-secondary tabular-nums">
                                                    Incl:{' '}
                                                    <strong className="font-semibold text-text-primary">
                                                        {formatInr(taxInclusiveTotal)}
                                                    </strong>
                                                </span>
                                            )}
                                        </div>
                                        <SegmentedControl
                                            aria-label="GST rate"
                                            selectedKeys={[String(form.gst_rate)]}
                                            onSelectionChange={(keys) => {
                                                const next = Number(Array.from(keys)[0]);
                                                if (next === 5 || next === 18) {
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        gst_rate: next as QuotationGstRate,
                                                    }));
                                                }
                                            }}
                                            className="grid grid-cols-2"
                                        >
                                            {QUOTATION_GST_RATES.map((rate) => (
                                                <SegmentedControlItem key={rate} id={String(rate)}>
                                                    {rate}% GST
                                                </SegmentedControlItem>
                                            ))}
                                        </SegmentedControl>
                                    </div>
                                </div>

                                {isMachine ? (
                                    <div className="space-y-2 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-caption-1-semibold text-text-primary">
                                                Technical specs
                                            </span>
                                            <span className="text-[11px] text-text-tertiary">
                                                Shown on Quotation PDF
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                            <div className="flex flex-col gap-0.5">
                                                <Label
                                                    htmlFor="qc-motor"
                                                    className="text-[11px] text-text-secondary"
                                                >
                                                    Motor need
                                                </Label>
                                                <InputBase
                                                    id="qc-motor"
                                                    size="small"
                                                    value={form.motor_need}
                                                    onChange={(e) =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            motor_need: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="e.g., 20 HP"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-0.5">
                                                <Label
                                                    htmlFor="qc-cattle"
                                                    className="text-[11px] text-text-secondary"
                                                >
                                                    Cattle feed
                                                </Label>
                                                <InputBase
                                                    id="qc-cattle"
                                                    size="small"
                                                    value={form.capacity_cattle}
                                                    onChange={(e) =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            capacity_cattle: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="e.g., 500 kg/hr"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-0.5">
                                                <Label
                                                    htmlFor="qc-poultry"
                                                    className="text-[11px] text-text-secondary"
                                                >
                                                    Poultry feed
                                                </Label>
                                                <InputBase
                                                    id="qc-poultry"
                                                    size="small"
                                                    value={form.capacity_poultry}
                                                    onChange={(e) =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            capacity_poultry: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="e.g., 800 kg/hr"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                            <span className="text-[11px] font-medium text-text-secondary">
                                                Nets:
                                            </span>
                                            {GRINDER_NET_OPTIONS.map((option) => (
                                                <button
                                                    key={option}
                                                    type="button"
                                                    onClick={() =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            grinder_nets_included:
                                                                prev.grinder_nets_included === option
                                                                    ? ''
                                                                    : option,
                                                        }))
                                                    }
                                                    className={cx(
                                                        'rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors',
                                                        form.grinder_nets_included === option
                                                            ? 'border-accent-600 bg-accent-600 text-white'
                                                            : 'border-border-button-default bg-background-primary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary',
                                                    )}
                                                >
                                                    {option}
                                                </button>
                                            ))}
                                            <InputBase
                                                size="small"
                                                aria-label="Custom grinder nets included"
                                                value={form.grinder_nets_included}
                                                onChange={(e) =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        grinder_nets_included: e.target.value,
                                                    }))
                                                }
                                                placeholder="Custom (e.g., 4 Set)"
                                                fieldClassName="min-w-[100px] flex-1"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    descriptionSection
                                )}
                            </div>

                            {/* Right Column: Product Photo + Description (Machine) */}
                            <div className="flex flex-col gap-3 lg:col-span-5">
                                <div className="space-y-2 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-caption-1-semibold text-text-primary">
                                            Product photo
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <div className="inline-flex rounded-lg border border-border-button-default bg-background-primary-default p-0.5">
                                                {(['upload', 'url'] as const).map((mode) => (
                                                    <button
                                                        key={mode}
                                                        type="button"
                                                        onClick={() => {
                                                            setImageSourceMode(mode);
                                                            setImagePreviewError(false);
                                                        }}
                                                        className={cx(
                                                            'rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors',
                                                            imageSourceMode === mode
                                                                ? 'bg-accent-50 text-accent-700'
                                                                : 'text-text-secondary hover:text-text-primary',
                                                        )}
                                                    >
                                                        {mode === 'upload' ? 'Upload' : 'URL'}
                                                    </button>
                                                ))}
                                            </div>
                                            {form.image_url && (
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    variant="ghost"
                                                    iconOnly
                                                    leadingIcon={RiDeleteBin6Line}
                                                    aria-label="Remove product photo"
                                                    onClick={() => {
                                                        setImagePreviewError(false);
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            image_url: '',
                                                        }));
                                                    }}
                                                    className="text-text-error-primary"
                                                />
                                            )}
                                        </div>
                                    </div>

                                    {form.image_url && !imagePreviewError ? (
                                        <div className="flex h-32 items-center justify-center overflow-hidden rounded-lg border border-separator-border bg-white p-2">
                                            <img
                                                src={form.image_url}
                                                alt={form.name || 'Product preview'}
                                                onError={() => setImagePreviewError(true)}
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={uploadingImage || imageSourceMode === 'url'}
                                            onClick={() => {
                                                if (imageSourceMode === 'upload') {
                                                    fileInputRef.current?.click();
                                                }
                                            }}
                                            className={cx(
                                                'flex h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-3 text-center transition-colors',
                                                imagePreviewError
                                                    ? 'border-red-300 bg-background-tertiary-error text-text-error-primary'
                                                    : 'border-border-button-default bg-background-primary-default text-text-secondary hover:border-border-button-hover',
                                            )}
                                        >
                                            {imagePreviewError ? (
                                                <RiAlertLine className="size-5" aria-hidden />
                                            ) : imageSourceMode === 'url' ? (
                                                <RiLinksLine className="size-5" aria-hidden />
                                            ) : (
                                                <RiUploadCloud2Line className="size-5" aria-hidden />
                                            )}
                                            <span className="text-[11px] font-semibold">
                                                {imagePreviewError
                                                    ? 'Could not load image from URL'
                                                    : imageSourceMode === 'url'
                                                      ? 'Paste image link below'
                                                      : uploadingImage
                                                        ? 'Processing image...'
                                                        : 'Click to upload photo'}
                                            </span>
                                        </button>
                                    )}

                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageFileSelect}
                                        className="hidden"
                                    />

                                    {imageSourceMode === 'upload' ? (
                                        <div className="flex gap-1.5">
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="secondary"
                                                leadingIcon={RiUploadCloud2Line}
                                                disabled={uploadingImage}
                                                onClick={() => fileInputRef.current?.click()}
                                                className="flex-1"
                                            >
                                                {form.image_url ? 'Change photo' : 'Choose photo'}
                                            </Button>
                                            {form.image_url.trim().startsWith('data:image/') && (
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="secondary"
                                                    leadingIcon={RiSparklingLine}
                                                    disabled={uploadingImage}
                                                    onClick={handleCleanExistingBackground}
                                                >
                                                    Clean BG
                                                </Button>
                                            )}
                                        </div>
                                    ) : (
                                        <InputBase
                                            size="small"
                                            type="url"
                                            aria-label="Image URL"
                                            value={
                                                form.image_url.trim().startsWith('data:')
                                                    ? ''
                                                    : form.image_url
                                            }
                                            onChange={(e) => {
                                                setImagePreviewError(false);
                                                setForm((prev) => ({
                                                    ...prev,
                                                    image_url: e.target.value,
                                                }));
                                            }}
                                            placeholder="https://example.com/machine.jpg"
                                        />
                                    )}
                                </div>

                                {isMachine && descriptionSection}
                            </div>
                        </form>
                    </ModalBody>

                    <ModalFooter className="border-t border-separator-border pt-3">
                        <Button
                            type="button"
                            variant="secondary"
                            size="small"
                            disabled={saving}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="quotation-catalog-item-form"
                            size="small"
                            leadingIcon={RiCheckLine}
                            disabled={saving}
                        >
                            {saving
                                ? 'Saving...'
                                : editingItem
                                  ? 'Save Changes'
                                  : 'Add to Catalog'}
                        </Button>
                    </ModalFooter>
                </>
            )}
        </Modal>
    );
};
