import React, { useMemo, useRef, useState } from 'react';
import { RiLinksLine, RiSparklingLine } from '@remixicon/react';
import { Icons } from '@/components/Icons';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
    cleanDataUrlDarkBackground,
    compressImageFileToDataUrl,
} from '@/utils/imageCompression';
import { extractQuotationError } from './quotation.service';
import {
    formatInr,
    GRINDER_NET_OPTIONS,
    MAX_CATALOG_GALLERY_IMAGES,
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

const INPUT_CLASS =
    'w-full h-9 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg px-3 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted outline-none transition-colors focus:border-primary focus:bg-white dark:focus:bg-dark-card focus:ring-2 focus:ring-primary/15';

const COMPACT_INPUT_CLASS =
    'w-full h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 text-xs font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15';

const SECTION_CARD_CLASS =
    'rounded-xl border border-slate-200/80 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg/70 p-3';

const LABEL_CLASS =
    'block text-xs font-semibold text-slate-700 dark:text-slate-200';

const ITEM_TYPES: Array<{ id: QuotationCatalogItemType; label: string }> = [
    { id: 'machine', label: 'Machine' },
    { id: 'accessory', label: 'Accessory' },
];

/**
 * Compact 2-column MasterOS-native modal for creating and editing Quotation
 * catalog items, aligned with Quotation card surfaces and global light/dark tokens.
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
    const [galleryUrlInput, setGalleryUrlInput] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const galleryFileInputRef = useRef<HTMLInputElement>(null);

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

    const galleryImages = form.gallery_images || [];

    const handleGalleryFilesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const remaining = MAX_CATALOG_GALLERY_IMAGES - galleryImages.length;
        if (remaining <= 0) {
            showToast(`Up to ${MAX_CATALOG_GALLERY_IMAGES} extra photos allowed`, 'warning');
            return;
        }

        setUploadingImage(true);
        try {
            const toProcess = files.slice(0, remaining);
            const compressed = await Promise.all(
                toProcess.map((file) => compressImageFileToDataUrl(file, 800, 0.88, 'transparent'))
            );
            setForm((prev) => ({
                ...prev,
                gallery_images: [...(prev.gallery_images || []), ...compressed].slice(
                    0,
                    MAX_CATALOG_GALLERY_IMAGES
                ),
            }));
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to process gallery image'), 'error');
        } finally {
            setUploadingImage(false);
            if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
        }
    };

    const handleAddGalleryUrl = () => {
        const url = galleryUrlInput.trim();
        if (!url) return;
        if (galleryImages.length >= MAX_CATALOG_GALLERY_IMAGES) {
            showToast(`Up to ${MAX_CATALOG_GALLERY_IMAGES} extra photos allowed`, 'warning');
            return;
        }
        if (!/^https?:\/\//i.test(url)) {
            showToast('Enter a valid http:// or https:// URL', 'warning');
            return;
        }
        setForm((prev) => ({
            ...prev,
            gallery_images: [...(prev.gallery_images || []), url],
        }));
        setGalleryUrlInput('');
    };

    const handleRemoveGalleryImage = (index: number) => {
        setForm((prev) => ({
            ...prev,
            gallery_images: (prev.gallery_images || []).filter((_, idx) => idx !== index),
        }));
    };

    const isMachine = form.item_type === 'machine';

    const descriptionSection = (
        <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="qc-item-description" className={LABEL_CLASS}>
                Description &amp; Specifications
            </label>
            <textarea
                id="qc-item-description"
                rows={isMachine ? 3 : 4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Additional notes, dimensions, material grade..."
                className="min-h-[86px] w-full flex-1 resize-none rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg p-3 text-xs leading-relaxed text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted outline-none transition-colors focus:border-primary focus:bg-white dark:focus:bg-dark-card focus:ring-2 focus:ring-primary/15"
            />
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => {
                if (!saving) onClose();
            }}
            size="xl"
            hideHeader
            persistent={saving}
            className="border border-slate-200/80 dark:border-dark-border"
        >
            {/* Compact 1-row Header matching MasterOS native dialogs */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 dark:border-dark-border px-5 py-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold leading-tight text-slate-900 dark:text-dark-text">
                            {editingItem ? 'Edit Quotation Item' : 'Add Machine or Accessory'}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-dark-muted">
                            Catalog pricing, group, specs &amp; picker photo
                        </p>
                    </div>

                    <div
                        role="radiogroup"
                        aria-label="Catalog item type"
                        className="inline-flex rounded-lg border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-bg p-0.5"
                    >
                        {ITEM_TYPES.map((option) => {
                            const active = form.item_type === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() =>
                                        setForm((prev) => ({ ...prev, item_type: option.id }))
                                    }
                                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                                        active
                                            ? 'bg-slate-900 text-white shadow-2xs dark:bg-white dark:text-slate-900'
                                            : 'text-slate-600 hover:text-slate-900 dark:text-dark-muted dark:hover:text-white'
                                    }`}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {!saving && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-dark-hover dark:hover:text-white transition-colors"
                        aria-label="Close modal"
                    >
                        <Icons.X className="h-4 w-4" />
                    </button>
                )}
            </div>

            <Modal.Body className="px-5 py-4">
                <form
                    id="quotation-catalog-item-form"
                    onSubmit={onSubmit}
                    className="grid grid-cols-1 gap-4 lg:grid-cols-12"
                >
                    {/* Left Column: Identity, Category, Rate & Technical Specs */}
                    <div className="flex flex-col gap-3 lg:col-span-6">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div className="flex flex-col gap-1">
                                <label htmlFor="qc-item-name" className={LABEL_CLASS}>
                                    Item Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="qc-item-name"
                                    type="text"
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
                                    className={INPUT_CLASS}
                                />
                            </div>

                            <div className="flex flex-col gap-1">
                                <label htmlFor="qc-item-model" className={LABEL_CLASS}>
                                    Model Number
                                </label>
                                <input
                                    id="qc-item-model"
                                    type="text"
                                    value={form.model_number}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            model_number: e.target.value,
                                        }))
                                    }
                                    placeholder="e.g., REG-1816"
                                    className={`${INPUT_CLASS} font-mono text-[13px]`}
                                />
                            </div>
                        </div>

                        {/* Category Group */}
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="qc-item-category" className={LABEL_CLASS}>
                                Category Group
                            </label>
                            <input
                                id="qc-item-category"
                                type="text"
                                value={form.machine_category}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        machine_category: e.target.value,
                                    }))
                                }
                                placeholder="e.g., Grinder, Grinder Conveyor, Mixer, Store Tank"
                                className={INPUT_CLASS}
                            />
                            <div className="flex flex-wrap gap-1.5">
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
                                            className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                                active
                                                    ? 'border-slate-900 bg-slate-900 text-white dark:border-primary dark:bg-primary'
                                                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-dark-border dark:bg-dark-bg dark:text-dark-muted dark:hover:text-white'
                                            }`}
                                        >
                                            {cat}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Compact Pricing + GST */}
                        <div className={`${SECTION_CARD_CLASS} grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12`}>
                            <div className="flex flex-col gap-1 sm:col-span-6">
                                <label htmlFor="qc-item-rate" className={LABEL_CLASS}>
                                    Unit Rate (₹) <span className="text-red-500">*</span>
                                </label>
                                <div className="flex h-9 items-center overflow-hidden rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                                    <span className="mr-1.5 text-xs font-bold text-slate-400 dark:text-dark-muted">
                                        ₹
                                    </span>
                                    <input
                                        id="qc-item-rate"
                                        type="number"
                                        min={0}
                                        step="any"
                                        required
                                        value={priceInput}
                                        onChange={(e) => setPriceInput(e.target.value)}
                                        placeholder="0"
                                        className="w-full bg-transparent text-sm font-bold tabular-nums text-slate-900 dark:text-dark-text outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-col gap-1 sm:col-span-6">
                                <div className="flex items-center justify-between gap-2">
                                    <span className={LABEL_CLASS}>GST Rate</span>
                                    {taxInclusiveTotal > 0 && (
                                        <span className="text-[11px] text-slate-500 dark:text-dark-muted tabular-nums">
                                            Incl:{' '}
                                            <strong className="font-bold text-slate-900 dark:text-dark-text">
                                                {formatInr(taxInclusiveTotal)}
                                            </strong>
                                        </span>
                                    )}
                                </div>
                                <div
                                    role="radiogroup"
                                    aria-label="GST rate"
                                    className="grid h-9 grid-cols-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-0.5"
                                >
                                    {QUOTATION_GST_RATES.map((rate) => {
                                        const active = form.gst_rate === rate;
                                        return (
                                            <button
                                                key={rate}
                                                type="button"
                                                role="radio"
                                                aria-checked={active}
                                                onClick={() =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        gst_rate: rate as QuotationGstRate,
                                                    }))
                                                }
                                                className={`rounded-lg text-xs font-semibold transition-all ${
                                                    active
                                                        ? 'bg-primary text-white shadow-2xs'
                                                        : 'text-slate-500 hover:text-slate-800 dark:text-dark-muted dark:hover:text-white'
                                                }`}
                                            >
                                                {rate}% GST
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {isMachine ? (
                            <div className={`${SECTION_CARD_CLASS} space-y-2.5`}>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-900 dark:text-dark-text">
                                        Technical Specs
                                    </span>
                                    <span className="text-[11px] text-slate-400 dark:text-dark-muted">
                                        Shown on Quotation PDF
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <div className="flex flex-col gap-1">
                                        <label
                                            htmlFor="qc-motor"
                                            className="text-[11px] font-medium text-slate-500 dark:text-dark-muted"
                                        >
                                            Motor Need
                                        </label>
                                        <input
                                            id="qc-motor"
                                            type="text"
                                            value={form.motor_need}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    motor_need: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 20 HP"
                                            className={COMPACT_INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <label
                                            htmlFor="qc-cattle"
                                            className="text-[11px] font-medium text-slate-500 dark:text-dark-muted"
                                        >
                                            Cattle Feed
                                        </label>
                                        <input
                                            id="qc-cattle"
                                            type="text"
                                            value={form.capacity_cattle}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    capacity_cattle: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 500 kg/hr"
                                            className={COMPACT_INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <label
                                            htmlFor="qc-poultry"
                                            className="text-[11px] font-medium text-slate-500 dark:text-dark-muted"
                                        >
                                            Poultry Feed
                                        </label>
                                        <input
                                            id="qc-poultry"
                                            type="text"
                                            value={form.capacity_poultry}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    capacity_poultry: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 800 kg/hr"
                                            className={COMPACT_INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted">
                                        Nets:
                                    </span>
                                    {GRINDER_NET_OPTIONS.map((option) => {
                                        const active = form.grinder_nets_included === option;
                                        return (
                                            <button
                                                key={option}
                                                type="button"
                                                onClick={() =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        grinder_nets_included: active ? '' : option,
                                                    }))
                                                }
                                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                                                    active
                                                        ? 'border-primary bg-primary text-white'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-dark-border dark:bg-dark-card dark:text-dark-muted dark:hover:text-white'
                                                }`}
                                            >
                                                {option}
                                            </button>
                                        );
                                    })}
                                    <input
                                        type="text"
                                        aria-label="Custom grinder nets included"
                                        value={form.grinder_nets_included}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                grinder_nets_included: e.target.value,
                                            }))
                                        }
                                        placeholder="Custom (e.g., 4 Set)"
                                        className="h-7 min-w-[96px] flex-1 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 text-xs font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted outline-none focus:border-primary"
                                    />
                                </div>
                            </div>
                        ) : (
                            descriptionSection
                        )}
                    </div>

                    {/* Right Column: Prominent Showcase Product Photo + Description */}
                    <div className="flex flex-col gap-3 lg:col-span-6">
                        <div className={`${SECTION_CARD_CLASS} flex flex-col gap-2.5 ${!isMachine ? 'flex-1' : ''}`}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-dark-text">
                                    Product Photo
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-0.5">
                                        {(['upload', 'url'] as const).map((mode) => (
                                            <button
                                                key={mode}
                                                type="button"
                                                onClick={() => {
                                                    setImageSourceMode(mode);
                                                    setImagePreviewError(false);
                                                }}
                                                className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                                    imageSourceMode === mode
                                                        ? 'bg-blue-50 text-primary dark:bg-primary/20 dark:text-blue-300'
                                                        : 'text-slate-500 hover:text-slate-900 dark:text-dark-muted dark:hover:text-white'
                                                }`}
                                            >
                                                {mode === 'upload' ? 'Upload' : 'URL'}
                                            </button>
                                        ))}
                                    </div>
                                    {form.image_url && (
                                        <button
                                            type="button"
                                            aria-label="Remove product photo"
                                            onClick={() => {
                                                setImagePreviewError(false);
                                                setForm((prev) => ({
                                                    ...prev,
                                                    image_url: '',
                                                }));
                                            }}
                                            className="flex h-6 w-6 items-center justify-center rounded-md text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                        >
                                            <Icons.Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {form.image_url && !imagePreviewError ? (
                                <div
                                    onClick={() => {
                                        if (imageSourceMode === 'upload') fileInputRef.current?.click();
                                    }}
                                    className={`group relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 dark:border-dark-border bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to p-3 ${
                                        isMachine ? 'h-52' : 'min-h-[250px] flex-1'
                                    } ${imageSourceMode === 'upload' ? 'cursor-pointer' : ''}`}
                                >
                                    <img
                                        src={form.image_url}
                                        alt={form.name || 'Product preview'}
                                        onError={() => setImagePreviewError(true)}
                                        className="max-h-full max-w-full object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.14)]"
                                    />
                                    {imageSourceMode === 'upload' && (
                                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/45 opacity-0 transition-opacity group-hover:opacity-100">
                                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm">
                                                <Icons.Upload className="h-3.5 w-3.5" />
                                                Change photo
                                            </span>
                                        </div>
                                    )}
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
                                    className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center transition-colors ${
                                        isMachine ? 'h-52' : 'min-h-[250px] flex-1'
                                    } ${
                                        imagePreviewError
                                            ? 'border-red-300 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400'
                                            : 'border-slate-300 dark:border-dark-border bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to text-slate-500 dark:text-dark-muted hover:border-primary'
                                    }`}
                                >
                                    {imagePreviewError ? (
                                        <Icons.AlertTriangle className="h-6 w-6" />
                                    ) : imageSourceMode === 'url' ? (
                                        <RiLinksLine className="h-6 w-6" aria-hidden />
                                    ) : (
                                        <Icons.Upload className="h-6 w-6" />
                                    )}
                                    <span className="text-xs font-semibold">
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
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={uploadingImage}
                                        onClick={() => fileInputRef.current?.click()}
                                        icon={<Icons.Upload className="h-3.5 w-3.5" />}
                                        className="flex-1"
                                    >
                                        {form.image_url ? 'Change photo' : 'Choose photo'}
                                    </Button>
                                    {form.image_url.trim().startsWith('data:image/') && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={uploadingImage}
                                            onClick={handleCleanExistingBackground}
                                            icon={<RiSparklingLine className="h-3.5 w-3.5" aria-hidden />}
                                        >
                                            Clean BG
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <input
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
                                    className={COMPACT_INPUT_CLASS}
                                />
                            )}

                            {/* Extra Gallery Photos (swipeable in RE Quote mobile detail view) */}
                            <div className="border-t border-slate-200/70 dark:border-dark-border pt-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                        Extra Gallery Photos ({galleryImages.length}/{MAX_CATALOG_GALLERY_IMAGES})
                                    </span>
                                    {galleryImages.length < MAX_CATALOG_GALLERY_IMAGES && (
                                        <button
                                            type="button"
                                            disabled={uploadingImage}
                                            onClick={() => galleryFileInputRef.current?.click()}
                                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2 py-1 text-[11px] font-semibold text-primary dark:text-blue-400 hover:border-primary transition-colors"
                                        >
                                            <Icons.Plus className="h-3 w-3" />
                                            <span>Add Photos</span>
                                        </button>
                                    )}
                                </div>

                                <input
                                    ref={galleryFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleGalleryFilesSelect}
                                    className="hidden"
                                />

                                {imageSourceMode === 'url' &&
                                    galleryImages.length < MAX_CATALOG_GALLERY_IMAGES && (
                                        <div className="flex gap-1.5">
                                            <input
                                                type="url"
                                                value={galleryUrlInput}
                                                onChange={(e) => setGalleryUrlInput(e.target.value)}
                                                placeholder="https://example.com/angle-2.jpg"
                                                className={COMPACT_INPUT_CLASS}
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={handleAddGalleryUrl}
                                            >
                                                Add
                                            </Button>
                                        </div>
                                    )}

                                {galleryImages.length > 0 && (
                                    <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
                                        {galleryImages.map((imgUrl, idx) => (
                                            <div
                                                key={`${idx}-${imgUrl.slice(0, 24)}`}
                                                className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg"
                                            >
                                                <img
                                                    src={imgUrl}
                                                    alt={`Gallery ${idx + 2}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveGalleryImage(idx)}
                                                    aria-label={`Remove gallery photo ${idx + 1}`}
                                                    className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-red-600"
                                                >
                                                    <Icons.X className="h-2.5 w-2.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {isMachine && descriptionSection}
                    </div>
                </form>
            </Modal.Body>

            <Modal.Footer className="bg-slate-50/60 dark:bg-dark-bg/50 px-5 py-3">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={onClose}
                >
                    Cancel
                </Button>
                <Button
                    type="submit"
                    form="quotation-catalog-item-form"
                    size="sm"
                    loading={saving}
                    disabled={saving}
                    icon={<Icons.Check className="h-3.5 w-3.5" />}
                >
                    {saving
                        ? 'Saving...'
                        : editingItem
                          ? 'Save Changes'
                          : 'Add to Catalog'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};
