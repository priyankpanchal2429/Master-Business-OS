import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { openWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
import { extractQuotationError } from './quotation.service';
import { exportQuotationPdf, shareQuotationToWhatsApp } from './quotationPdf';
import { QuotationMobilePicker } from './QuotationMobilePicker';
import {
    buildMachineSpecsLines,
    calculateQuotationTotals,
    formatInr,
    GRINDER_NET_OPTIONS,
    QUOTATION_GST_RATES,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationGstRate,
    QuotationLineItem,
    QuotationRecord,
    QuotationStatus,
} from './quotation.types';

interface QuotationBuilderTabProps {
    draft: QuotationRecord;
    setDraft: React.Dispatch<React.SetStateAction<QuotationRecord>>;
    catalog: QuotationCatalogItem[];
    isEditing: boolean;
    saving: boolean;
    onSave: (silent?: boolean, overrideDraft?: QuotationRecord) => Promise<QuotationRecord | null>;
    onResetNew: () => void;
    onGoToCatalog: () => void;
    showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
    standaloneMobile?: boolean;
}

const inputCls =
    'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all';

const createRowId = () => `qrow-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const QuotationBuilderTab: React.FC<QuotationBuilderTabProps> = ({
    draft,
    setDraft,
    catalog,
    isEditing,
    saving,
    onSave,
    onResetNew,
    onGoToCatalog,
    showToast,
    standaloneMobile = false,
}) => {
    const [pickerTab, setPickerTab] = useState<'machines' | 'accessories'>('machines');
    const [mobileSection, setMobileSection] = useState<'machines' | 'accessories' | 'quote'>(
        'machines'
    );
    const [pickerSearch, setPickerSearch] = useState('');
    const [sharingWhatsApp, setSharingWhatsApp] = useState(false);
    const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);
    const [customerModalOpen, setCustomerModalOpen] = useState(false);
    const [pendingAction, setPendingAction] = useState<'save' | 'pdf' | 'whatsapp' | null>(null);

    const machines = useMemo(
        () => catalog.filter(item => item.item_type === 'machine'),
        [catalog]
    );
    const accessories = useMemo(
        () => catalog.filter(item => item.item_type === 'accessory'),
        [catalog]
    );

    const selectedMachineCategories = useMemo(() => {
        const set = new Set<string>();
        draft.items
            .filter(i => i.item_type === 'machine')
            .forEach(i => {
                if (i.machine_category?.trim()) {
                    set.add(i.machine_category.trim().toLowerCase());
                }
            });
        return set;
    }, [draft.items]);

    const filteredMachines = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        return machines.filter(m =>
            !q
                ? true
                : m.name.toLowerCase().includes(q) ||
                  m.model_number.toLowerCase().includes(q) ||
                  m.machine_category.toLowerCase().includes(q) ||
                  m.description.toLowerCase().includes(q)
        );
    }, [machines, pickerSearch]);

    const sortedAccessories = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        const filtered = accessories.filter(a =>
            !q
                ? true
                : a.name.toLowerCase().includes(q) ||
                  a.model_number.toLowerCase().includes(q) ||
                  a.machine_category.toLowerCase().includes(q) ||
                  a.description.toLowerCase().includes(q)
        );

        if (selectedMachineCategories.size === 0) return filtered;

        return [...filtered].sort((a, b) => {
            const aCat = (a.machine_category || '').trim().toLowerCase();
            const bCat = (b.machine_category || '').trim().toLowerCase();
            const aMatch =
                selectedMachineCategories.has(aCat) || aCat === 'universal' || aCat === 'general'
                    ? 0
                    : 1;
            const bMatch =
                selectedMachineCategories.has(bCat) || bCat === 'universal' || bCat === 'general'
                    ? 0
                    : 1;
            return aMatch - bMatch;
        });
    }, [accessories, pickerSearch, selectedMachineCategories]);

    const totals = useMemo(
        () => calculateQuotationTotals(draft.items, draft.discount_amount),
        [draft.items, draft.discount_amount]
    );

    const addFromCatalog = (catalogItem: QuotationCatalogItem) => {
        setDraft(prev => {
            const existingIndex = prev.items.findIndex(
                line => line.catalog_item_id && line.catalog_item_id === catalogItem._id
            );

            if (existingIndex >= 0) {
                const updated = [...prev.items];
                updated[existingIndex] = {
                    ...updated[existingIndex],
                    qty: (Number(updated[existingIndex].qty) || 1) + 1,
                };
                return { ...prev, items: updated };
            }

            const newLine: QuotationLineItem = {
                row_id: createRowId(),
                catalog_item_id: catalogItem._id,
                item_type: catalogItem.item_type,
                machine_category: catalogItem.machine_category || 'General',
                name: catalogItem.name,
                model_number: catalogItem.model_number || '',
                description: catalogItem.description || '',
                image_url: catalogItem.image_url || '',
                motor_need: catalogItem.motor_need || '',
                capacity_cattle: catalogItem.capacity_cattle || '',
                capacity_poultry: catalogItem.capacity_poultry || '',
                grinder_nets_included: catalogItem.grinder_nets_included || '',
                qty: 1,
                unit_price: Number(catalogItem.unit_price) || 0,
                gst_rate: catalogItem.gst_rate === 5 ? 5 : 18,
            };

            return { ...prev, items: [...prev.items, newLine] };
        });

        if (!standaloneMobile && catalogItem.item_type === 'machine' && accessories.length > 0) {
            setPickerTab('accessories');
        }
        showToast(`Added "${catalogItem.name}"`, 'success');
    };

    const adjustCatalogQty = (catalogItemId: string, delta: number) => {
        setDraft(prev => {
            const idx = prev.items.findIndex(line => line.catalog_item_id === catalogItemId);
            if (idx < 0) return prev;
            const currentQty = Number(prev.items[idx].qty) || 1;
            const nextQty = currentQty + delta;
            if (nextQty <= 0) {
                return { ...prev, items: prev.items.filter((_, i) => i !== idx) };
            }
            const next = [...prev.items];
            next[idx] = { ...next[idx], qty: nextQty };
            return { ...prev, items: next };
        });
    };

    const addCustomLine = (itemType: QuotationCatalogItemType) => {
        const newLine: QuotationLineItem = {
            row_id: createRowId(),
            item_type: itemType,
            machine_category: itemType === 'accessory' ? 'Universal' : 'General',
            name: '',
            model_number: '',
            description: '',
            qty: 1,
            unit_price: 0,
            gst_rate: 18,
        };
        setDraft(prev => ({ ...prev, items: [...prev.items, newLine] }));
    };

    const updateLineItem = (index: number, patch: Partial<QuotationLineItem>) => {
        setDraft(prev => {
            const next = [...prev.items];
            if (!next[index]) return prev;
            next[index] = { ...next[index], ...patch };
            return { ...prev, items: next };
        });
    };

    const removeLineItem = (index: number) => {
        setDraft(prev => ({
            ...prev,
            items: prev.items.filter((_, idx) => idx !== index),
        }));
    };

    const executeQuoteAction = async (
        action: 'save' | 'pdf' | 'whatsapp',
        overrideDraft?: QuotationRecord
    ) => {
        const target = overrideDraft || draft;

        if (target.items.filter(i => i.name.trim()).length === 0) {
            showToast('Please select at least one machine or accessory first', 'warning');
            return;
        }

        if (!target.customer_name.trim()) {
            if (standaloneMobile) {
                setPendingAction(action);
                setCustomerModalOpen(true);
            } else {
                showToast('Please enter Customer Name first', 'warning');
            }
            return;
        }

        const saved = await onSave(action !== 'save', target);
        if (!saved) return;

        if (action === 'pdf') {
            try {
                const filename = exportQuotationPdf(saved);
                showToast(`Saved & downloaded ${filename}`, 'success');
            } catch (error) {
                showToast(extractQuotationError(error, 'Failed to export Quotation PDF'), 'error');
            }
            return;
        }

        if (action === 'whatsapp') {
            setSharingWhatsApp(true);
            try {
                const result = await shareQuotationToWhatsApp(saved);
                if (result.mode === 'cancelled') return;

                if (result.mode === 'shared') {
                    showToast(`Quotation PDF ready in WhatsApp (${result.filename})`, 'success');
                    return;
                }

                const opened = openWhatsAppChatUrl(result.whatsappUrl);
                if (opened) {
                    showToast(
                        `Downloaded ${result.filename} — attach it in the opened WhatsApp chat.`,
                        'info'
                    );
                } else {
                    showToast(
                        `Downloaded ${result.filename}. Allow popups if WhatsApp did not open.`,
                        'warning'
                    );
                }
            } catch (error) {
                showToast(extractQuotationError(error, 'Failed to share Quotation PDF'), 'error');
            } finally {
                setSharingWhatsApp(false);
            }
        }
    };

    const handleDownloadPdf = () => executeQuoteAction('pdf');
    const handleWhatsAppShare = () => executeQuoteAction('whatsapp');
    const handleSaveAction = () => executeQuoteAction('save');

    const handleCustomerModalSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!draft.customer_name.trim()) {
            showToast('Please enter Customer Name', 'warning');
            return;
        }
        const actionToRun = pendingAction;
        setCustomerModalOpen(false);
        setPendingAction(null);
        if (actionToRun) {
            await executeQuoteAction(actionToRun, draft);
        }
    };

    return (
        <div className={standaloneMobile ? 'space-y-3.5 pb-28' : 'space-y-4'}>
            {/* Customer & Quote Metadata (Desktop full card vs Phone compact chip + tabs) */}
            {standaloneMobile ? (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setPendingAction(null);
                                setCustomerModalOpen(true);
                            }}
                            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-left flex items-center justify-between gap-2 shadow-2xs"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <Icons.Users className="w-4 h-4 text-blue-600 shrink-0" />
                                <span className="text-xs font-extrabold text-slate-800 dark:text-white truncate">
                                    {draft.customer_name.trim()
                                        ? `${draft.customer_name}${
                                              draft.customer_phone
                                                  ? ` • ${draft.customer_phone}`
                                                  : ''
                                          }`
                                        : '+ Add Customer Details (Optional)'}
                                </span>
                            </div>
                            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                                {draft.customer_name.trim() ? 'Edit' : 'Add'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={onResetNew}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0"
                        >
                            Reset
                        </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1 bg-slate-200/70 dark:bg-dark-card p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                        <button
                            type="button"
                            onClick={() => setMobileSection('machines')}
                            className={`py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                                mobileSection === 'machines'
                                    ? 'bg-[#1C47C5] text-white shadow-xs'
                                    : 'text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            Machines ({machines.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileSection('accessories')}
                            className={`py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                                mobileSection === 'accessories'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            Access. ({accessories.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileSection('quote')}
                            className={`py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                                mobileSection === 'quote'
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                                    : 'text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            Quote ({draft.items.length})
                        </button>
                    </div>
                </div>
            ) : (
            <section className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Icons.Users className="w-4 h-4 text-blue-600" />
                        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            {isEditing ? `Editing ${draft.quote_no}` : 'Customer & Quotation Info'}
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <select
                            value={draft.status}
                            onChange={e =>
                                setDraft(prev => ({
                                    ...prev,
                                    status: e.target.value as QuotationStatus,
                                }))
                            }
                            aria-label="Quotation Status"
                            className="text-xs font-bold bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
                        >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="approved">Approved</option>
                        </select>
                        <button
                            type="button"
                            onClick={onResetNew}
                            className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-dark-bg transition-colors"
                        >
                            Reset New
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                            Customer Name *
                        </label>
                        <input
                            type="text"
                            value={draft.customer_name}
                            onChange={e =>
                                setDraft(prev => ({ ...prev, customer_name: e.target.value }))
                            }
                            placeholder="Party / Farm / Mill name"
                            className={inputCls}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                            WhatsApp Phone
                        </label>
                        <input
                            type="tel"
                            value={draft.customer_phone}
                            onChange={e =>
                                setDraft(prev => ({ ...prev, customer_phone: e.target.value }))
                            }
                            placeholder="e.g., 9876543210"
                            className={inputCls}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                            City / Location
                        </label>
                        <input
                            type="text"
                            value={draft.customer_location}
                            onChange={e =>
                                setDraft(prev => ({ ...prev, customer_location: e.target.value }))
                            }
                            placeholder="e.g., Surat, GJ"
                            className={inputCls}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                            Quote No.
                        </label>
                        <input
                            type="text"
                            value={draft.quote_no}
                            onChange={e =>
                                setDraft(prev => ({ ...prev, quote_no: e.target.value }))
                            }
                            placeholder="REQ-001"
                            className={`${inputCls} font-mono font-bold`}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                            Quote Date
                        </label>
                        <IndianDateInput
                            value={draft.date}
                            onDateChange={date => setDraft(prev => ({ ...prev, date }))}
                            className={inputCls}
                        />
                    </div>
                </div>
                </section>
            )}

            {/* Main Split Workspace: Picker + Line Items */}
            <div
                className={
                    standaloneMobile
                        ? 'space-y-4'
                        : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
                }
            >
                {standaloneMobile ? (
                    mobileSection !== 'quote' && (
                        <QuotationMobilePicker
                            mode={mobileSection}
                            machines={machines}
                            accessories={accessories}
                            selectedItems={draft.items}
                            onAddFromCatalog={addFromCatalog}
                            onAdjustItemQty={adjustCatalogQty}
                            onAddCustomLine={type => {
                                addCustomLine(type);
                                setMobileSection('quote');
                            }}
                            onGoToCatalog={onGoToCatalog}
                            onZoomImage={setZoomedImage}
                        />
                    )
                ) : (
                <section className="lg:col-span-5 bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-dark-bg p-1 gap-1">
                            <button
                                type="button"
                                onClick={() => setPickerTab('machines')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    pickerTab === 'machines'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                Machines ({machines.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setPickerTab('accessories')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    pickerTab === 'accessories'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                Accessories ({accessories.length})
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                addCustomLine(pickerTab === 'machines' ? 'machine' : 'accessory')
                            }
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" /> Custom
                        </button>
                    </div>

                    <div className="relative">
                        <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={pickerSearch}
                            onChange={e => setPickerSearch(e.target.value)}
                            placeholder={`Search ${pickerTab}...`}
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                    </div>

                    {catalog.length === 0 ? (
                        <div className="p-6 text-center rounded-xl bg-slate-50 dark:bg-dark-bg border border-dashed border-slate-200 dark:border-dark-border space-y-2">
                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                Your Quotation Catalog is empty
                            </p>
                            <Button size="sm" variant="secondary" onClick={onGoToCatalog}>
                                Add Machines & Accessories
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                            {(pickerTab === 'machines' ? filteredMachines : sortedAccessories).map(
                                item => {
                                    const isCompatible =
                                        pickerTab === 'accessories' &&
                                        selectedMachineCategories.size > 0 &&
                                        (selectedMachineCategories.has(
                                            (item.machine_category || '').trim().toLowerCase()
                                        ) ||
                                            ['universal', 'general'].includes(
                                                (item.machine_category || '').trim().toLowerCase()
                                            ));

                                    const specs =
                                        item.item_type === 'machine'
                                            ? buildMachineSpecsLines(item)
                                            : [];

                                    return (
                                        <div
                                            key={item._id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => addFromCatalog(item)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    addFromCatalog(item);
                                                }
                                            }}
                                            className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg hover:border-blue-400 dark:hover:border-blue-600 hover:bg-blue-50/40 dark:hover:bg-dark-hover transition-all flex items-center justify-between gap-3 active:scale-[0.99] cursor-pointer"
                                        >
                                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                {item.image_url && (
                                                    <button
                                                        type="button"
                                                        onClick={e => {
                                                            e.stopPropagation();
                                                            setZoomedImage({
                                                                url: item.image_url!,
                                                                title: item.model_number
                                                                    ? `${item.name} (${item.model_number})`
                                                                    : item.name,
                                                            });
                                                        }}
                                                        className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-dark-border bg-white p-0.5 shrink-0 hover:ring-2 hover:ring-blue-500"
                                                        title="Tap to preview photo"
                                                    >
                                                        <img
                                                            src={item.image_url}
                                                            alt={item.name}
                                                            className="w-full h-full object-contain bg-white"
                                                        />
                                                    </button>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                                            {item.name}
                                                        </span>
                                                        {item.model_number && (
                                                            <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-dark-muted">
                                                                {item.model_number}
                                                            </span>
                                                        )}
                                                        {isCompatible && (
                                                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                                                                Match
                                                            </span>
                                                        )}
                                                    </div>
                                                    {specs.length > 0 && (
                                                        <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 line-clamp-2 mt-0.5">
                                                            {specs.join(' • ')}
                                                        </p>
                                                    )}
                                                    {item.description && (
                                                        <p className="text-xs text-slate-500 dark:text-dark-muted line-clamp-1 mt-0.5">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0">
                                                <div className="text-sm font-black text-slate-900 dark:text-white">
                                                    ₹{formatInr(item.unit_price)}
                                                </div>
                                                <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                                    +{item.gst_rate}% GST
                                                </div>
                                            </div>
                                        </div>
                                    );
                                }
                            )}
                        </div>
                    )}
                </section>
                )}

                {/* Right / Bottom: Selected Machines & Accessories + Totals */}
                {(!standaloneMobile || mobileSection === 'quote') && (
                <section className={standaloneMobile ? 'space-y-4' : 'lg:col-span-7 space-y-4'}>
                    <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Quote Items ({draft.items.length})
                            </h2>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => addCustomLine('machine')}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold"
                                >
                                    + Machine
                                </button>
                                <button
                                    type="button"
                                    onClick={() => addCustomLine('accessory')}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                                >
                                    + Accessory
                                </button>
                            </div>
                        </div>

                        {draft.items.length === 0 ? (
                            <div className="py-10 text-center rounded-xl bg-slate-50 dark:bg-dark-bg border border-dashed border-slate-200 dark:border-dark-border">
                                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                                    Tap any Machine or Accessory to add to this quotation
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {draft.items.map((item, idx) => {
                                    const lineCost =
                                        (Number(item.qty) || 1) * (Number(item.unit_price) || 0);
                                    const lineTotalInclGst = lineCost * (1 + item.gst_rate / 100);

                                    return (
                                        <div
                                            key={item.row_id || `${item.name}-${idx}`}
                                            className={`p-3.5 rounded-xl border space-y-2.5 ${
                                                item.item_type === 'machine'
                                                    ? 'border-blue-200 dark:border-blue-800/70 bg-blue-50/30 dark:bg-blue-950/20'
                                                    : 'border-slate-200 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                    <div className="sm:col-span-2 flex items-center gap-2">
                                                        <span
                                                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                                                item.item_type === 'machine'
                                                                    ? 'bg-blue-600 text-white'
                                                                    : 'bg-emerald-600 text-white'
                                                            }`}
                                                        >
                                                            {item.item_type}
                                                        </span>
                                                        <input
                                                            type="text"
                                                            value={item.name}
                                                            onChange={e =>
                                                                updateLineItem(idx, {
                                                                    name: e.target.value,
                                                                })
                                                            }
                                                            placeholder="Item name *"
                                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 dark:text-white"
                                                        />
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={item.model_number}
                                                        onChange={e =>
                                                            updateLineItem(idx, {
                                                                model_number: e.target.value,
                                                            })
                                                        }
                                                        placeholder="Model No."
                                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-700 dark:text-slate-200"
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeLineItem(idx)}
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                    title="Remove line item"
                                                >
                                                    <Icons.X className="w-4 h-4" />
                                                </button>
                                            </div>

                                            {item.item_type === 'machine' && (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                                    <input
                                                        type="text"
                                                        value={item.motor_need || ''}
                                                        onChange={e =>
                                                            updateLineItem(idx, {
                                                                motor_need: e.target.value,
                                                            })
                                                        }
                                                        placeholder="Motor Need (e.g., 20 HP)"
                                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={item.capacity_cattle || ''}
                                                        onChange={e =>
                                                            updateLineItem(idx, {
                                                                capacity_cattle: e.target.value,
                                                            })
                                                        }
                                                        placeholder="Cattle Feed Cap."
                                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={item.capacity_poultry || ''}
                                                        onChange={e =>
                                                            updateLineItem(idx, {
                                                                capacity_poultry: e.target.value,
                                                            })
                                                        }
                                                        placeholder="Poultry Feed Cap."
                                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                                    />
                                                    <div className="flex items-center gap-1">
                                                        <select
                                                            value={
                                                                GRINDER_NET_OPTIONS.includes(
                                                                    item.grinder_nets_included || ''
                                                                )
                                                                    ? item.grinder_nets_included
                                                                    : item.grinder_nets_included
                                                                    ? '__custom__'
                                                                    : ''
                                                            }
                                                            onChange={e => {
                                                                const val = e.target.value;
                                                                if (val !== '__custom__') {
                                                                    updateLineItem(idx, {
                                                                        grinder_nets_included: val,
                                                                    });
                                                                }
                                                            }}
                                                            aria-label="Grinder Net Included"
                                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                                        >
                                                            <option value="">Grinder Net: None</option>
                                                            {GRINDER_NET_OPTIONS.map(opt => (
                                                                <option key={opt} value={opt}>
                                                                    Net: {opt}
                                                                </option>
                                                            ))}
                                                            {item.grinder_nets_included &&
                                                                !GRINDER_NET_OPTIONS.includes(
                                                                    item.grinder_nets_included
                                                                ) && (
                                                                    <option value="__custom__">
                                                                        Net: {item.grinder_nets_included}
                                                                    </option>
                                                                )}
                                                        </select>
                                                    </div>
                                                </div>
                                            )}

                                            <input
                                                type="text"
                                                value={item.description}
                                                onChange={e =>
                                                    updateLineItem(idx, {
                                                        description: e.target.value,
                                                    })
                                                }
                                                placeholder="Specs / description"
                                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                            />

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                {/* Qty Stepper */}
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] font-bold text-slate-500">
                                                        Qty:
                                                    </span>
                                                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateLineItem(idx, {
                                                                    qty: Math.max(
                                                                        1,
                                                                        (Number(item.qty) || 1) - 1
                                                                    ),
                                                                })
                                                            }
                                                            className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold"
                                                        >
                                                            -
                                                        </button>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            value={item.qty}
                                                            onChange={e =>
                                                                updateLineItem(idx, {
                                                                    qty: Math.max(
                                                                        1,
                                                                        Number(e.target.value) || 1
                                                                    ),
                                                                })
                                                            }
                                                            className="w-11 text-center text-xs font-black bg-transparent text-slate-900 dark:text-white focus:outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateLineItem(idx, {
                                                                    qty:
                                                                        (Number(item.qty) || 1) + 1,
                                                                })
                                                            }
                                                            className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Cost Rate */}
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] font-bold text-slate-500">
                                                        Cost ₹
                                                    </span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        value={item.unit_price}
                                                        onChange={e =>
                                                            updateLineItem(idx, {
                                                                unit_price: Math.max(
                                                                    0,
                                                                    Number(e.target.value) || 0
                                                                ),
                                                            })
                                                        }
                                                        className="w-24 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2 py-1 text-xs font-black text-right text-slate-900 dark:text-white"
                                                    />
                                                </div>

                                                {/* GST 5% / 18% Toggle */}
                                                <div className="inline-flex rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border p-0.5">
                                                    {QUOTATION_GST_RATES.map(
                                                        (rate: QuotationGstRate) => (
                                                            <button
                                                                key={rate}
                                                                type="button"
                                                                onClick={() =>
                                                                    updateLineItem(idx, {
                                                                        gst_rate: rate,
                                                                    })
                                                                }
                                                                className={`px-2 py-1 rounded-md text-[11px] font-black transition-all ${
                                                                    item.gst_rate === rate
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'text-slate-600 dark:text-slate-300'
                                                                }`}
                                                            >
                                                                {rate}%
                                                            </button>
                                                        )
                                                    )}
                                                </div>

                                                <div className="text-right ml-auto">
                                                    <span className="text-xs font-black text-slate-900 dark:text-white">
                                                        ₹{formatInr(lineTotalInclGst)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Totals, Discount, Terms & Share Actions */}
                    <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-4 shadow-xs">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2.5">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                                        Notes (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={draft.notes}
                                        onChange={e =>
                                            setDraft(prev => ({ ...prev, notes: e.target.value }))
                                        }
                                        placeholder="Delivery note or special instructions"
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                                        Terms & Conditions
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={draft.terms}
                                        onChange={e =>
                                            setDraft(prev => ({ ...prev, terms: e.target.value }))
                                        }
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="bg-slate-50 dark:bg-dark-bg rounded-xl p-3.5 space-y-2 border border-slate-200 dark:border-dark-border">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    <span>Cost Subtotal</span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        ₹{formatInr(totals.subtotal)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    <span>Discount (₹)</span>
                                    <input
                                        type="number"
                                        min="0"
                                        value={draft.discount_amount}
                                        onChange={e =>
                                            setDraft(prev => ({
                                                ...prev,
                                                discount_amount: Math.max(
                                                    0,
                                                    Number(e.target.value) || 0
                                                ),
                                            }))
                                        }
                                        className="w-24 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2 py-1 text-xs font-bold text-right text-slate-900 dark:text-white"
                                    />
                                </div>
                                {totals.gst_5_total > 0 && (
                                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        <span>GST @ 5%</span>
                                        <span className="font-bold text-slate-900 dark:text-white">
                                            ₹{formatInr(totals.gst_5_total)}
                                        </span>
                                    </div>
                                )}
                                {totals.gst_18_total > 0 && (
                                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        <span>GST @ 18%</span>
                                        <span className="font-bold text-slate-900 dark:text-white">
                                            ₹{formatInr(totals.gst_18_total)}
                                        </span>
                                    </div>
                                )}
                                <div className="pt-2 border-t border-slate-200 dark:border-dark-border flex items-center justify-between">
                                    <span className="text-sm font-black text-slate-900 dark:text-white">
                                        Grand Total
                                    </span>
                                    <span className="text-xl font-black text-blue-600 dark:text-blue-400">
                                        ₹{formatInr(totals.grand_total)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-dark-border">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={saving}
                                onClick={handleSaveAction}
                                className="flex items-center gap-1.5"
                            >
                                <Icons.Save className="w-4 h-4" />
                                <span>{saving ? 'Saving...' : 'Save Quote'}</span>
                            </Button>
                            <Button
                                type="button"
                                disabled={saving}
                                onClick={handleDownloadPdf}
                                className="flex items-center gap-1.5"
                            >
                                <Icons.Download className="w-4 h-4" />
                                <span>Save & PDF</span>
                            </Button>
                            <button
                                type="button"
                                disabled={saving || sharingWhatsApp}
                                onClick={handleWhatsAppShare}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-xs transition-all flex items-center gap-1.5"
                            >
                                <Icons.Whatsapp className="w-4 h-4" />
                                <span>{sharingWhatsApp ? 'Preparing PDF...' : 'WhatsApp PDF'}</span>
                            </button>
                        </div>
                    </div>
                </section>
                )}
            </div>

            {/* Floating Glass Phone Bottom Action Dock */}
            {standaloneMobile && draft.items.length > 0 && (
                <div
                    style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)' }}
                    className="fixed inset-x-3 max-w-md mx-auto z-40 rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white border border-white/10 p-2 pl-3.5 shadow-2xl"
                >
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() =>
                                setMobileSection(prev => (prev === 'quote' ? 'machines' : 'quote'))
                            }
                            className="text-left min-w-0 flex-1"
                        >
                            <div className="text-[11px] font-semibold text-slate-300 truncate">
                                {draft.items.length}{' '}
                                {draft.items.length === 1 ? 'Item' : 'Items'} •{' '}
                                {mobileSection === 'quote' ? 'Back to Machines' : 'Tap to Review'}
                            </div>
                            <div className="text-base sm:text-lg font-black tabular-nums tracking-tight text-white leading-tight">
                                ₹{formatInr(totals.grand_total)}
                            </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={handleDownloadPdf}
                                className="h-9 px-3 rounded-xl bg-[#1C47C5] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 transition-all"
                            >
                                <Icons.Download className="w-3.5 h-3.5" />
                                <span>PDF</span>
                            </button>
                            <button
                                type="button"
                                disabled={saving || sharingWhatsApp}
                                onClick={handleWhatsAppShare}
                                className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                            >
                                <Icons.Whatsapp className="w-3.5 h-3.5" />
                                <span>{sharingWhatsApp ? '...' : 'WhatsApp'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* On-Demand Customer Details Modal for Phone */}
            <Modal
                isOpen={customerModalOpen}
                onClose={() => {
                    if (!saving) {
                        setCustomerModalOpen(false);
                        setPendingAction(null);
                    }
                }}
                title={
                    pendingAction
                        ? 'Enter Customer Details to Continue'
                        : 'Customer & Quotation Info'
                }
                size="sm"
            >
                <form onSubmit={handleCustomerModalSubmit}>
                    <Modal.Body className="space-y-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                                Customer Name *
                            </label>
                            <input
                                type="text"
                                required
                                autoFocus
                                value={draft.customer_name}
                                onChange={e =>
                                    setDraft(prev => ({ ...prev, customer_name: e.target.value }))
                                }
                                placeholder="Party / Farm / Mill name"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                                WhatsApp Phone
                            </label>
                            <input
                                type="tel"
                                value={draft.customer_phone}
                                onChange={e =>
                                    setDraft(prev => ({ ...prev, customer_phone: e.target.value }))
                                }
                                placeholder="e.g., 9876543210"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-dark-muted mb-1">
                                City / Location
                            </label>
                            <input
                                type="text"
                                value={draft.customer_location}
                                onChange={e =>
                                    setDraft(prev => ({
                                        ...prev,
                                        customer_location: e.target.value,
                                    }))
                                }
                                placeholder="e.g., Surat, GJ"
                                className={inputCls}
                            />
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setCustomerModalOpen(false);
                                setPendingAction(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                            {pendingAction === 'whatsapp'
                                ? 'Save & Send WhatsApp'
                                : pendingAction === 'pdf'
                                ? 'Save & Download PDF'
                                : pendingAction === 'save'
                                ? 'Save Quotation'
                                : 'Done'}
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
        </div>
    );
};
