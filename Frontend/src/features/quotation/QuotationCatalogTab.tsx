import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import {
    createQuotationCatalogItem,
    deleteQuotationCatalogItem,
    extractQuotationError,
    updateQuotationCatalogItem,
} from './quotation.service';
import {
    getQuotationCategoryRank,
    groupQuotationCatalogByCategory,
    isExternalImageUrl,
    isValidCatalogImageUrl,
    QuotationCatalogInput,
    QuotationCatalogItem,
    QuotationCatalogItemType,
} from './quotation.types';
import { QuotationCatalogCard } from './QuotationCatalogCard';
import { QuotationCatalogItemModal } from './QuotationCatalogItemModal';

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
    const [imageSourceMode, setImageSourceMode] = useState<'upload' | 'url'>('upload');
    const [imagePreviewError, setImagePreviewError] = useState(false);
    const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);
    const [itemToDelete, setItemToDelete] = useState<QuotationCatalogItem | null>(null);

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
        return items
            .filter(item => {
                if (typeFilter !== 'all' && item.item_type !== typeFilter) return false;
                if (!q) return true;
                return (
                    item.name.toLowerCase().includes(q) ||
                    item.model_number.toLowerCase().includes(q) ||
                    item.machine_category.toLowerCase().includes(q) ||
                    item.description.toLowerCase().includes(q)
                );
            })
            .sort((a, b) => {
                const aRank = getQuotationCategoryRank(a.machine_category);
                const bRank = getQuotationCategoryRank(b.machine_category);
                if (aRank !== bRank) return aRank - bRank;
                return (a.machine_category || '').localeCompare(b.machine_category || '');
            });
    }, [items, typeFilter, searchQuery]);

    const groupedAllItems = useMemo(
        () => (typeFilter === 'all' ? groupQuotationCatalogByCategory(filteredItems) : []),
        [filteredItems, typeFilter]
    );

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

    const gridClassName = compactMobile
        ? 'grid grid-cols-2 gap-2.5'
        : 'grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-start sm:gap-4';

    const renderCatalogCard = (item: QuotationCatalogItem) => (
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
    );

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
            ) : typeFilter === 'all' ? (
                <div className="space-y-6">
                    {groupedAllItems.map((group, groupIndex) => (
                        <section key={group.category} className="space-y-3">
                            <div className="flex items-center gap-2.5">
                                <h3 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-dark-text">
                                    {groupIndex + 1}. {group.category}
                                </h3>
                                <span className="rounded-full border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-card px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                                    {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                                </span>
                                <div className="h-px flex-1 bg-slate-200/80 dark:bg-dark-border" />
                            </div>
                            <div className={gridClassName}>{group.items.map(renderCatalogCard)}</div>
                        </section>
                    ))}
                </div>
            ) : (
                <div className={gridClassName}>{filteredItems.map(renderCatalogCard)}</div>
            )}

            {/* Redesigned Compact Add / Edit Item Modal */}
            <QuotationCatalogItemModal
                isOpen={isModalOpen}
                editingItem={editingItem}
                form={form}
                setForm={setForm}
                priceInput={priceInput}
                setPriceInput={setPriceInput}
                existingCategories={existingCategories}
                imageSourceMode={imageSourceMode}
                setImageSourceMode={setImageSourceMode}
                imagePreviewError={imagePreviewError}
                setImagePreviewError={setImagePreviewError}
                saving={saving}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleSubmit}
                showToast={showToast}
            />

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
