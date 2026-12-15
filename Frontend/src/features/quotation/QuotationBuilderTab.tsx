import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { Modal } from '../../components/ui/Modal';
import { openWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
import { extractQuotationError } from './quotation.service';
import { exportQuotationPdf, shareQuotationToWhatsApp } from './quotationPdf';
import { QuotationCatalogPicker } from './QuotationCatalogPicker';
import { QuotationLineItemRow } from './QuotationLineItemRow';
import { QuotationMobilePicker } from './QuotationMobilePicker';
import {
    appendCatalogItemToLines,
    calculateQuotationTotals,
    formatInr,
    QuotationCatalogItem,
    QuotationCatalogItemType,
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
    'w-full h-9 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 text-xs sm:text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

const textareaCls =
    'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors resize-none';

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

    const totals = useMemo(
        () => calculateQuotationTotals(draft.items, draft.discount_amount),
        [draft.items, draft.discount_amount]
    );

    const addFromCatalog = (catalogItem: QuotationCatalogItem) => {
        setDraft(prev => ({
            ...prev,
            items: appendCatalogItemToLines(prev.items, catalogItem),
        }));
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
            {/* Phone Compact Sub-Navigation */}
            {standaloneMobile && (
                <div className="flex items-center justify-between gap-1.5">
                    <div className="inline-flex p-0.5 rounded-xl bg-slate-200/75 dark:bg-dark-card border border-slate-200/80 dark:border-dark-border gap-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setMobileSection('machines')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                mobileSection === 'machines'
                                    ? 'bg-white dark:bg-dark-bg text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            Machines
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileSection('accessories')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                mobileSection === 'accessories'
                                    ? 'bg-white dark:bg-dark-bg text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            Access.
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileSection('quote')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                mobileSection === 'quote'
                                    ? 'bg-white dark:bg-dark-bg text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            Quote ({draft.items.length})
                        </button>
                    </div>

                    <div className="flex items-center gap-1 min-w-0">
                        <button
                            type="button"
                            onClick={() => {
                                setPendingAction(null);
                                setCustomerModalOpen(true);
                            }}
                            className="h-8 px-2.5 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-[11px] font-bold text-slate-800 dark:text-white truncate max-w-[115px] shadow-2xs"
                            title={draft.customer_name || 'Set party details'}
                        >
                            {draft.customer_name.trim() || '+ Party'}
                        </button>
                        <button
                            type="button"
                            onClick={onResetNew}
                            title="Reset new quotation"
                            aria-label="Reset quotation"
                            className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0"
                        >
                            <Icons.Refresh className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Main Split Workspace: Sticky Picker Left + Quotation Document Sheet Right */}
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
                    <QuotationCatalogPicker
                        pickerTab={pickerTab}
                        setPickerTab={setPickerTab}
                        pickerSearch={pickerSearch}
                        setPickerSearch={setPickerSearch}
                        machines={machines}
                        accessories={accessories}
                        selectedMachineCategories={selectedMachineCategories}
                        selectedItems={draft.items}
                        hasAnyCatalog={catalog.length > 0}
                        onAddFromCatalog={addFromCatalog}
                        onAddCustomLine={addCustomLine}
                        onGoToCatalog={onGoToCatalog}
                        onZoomImage={setZoomedImage}
                    />
                )}

                {/* Right / Document Sheet */}
                {(!standaloneMobile || mobileSection === 'quote') && (
                    <div className={standaloneMobile ? 'space-y-4' : 'lg:col-span-7 space-y-4'}>
                        {/* Customer & Document Info Card */}
                        {!standaloneMobile && (
                            <section className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-2xs">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-dark-border">
                                    <div className="flex items-center gap-2">
                                        <Icons.Users className="w-4 h-4 text-primary dark:text-blue-400" />
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                            {isEditing
                                                ? `Editing ${draft.quote_no}`
                                                : 'Customer & Quotation Info'}
                                        </h2>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            type="text"
                                            aria-label="Quote number"
                                            value={draft.quote_no}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    quote_no: e.target.value,
                                                }))
                                            }
                                            placeholder="REQ-001"
                                            className="w-24 h-8 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
                                        />
                                        <div className="w-36">
                                            <IndianDateInput
                                                value={draft.date}
                                                onDateChange={date =>
                                                    setDraft(prev => ({ ...prev, date }))
                                                }
                                                className="w-full h-8 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
                                            />
                                        </div>
                                        <select
                                            value={draft.status}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    status: e.target.value as QuotationStatus,
                                                }))
                                            }
                                            aria-label="Quotation Status"
                                            className="h-8 text-xs font-semibold bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                                        >
                                            <option value="draft">Draft</option>
                                            <option value="sent">Sent</option>
                                            <option value="approved">Approved</option>
                                        </select>
                                        <button
                                            type="button"
                                            onClick={onResetNew}
                                            className="h-8 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg inline-flex items-center gap-1 transition-colors"
                                        >
                                            <Icons.Refresh className="w-3 h-3" />
                                            <span>Reset</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div>
                                        <label
                                            htmlFor="qb-customer-name"
                                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                                        >
                                            Customer Name <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            id="qb-customer-name"
                                            type="text"
                                            value={draft.customer_name}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    customer_name: e.target.value,
                                                }))
                                            }
                                            placeholder="Party / Farm / Mill name"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="qb-customer-phone"
                                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                                        >
                                            WhatsApp Phone
                                        </label>
                                        <input
                                            id="qb-customer-phone"
                                            type="tel"
                                            value={draft.customer_phone}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    customer_phone: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g., 9876543210"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="qb-customer-location"
                                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                                        >
                                            City / Location
                                        </label>
                                        <input
                                            id="qb-customer-location"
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
                                </div>
                            </section>
                        )}

                        {/* Quote Line Items */}
                        <section className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-2xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-dark-border">
                                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                    Quote Items ({draft.items.length})
                                </h2>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => addCustomLine('machine')}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg hover:border-primary text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                                    >
                                        + Machine
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => addCustomLine('accessory')}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg hover:border-primary text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                                    >
                                        + Accessory
                                    </button>
                                </div>
                            </div>

                            {draft.items.length === 0 ? (
                                <div className="py-10 text-center rounded-xl bg-slate-50 dark:bg-dark-bg border border-dashed border-slate-200 dark:border-dark-border">
                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                                        Select any Machine or Accessory on the left to add to this quotation
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {draft.items.map((item, idx) => (
                                        <QuotationLineItemRow
                                            key={item.row_id || `${item.name}-${idx}`}
                                            item={item}
                                            index={idx}
                                            onUpdate={updateLineItem}
                                            onRemove={removeLineItem}
                                        />
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Notes, Terms, Totals & Primary Share Dock */}
                        <section className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-4 shadow-2xs">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2.5">
                                    <div>
                                        <label
                                            htmlFor="qb-notes"
                                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                                        >
                                            Notes (Optional)
                                        </label>
                                        <textarea
                                            id="qb-notes"
                                            rows={2}
                                            value={draft.notes}
                                            onChange={e =>
                                                setDraft(prev => ({ ...prev, notes: e.target.value }))
                                            }
                                            placeholder="Delivery note or special instructions"
                                            className={textareaCls}
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="qb-terms"
                                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                                        >
                                            Terms &amp; Conditions
                                        </label>
                                        <textarea
                                            id="qb-terms"
                                            rows={4}
                                            value={draft.terms}
                                            onChange={e =>
                                                setDraft(prev => ({ ...prev, terms: e.target.value }))
                                            }
                                            className={textareaCls}
                                        />
                                    </div>
                                </div>

                                <div className="bg-slate-50 dark:bg-dark-bg rounded-xl p-3.5 border border-slate-200 dark:border-dark-border flex flex-col justify-between gap-2">
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                                            <span>Cost Subtotal</span>
                                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                                ₹{formatInr(totals.subtotal)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                                            <span>Discount (₹)</span>
                                            <input
                                                type="number"
                                                min="0"
                                                aria-label="Discount amount"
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
                                                className="w-24 h-7 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2 text-xs font-bold text-right tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                                            />
                                        </div>
                                        {totals.gst_5_total > 0 && (
                                            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                                                <span>GST @ 5%</span>
                                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                                    ₹{formatInr(totals.gst_5_total)}
                                                </span>
                                            </div>
                                        )}
                                        {totals.gst_18_total > 0 && (
                                            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                                                <span>GST @ 18%</span>
                                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                                    ₹{formatInr(totals.gst_18_total)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="pt-2.5 border-t border-slate-200 dark:border-dark-border flex items-baseline justify-between">
                                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                            Grand Total
                                        </span>
                                        <span className="text-xl font-black text-primary dark:text-blue-400 tabular-nums">
                                            ₹{formatInr(totals.grand_total)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-dark-border">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={saving}
                                    onClick={handleSaveAction}
                                    icon={<Icons.Save className="w-3.5 h-3.5" />}
                                >
                                    {saving ? 'Saving...' : 'Save Quote'}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={saving}
                                    onClick={handleDownloadPdf}
                                    icon={<Icons.Download className="w-3.5 h-3.5" />}
                                >
                                    Save &amp; PDF
                                </Button>
                                <button
                                    type="button"
                                    disabled={saving || sharingWhatsApp}
                                    onClick={handleWhatsAppShare}
                                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-2xs transition-colors inline-flex items-center gap-1.5"
                                >
                                    <Icons.Whatsapp className="w-3.5 h-3.5" />
                                    <span>{sharingWhatsApp ? 'Preparing PDF...' : 'WhatsApp PDF'}</span>
                                </button>
                            </div>
                        </section>
                    </div>
                )}
            </div>

            {/* Floating Glass Phone Bottom Action Dock */}
            {standaloneMobile && draft.items.length > 0 && (
                <div className="fixed safe-bottom-dock inset-x-3 max-w-md mx-auto z-40 rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white border border-white/10 p-2 pl-3.5 shadow-2xl">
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
                                className="h-9 px-3 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 transition-all"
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
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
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
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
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
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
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
                            variant="outline"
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
