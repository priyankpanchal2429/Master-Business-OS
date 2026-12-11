import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Link2 } from 'lucide-react';
import { Icons } from '../../components/Icons';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import {
    cleanDataUrlDarkBackground,
    compressImageFileToDataUrl,
} from '../../utils/imageCompression';
import {
    createQuotationCatalogItem,
    deleteQuotationCatalogItem,
    extractQuotationError,
    updateQuotationCatalogItem,
} from './quotation.service';
import {
    GRINDER_NET_OPTIONS,
    QUOTATION_GST_RATES,
    isExternalImageUrl,
    isValidCatalogImageUrl,
    QuotationCatalogInput,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationGstRate,
} from './quotation.types';
import { QuotationCatalogCard } from './QuotationCatalogCard';

interface QuotationCatalogTabProps {
    items: QuotationCatalogItem[];
    loading: boolean;
    onRefresh: () => Promise<void>;
    showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
    compactMobile?: boolean;
}

const DEFAULT_FORM: QuotationCatalogInput = {
    item_type: 'machine',
    machine_category: 'General',
    name: '',
    model_number: '',
    description: '',
    image_url: '',
    motor_need: '',
    capacity_cattle: '',
    capacity_poultry: '',
    grinder_nets_included: '',
    unit_price: 0,
    gst_rate: 18,
};

const inputCls =
    'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all';

export const QuotationCatalogTab: React.FC<QuotationCatalogTabProps> = ({
    items,
    loading,
    onRefresh,
    showToast,
    compactMobile = false,
}) => {
    const [typeFilter, setTypeFilter] = useState<'all' | QuotationCatalogItemType>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<QuotationCatalogItem | null>(null);
    const [form, setForm] = useState<QuotationCatalogInput>(DEFAULT_FORM);
    const [priceInput, setPriceInput] = useState<string>('0');
    const [saving, setSaving] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [imageSourceMode, setImageSourceMode] = useState<'upload' | 'url'>('upload');
    const [imagePreviewError, setImagePreviewError] = useState(false);
    const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);
    const [itemToDelete, setItemToDelete] = useState<QuotationCatalogItem | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const existingCategories = useMemo(() => {
        const set = new Set<string>(['General', 'Universal']);
        items.forEach(item => {
            if (item.machine_category?.trim()) {
                set.add(item.machine_category.trim());
            }
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [items]);

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return items.filter(item => {
            if (typeFilter !== 'all' && item.item_type !== typeFilter) return false;
            if (!q) return true;
            return (
                item.name.toLowerCase().includes(q) ||
                item.model_number.toLowerCase().includes(q) ||
                item.machine_category.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });
    }, [items, typeFilter, searchQuery]);

    const openCreateModal = (defaultType: QuotationCatalogItemType = 'machine') => {
        setEditingItem(null);
        setForm({
            ...DEFAULT_FORM,
            item_type: defaultType,
            machine_category: defaultType === 'accessory' ? 'Universal' : 'General',
        });
        setImageSourceMode('upload');
        setImagePreviewError(false);
        setPriceInput('');
        setIsModalOpen(true);
    };

    const openEditModal = (item: QuotationCatalogItem) => {
        setEditingItem(item);
        setForm({
            item_type: item.item_type,
            machine_category: item.machine_category || 'General',
            name: item.name,
            model_number: item.model_number || '',
            description: item.description || '',
            image_url: item.image_url || '',
            motor_need: item.motor_need || '',
            capacity_cattle: item.capacity_cattle || '',
            capacity_poultry: item.capacity_poultry || '',
            grinder_nets_included: item.grinder_nets_included || '',
            unit_price: item.unit_price,
            gst_rate: item.gst_rate === 5 ? 5 : 18,
        });
        setImageSourceMode(isExternalImageUrl(item.image_url) ? 'url' : 'upload');
        setImagePreviewError(false);
        setPriceInput(item.unit_price ? String(item.unit_price) : '0');
        setIsModalOpen(true);
    };

    const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingImage(true);
        try {
            const compressed = await compressImageFileToDataUrl(file, 800, 0.9, 'transparent');
            setImagePreviewError(false);
            setForm(prev => ({ ...prev, image_url: compressed }));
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
            setForm(prev => ({ ...prev, image_url: cleaned }));
            showToast('Removed dark background', 'success');
        } catch (error) {
            showToast(extractQuotationError(error, 'Unable to clean background'), 'error');
        } finally {
            setUploadingImage(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) {
            showToast('Please enter item name', 'warning');
            return;
        }
        const trimmedImageUrl = form.image_url.trim();
        if (!isValidCatalogImageUrl(trimmedImageUrl)) {
            showToast('Enter a valid http:// or https:// image address', 'warning');
            return;
        }
        const parsedPrice = Number(priceInput || 0);
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
            showToast('Enter a valid non-negative price', 'warning');
            return;
        }

        setSaving(true);
        try {
            const payload: QuotationCatalogInput = {
                ...form,
                name: form.name.trim(),
                machine_category: form.machine_category.trim() || 'General',
                model_number: form.model_number.trim(),
                description: form.description.trim(),
                image_url: trimmedImageUrl,
                motor_need: form.item_type === 'machine' ? form.motor_need.trim() : '',
                capacity_cattle: form.item_type === 'machine' ? form.capacity_cattle.trim() : '',
                capacity_poultry: form.item_type === 'machine' ? form.capacity_poultry.trim() : '',
                grinder_nets_included:
                    form.item_type === 'machine' ? form.grinder_nets_included.trim() : '',
                unit_price: parsedPrice,
            };

            if (editingItem) {
                await updateQuotationCatalogItem(editingItem._id, payload);
                showToast(`Updated "${payload.name}"`, 'success');
            } else {
                await createQuotationCatalogItem(payload);
                showToast(`Added "${payload.name}" to Quotation Catalog`, 'success');
            }
            setIsModalOpen(false);
            await onRefresh();
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to save catalog item'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            await deleteQuotationCatalogItem(itemToDelete._id);
            showToast(`Removed "${itemToDelete.name}"`, 'success');
            setItemToDelete(null);
            await onRefresh();
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to delete item'), 'error');
        }
    };

    return (
        <div className="space-y-4">
            {/* Filter + Add Controls */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-3.5 sm:p-4 space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-dark-bg p-1 gap-1 self-start">
                        {(['all', 'machine', 'accessory'] as const).map(tab => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setTypeFilter(tab)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                                    typeFilter === tab
                                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {tab === 'all'
                                    ? `All (${items.length})`
                                    : tab === 'machine'
                                    ? `Machines (${items.filter(i => i.item_type === 'machine').length})`
                                    : `Accessories (${items.filter(i => i.item_type === 'accessory').length})`}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            onClick={() => openCreateModal('machine')}
                            className="flex items-center gap-1.5"
                        >
                            <Icons.Plus className="w-4 h-4" />
                            <span>Add Machine</span>
                        </Button>
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openCreateModal('accessory')}
                            className="flex items-center gap-1.5"
                        >
                            <Icons.Plus className="w-4 h-4" />
                            <span>Add Accessory</span>
                        </Button>
                    </div>
                </div>

                <div className="relative">
                    <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Search machines, accessories, model number, category..."
                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                    />
                </div>
            </div>

            {/* Catalog List */}
            {loading ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-10 text-center text-sm font-semibold text-slate-500 dark:text-dark-muted">
                    Loading machines & accessories catalog...
                </div>
            ) : filteredItems.length === 0 ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-10 text-center space-y-2">
                    <p className="text-base font-bold text-slate-800 dark:text-dark-text">
                        No machines or accessories yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-dark-muted">
                        This catalog is completely separate from Inventory. Add your quotation machines and accessories here.
                    </p>
                </div>
            ) : (
                <div
                    className={
                        compactMobile
                            ? 'grid grid-cols-2 gap-2.5'
                            : 'grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-start sm:gap-4'
                    }
                >
                    {filteredItems.map(item => (
                        <QuotationCatalogCard
                            key={item._id}
                            item={item}
                            onZoomImage={setZoomedImage}
                            topRightActions={
                                <>
                                    <button
                                        type="button"
                                        onClick={() => openEditModal(item)}
                                        title="Edit item"
                                        aria-label={`Edit ${item.name}`}
                                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/90 hover:bg-white dark:bg-dark-card/90 dark:hover:bg-dark-hover text-slate-600 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400 border border-slate-200/80 dark:border-dark-border flex items-center justify-center transition-all shadow-2xs"
                                    >
                                        <Icons.Edit className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setItemToDelete(item)}
                                        title="Delete item"
                                        aria-label={`Delete ${item.name}`}
                                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/90 hover:bg-red-50 dark:bg-dark-card/90 dark:hover:bg-red-950/60 text-slate-600 hover:text-red-600 dark:text-slate-200 dark:hover:text-red-400 border border-slate-200/80 dark:border-dark-border flex items-center justify-center transition-all shadow-2xs"
                                    >
                                        <Icons.Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                    </button>
                                </>
                            }
                            bottomRightAction={
                                <span
                                    className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide ${
                                        item.item_type === 'machine'
                                            ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800'
                                            : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
                                    }`}
                                >
                                    {item.item_type}
                                </span>
                            }
                        />
                    ))}
                </div>
            )}

            {/* Add / Edit Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => !saving && setIsModalOpen(false)}
                title={editingItem ? 'Edit Quotation Item' : 'Add Machine or Accessory'}
                size="md"
            >
                <form onSubmit={handleSubmit}>
                    <Modal.Body className="space-y-4">
                        {/* Type Toggle */}
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                Item Type
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {(['machine', 'accessory'] as const).map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setForm(prev => ({ ...prev, item_type: t }))}
                                        className={`py-2.5 rounded-xl border text-sm font-bold capitalize transition-all ${
                                            form.item_type === t
                                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                                                : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                                        }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                    Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.name}
                                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder={form.item_type === 'machine' ? 'e.g., Hammer Mill Grinder' : 'e.g., Cyclone Dust Collector'}
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                    Model Number
                                </label>
                                <input
                                    type="text"
                                    value={form.model_number}
                                    onChange={e => setForm(prev => ({ ...prev, model_number: e.target.value }))}
                                    placeholder="e.g., REG-1816"
                                    className={inputCls}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                Machine Group / Category
                            </label>
                            <input
                                type="text"
                                value={form.machine_category}
                                onChange={e => setForm(prev => ({ ...prev, machine_category: e.target.value }))}
                                placeholder="e.g., Grinder, Pellet Mill, Mixer, Universal"
                                className={inputCls}
                            />
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {existingCategories.map(cat => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setForm(prev => ({ ...prev, machine_category: cat }))}
                                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                                            form.machine_category === cat
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                    Cost / Unit Rate (₹) *
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    required
                                    value={priceInput}
                                    onChange={e => setPriceInput(e.target.value)}
                                    placeholder="0"
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                    GST Rate
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {QUOTATION_GST_RATES.map((rate: QuotationGstRate) => (
                                        <button
                                            key={rate}
                                            type="button"
                                            onClick={() => setForm(prev => ({ ...prev, gst_rate: rate }))}
                                            className={`py-2.5 rounded-xl border text-sm font-black transition-all ${
                                                form.gst_rate === rate
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-slate-50 dark:bg-dark-bg text-slate-700 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                                            }`}
                                        >
                                            {rate}% GST
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {form.item_type === 'machine' && (
                            <div className="rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 p-3.5 space-y-3">
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                                    Machine Details (Shown on PDF)
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1">
                                            Motor Need
                                        </label>
                                        <input
                                            type="text"
                                            value={form.motor_need}
                                            onChange={e =>
                                                setForm(prev => ({
                                                    ...prev,
                                                    motor_need: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 20 HP"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1">
                                            Cattle Feed Capacity
                                        </label>
                                        <input
                                            type="text"
                                            value={form.capacity_cattle}
                                            onChange={e =>
                                                setForm(prev => ({
                                                    ...prev,
                                                    capacity_cattle: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 500 kg/hr"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1">
                                            Poultry Feed Capacity
                                        </label>
                                        <input
                                            type="text"
                                            value={form.capacity_poultry}
                                            onChange={e =>
                                                setForm(prev => ({
                                                    ...prev,
                                                    capacity_poultry: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 800 kg/hr"
                                            className={inputCls}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                        Grinder Net Comes With Machine
                                    </label>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {GRINDER_NET_OPTIONS.map(option => (
                                            <button
                                                key={option}
                                                type="button"
                                                onClick={() =>
                                                    setForm(prev => ({
                                                        ...prev,
                                                        grinder_nets_included:
                                                            prev.grinder_nets_included === option
                                                                ? ''
                                                                : option,
                                                    }))
                                                }
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                                                    form.grinder_nets_included === option
                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                        : 'bg-white dark:bg-dark-card text-slate-700 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                                                }`}
                                            >
                                                {option}
                                            </button>
                                        ))}
                                        <input
                                            type="text"
                                            value={form.grinder_nets_included}
                                            onChange={e =>
                                                setForm(prev => ({
                                                    ...prev,
                                                    grinder_nets_included: e.target.value,
                                                }))
                                            }
                                            placeholder="or custom (e.g., 4 Set)"
                                            className="flex-1 min-w-[140px] bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-dark-text"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                Description / Specifications
                            </label>
                            <textarea
                                rows={3}
                                value={form.description}
                                onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="Additional notes, dimensions, material grade..."
                                className={inputCls}
                            />
                        </div>

                        {/* Product Photo Upload or Image Address (Visual Picker Only - Not Printed on PDF) */}
                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                                    Product Photo (For Quick Phone Selection)
                                </label>
                                <div className="flex items-center gap-2">
                                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-dark-bg p-0.5 border border-slate-200 dark:border-dark-border">
                                        {(['upload', 'url'] as const).map(mode => (
                                            <button
                                                key={mode}
                                                type="button"
                                                onClick={() => {
                                                    setImageSourceMode(mode);
                                                    setImagePreviewError(false);
                                                }}
                                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                                    imageSourceMode === mode
                                                        ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs'
                                                        : 'text-slate-600 dark:text-dark-muted hover:text-slate-900'
                                                }`}
                                            >
                                                {mode === 'upload' ? 'Upload Photo' : 'Image Address'}
                                            </button>
                                        ))}
                                    </div>
                                    {form.image_url && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setImagePreviewError(false);
                                                setForm(prev => ({ ...prev, image_url: '' }));
                                            }}
                                            className="text-xs font-bold text-red-500 hover:underline"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                {form.image_url && !imagePreviewError ? (
                                    <img
                                        src={form.image_url}
                                        alt="Product preview"
                                        onError={() => setImagePreviewError(true)}
                                        className="w-16 h-16 rounded-xl object-contain bg-white p-1 border border-slate-200 dark:border-dark-border shrink-0"
                                    />
                                ) : (
                                    <div
                                        className={`w-16 h-16 rounded-xl border border-dashed flex items-center justify-center shrink-0 ${
                                            imagePreviewError
                                                ? 'border-red-300 bg-red-50/70 text-red-500'
                                                : 'border-slate-300 dark:border-dark-border bg-white text-slate-400'
                                        }`}
                                    >
                                        {imagePreviewError ? (
                                            <AlertCircle className="w-5 h-5" />
                                        ) : imageSourceMode === 'url' ? (
                                            <Link2 className="w-5 h-5" />
                                        ) : (
                                            <Icons.Upload className="w-5 h-5" />
                                        )}
                                    </div>
                                )}

                                <div className="flex-1 space-y-2 min-w-0">
                                    {imageSourceMode === 'upload' ? (
                                        <>
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleImageFileSelect}
                                                className="hidden"
                                            />
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    disabled={uploadingImage}
                                                    onClick={() => fileInputRef.current?.click()}
                                                    className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                                                >
                                                    <Icons.Upload className="w-4 h-4" />
                                                    <span>
                                                        {uploadingImage
                                                            ? 'Processing...'
                                                            : form.image_url
                                                            ? 'Change Photo'
                                                            : 'Upload Product Photo'}
                                                    </span>
                                                </button>
                                                {form.image_url.trim().startsWith('data:image/') && (
                                                    <button
                                                        type="button"
                                                        disabled={uploadingImage}
                                                        onClick={handleCleanExistingBackground}
                                                        className="py-2 px-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 text-xs font-bold text-blue-700 dark:text-blue-300 transition-colors"
                                                    >
                                                        Clean Black BG → White
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="space-y-1">
                                            <input
                                                type="url"
                                                value={
                                                    form.image_url.trim().startsWith('data:')
                                                        ? ''
                                                        : form.image_url
                                                }
                                                onChange={e => {
                                                    setImagePreviewError(false);
                                                    setForm(prev => ({
                                                        ...prev,
                                                        image_url: e.target.value,
                                                    }));
                                                }}
                                                placeholder="https://example.com/machine-photo.jpg"
                                                className={inputCls}
                                            />
                                            <p
                                                className={`text-[11px] font-medium ${
                                                    imagePreviewError
                                                        ? 'text-red-600 dark:text-red-400'
                                                        : 'text-slate-500 dark:text-dark-muted'
                                                }`}
                                            >
                                                {imagePreviewError
                                                    ? 'Could not load image from this URL. Check that it points directly to an image.'
                                                    : form.image_url.trim().startsWith('data:')
                                                    ? 'Currently using an uploaded photo. Paste an http:// or https:// address to switch.'
                                                    : 'Paste a direct http:// or https:// image address.'}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={saving}
                            onClick={() => setIsModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                            {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to Catalog'}
                        </Button>
                    </Modal.Footer>
                </form>
            </Modal>

            {zoomedImage && (
                <Modal
                    isOpen={true}
                    onClose={() => setZoomedImage(null)}
                    title={zoomedImage.title}
                    size="md"
                >
                    <Modal.Body className="flex items-center justify-center p-4 bg-white">
                        <img
                            src={zoomedImage.url}
                            alt={zoomedImage.title}
                            className="max-h-[70vh] w-auto rounded-xl object-contain bg-white"
                        />
                    </Modal.Body>
                </Modal>
            )}

            <ConfirmDialog
                isOpen={Boolean(itemToDelete)}
                title="Remove Catalog Item"
                message={`Remove "${itemToDelete?.name || ''}" from the Quotation catalog? Existing saved quotations will keep their snapshot.`}
                confirmLabel="Remove"
                variant="danger"
                onConfirm={handleDelete}
                onCancel={() => setItemToDelete(null)}
            />
        </div>
    );
};
