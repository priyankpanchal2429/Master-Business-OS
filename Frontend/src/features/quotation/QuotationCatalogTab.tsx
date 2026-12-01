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
    formatInr,
    QUOTATION_GST_RATES,
    QuotationCatalogInput,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationGstRate,
} from './quotation.types';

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
            unit_price: item.unit_price,
            gst_rate: item.gst_rate === 5 ? 5 : 18,
        });
        setPriceInput(item.unit_price ? String(item.unit_price) : '0');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) {
            showToast('Please enter item name', 'warning');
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
                    className={`grid gap-3 ${
                        compactMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                    }`}
                >
                    {filteredItems.map(item => (
                        <div
                            key={item._id}
                            className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span
                                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                                item.item_type === 'machine'
                                                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                                    : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                            }`}
                                        >
                                            {item.item_type}
                                        </span>
                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300">
                                            {item.machine_category || 'General'}
                                        </span>
                                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                                            GST {item.gst_rate}%
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-dark-hover transition-colors"
                                            title="Edit item"
                                        >
                                            <Icons.Edit className="w-4 h-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setItemToDelete(item)}
                                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                            title="Delete item"
                                        >
                                            <Icons.Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                                    {item.name}
                                </h3>
                                {item.model_number && (
                                    <p className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted">
                                        Model: {item.model_number}
                                    </p>
                                )}
                                {item.description && (
                                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                                        {item.description}
                                    </p>
                                )}
                            </div>

                            <div className="pt-2.5 border-t border-slate-100 dark:border-dark-border flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Unit Rate
                                </span>
                                <span className="text-base font-black text-slate-900 dark:text-white">
                                    ₹{formatInr(item.unit_price)}
                                </span>
                            </div>
                        </div>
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

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                                Description / Specifications
                            </label>
                            <textarea
                                rows={3}
                                value={form.description}
                                onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="Capacity, HP, motor specs, dimensions, materials..."
                                className={inputCls}
                            />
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
