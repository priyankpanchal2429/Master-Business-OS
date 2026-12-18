import React, { useEffect, useMemo, useState } from 'react';
import { Icons } from '../../../components/Icons';
import { IndianDateInput } from '../../../components/ui/IndianDateInput';
import {
    calculateQuotationTotals,
    formatInr,
    QUOTATION_GST_RATES,
    QuotationLineItem,
    QuotationRecord,
    QuotationStatus,
} from '../quotation.types';
import {
    buildQuotationTextSummary,
    type QuotationOutputAction,
    type QuotationToastFn,
} from '../quotationOutput';

interface ReQuoteMobileQuoteSheetProps {
    isOpen: boolean;
    draft: QuotationRecord;
    setDraft: React.Dispatch<React.SetStateAction<QuotationRecord>>;
    saving: boolean;
    sharingWhatsApp: boolean;
    onClose: () => void;
    onOpenPartySheet: () => void;
    onExecuteAction: (action: QuotationOutputAction) => Promise<void>;
    onResetNew: () => void;
    showToast: QuotationToastFn;
}

/**
 * Mobile bottom sheet for reviewing quote lines, editing quantities/discount/notes,
 * copying text summary, saving draft, downloading PDF, or sharing via WhatsApp.
 */
export const ReQuoteMobileQuoteSheet: React.FC<ReQuoteMobileQuoteSheetProps> = ({
    isOpen,
    draft,
    setDraft,
    saving,
    sharingWhatsApp,
    onClose,
    onOpenPartySheet,
    onExecuteAction,
    onResetNew,
    showToast,
}) => {
    const [showMoreOptions, setShowMoreOptions] = useState(false);
    const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);
    const [copiedSummary, setCopiedSummary] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !saving) onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, saving, onClose]);

    const totals = useMemo(
        () => calculateQuotationTotals(draft.items, draft.discount_amount),
        [draft.items, draft.discount_amount]
    );

    const totalItemCount = useMemo(
        () => draft.items.reduce((sum, line) => sum + (Number(line.qty) || 1), 0),
        [draft.items]
    );

    if (!isOpen) return null;

    const updateLineItem = (index: number, patch: Partial<QuotationLineItem>) => {
        setDraft(prev => {
            const next = [...prev.items];
            if (!next[index]) return prev;
            next[index] = { ...next[index], ...patch };
            return { ...prev, items: next };
        });
    };

    const adjustLineQty = (index: number, delta: number) => {
        const line = draft.items[index];
        if (!line) return;
        const nextQty = (Number(line.qty) || 1) + delta;
        if (nextQty <= 0) {
            setDraft(prev => ({
                ...prev,
                items: prev.items.filter((_, idx) => idx !== index),
            }));
            if (editingLineIndex === index) setEditingLineIndex(null);
            return;
        }
        updateLineItem(index, { qty: nextQty });
    };

    const handleCopySummary = async () => {
        if (draft.items.length === 0) {
            showToast('Add an item first', 'warning');
            return;
        }
        const text = buildQuotationTextSummary(draft);
        try {
            await navigator.clipboard.writeText(text);
            setCopiedSummary(true);
            showToast('Quote summary copied', 'success');
            setTimeout(() => setCopiedSummary(false), 2000);
        } catch {
            showToast('Clipboard not available on this device', 'warning');
        }
    };

    const partySummary = draft.customer_name.trim()
        ? [draft.customer_name.trim(), draft.customer_phone.trim(), draft.customer_location.trim()]
              .filter(Boolean)
              .join(' · ')
        : 'Add party details';

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => {
                if (!saving) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rq-quote-sheet-title"
        >
            <section
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text rounded-t-3xl border-t border-slate-200/80 dark:border-dark-border max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
            >
                <div className="shrink-0 px-5 pt-2.5 pb-3 border-b border-slate-200/80 dark:border-dark-border">
                    <div
                        aria-hidden="true"
                        className="w-9 h-1 rounded-full bg-slate-200 dark:bg-dark-border mx-auto mb-3"
                    />
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h2
                                id="rq-quote-sheet-title"
                                className="text-lg font-bold leading-snug flex items-center gap-2"
                            >
                                <span>Quote #{draft.quote_no}</span>
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold capitalize text-slate-600 dark:text-slate-300">
                                    {draft.status}
                                </span>
                            </h2>
                            <button
                                type="button"
                                onClick={onOpenPartySheet}
                                className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary dark:text-blue-400 hover:underline max-w-full"
                            >
                                <Icons.MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{partySummary}</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close quote sheet"
                            className="w-8 h-8 rounded-xl border border-slate-200/80 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
                    {draft.items.length === 0 ? (
                        <div className="py-10 text-center space-y-2">
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                Nothing in this quote yet
                            </p>
                            <p className="text-xs text-slate-500 dark:text-dark-muted">
                                Tap + Add on any machine or accessory to include it here.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-slate-200/75 dark:divide-dark-border">
                                {draft.items.map((item, idx) => {
                                    const qty = Math.max(1, Number(item.qty) || 1);
                                    const unitPrice = Number(item.unit_price) || 0;
                                    const lineSubtotal = qty * unitPrice;
                                    const displayLabel = item.model_number?.trim()
                                        ? `${item.model_number.trim()} · ${item.name}`
                                        : item.name;
                                    const isEditingLine = editingLineIndex === idx;

                                    return (
                                        <div
                                            key={item.row_id || `${item.name}-${idx}`}
                                            className="py-3 space-y-2"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex-1 min-w-0">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditingLineIndex(
                                                                isEditingLine ? null : idx
                                                            )
                                                        }
                                                        className="text-left w-full"
                                                    >
                                                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                            {displayLabel}
                                                        </div>
                                                        <div className="text-[11px] font-medium text-slate-500 dark:text-dark-muted mt-0.5 tabular-nums">
                                                            ₹{formatInr(unitPrice)} + {item.gst_rate}% GST each
                                                            <span className="ml-1.5 text-primary dark:text-blue-400">
                                                                · Edit
                                                            </span>
                                                        </div>
                                                    </button>
                                                </div>

                                                <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border overflow-hidden shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => adjustLineQty(idx, -1)}
                                                        aria-label="Decrease quantity"
                                                        className="w-8 h-8 flex items-center justify-center text-primary dark:text-blue-400 font-bold text-base"
                                                    >
                                                        −
                                                    </button>
                                                    <span className="min-w-6 text-center text-xs font-bold tabular-nums">
                                                        {qty}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => adjustLineQty(idx, 1)}
                                                        aria-label="Increase quantity"
                                                        className="w-8 h-8 flex items-center justify-center text-primary dark:text-blue-400 font-bold text-base"
                                                    >
                                                        +
                                                    </button>
                                                </div>

                                                <div className="min-w-[68px] text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                                                    ₹{formatInr(lineSubtotal)}
                                                </div>
                                            </div>

                                            {isEditingLine && (
                                                <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3 space-y-2.5">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                                                Unit price (₹)
                                                            </label>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={item.unit_price}
                                                                onChange={e =>
                                                                    updateLineItem(idx, {
                                                                        unit_price: Math.max(
                                                                            0,
                                                                            Number(e.target.value) || 0
                                                                        ),
                                                                    })
                                                                }
                                                                className="w-full h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 text-xs font-semibold tabular-nums focus:outline-none focus:border-primary"
                                                            />
                                                        </div>
                                                        <div>
                                                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                                                GST %
                                                            </span>
                                                            <div className="grid grid-cols-2 gap-1">
                                                                {QUOTATION_GST_RATES.map(rate => (
                                                                    <button
                                                                        key={rate}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            updateLineItem(idx, {
                                                                                gst_rate: rate,
                                                                            })
                                                                        }
                                                                        className={`h-8 rounded-lg border text-xs font-semibold ${
                                                                            item.gst_rate === rate
                                                                                ? 'border-primary bg-blue-50 dark:bg-blue-500/20 text-primary dark:text-blue-300'
                                                                                : 'border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-600 dark:text-slate-300'
                                                                        }`}
                                                                    >
                                                                        {rate}%
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Discount */}
                            <div className="flex items-center justify-between py-2.5 border-y border-slate-200/75 dark:border-dark-border">
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    Discount (₹)
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    aria-label="Discount amount"
                                    value={draft.discount_amount}
                                    onChange={e =>
                                        setDraft(prev => ({
                                            ...prev,
                                            discount_amount: Math.max(0, Number(e.target.value) || 0),
                                        }))
                                    }
                                    className="w-28 h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg px-2.5 text-right text-xs font-bold tabular-nums focus:outline-none focus:border-primary"
                                />
                            </div>

                            {/* Totals Summary */}
                            <div className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                                <div className="flex justify-between">
                                    <span>
                                        Subtotal ({totalItemCount}{' '}
                                        {totalItemCount === 1 ? 'item' : 'items'})
                                    </span>
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                        ₹{formatInr(totals.subtotal)}
                                    </span>
                                </div>
                                {totals.discount_amount > 0 && (
                                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                        <span>Discount</span>
                                        <span className="font-semibold">
                                            −₹{formatInr(totals.discount_amount)}
                                        </span>
                                    </div>
                                )}
                                {totals.gst_5_total > 0 && (
                                    <div className="flex justify-between">
                                        <span>GST @ 5%</span>
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                            ₹{formatInr(totals.gst_5_total)}
                                        </span>
                                    </div>
                                )}
                                {totals.gst_18_total > 0 && (
                                    <div className="flex justify-between">
                                        <span>GST @ 18%</span>
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                            ₹{formatInr(totals.gst_18_total)}
                                        </span>
                                    </div>
                                )}
                                <div className="pt-2.5 mt-1.5 border-t border-dashed border-slate-200 dark:border-dark-border flex justify-between items-baseline text-base font-bold text-slate-900 dark:text-white">
                                    <span>Grand total</span>
                                    <span className="text-primary dark:text-blue-400">
                                        ₹{formatInr(totals.grand_total)}
                                    </span>
                                </div>
                            </div>

                            {/* Quick Meta Chips */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={onOpenPartySheet}
                                    className="px-3 py-1.5 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
                                >
                                    <Icons.Edit className="w-3 h-3" />
                                    <span>Party Info</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowMoreOptions(prev => !prev)}
                                    className="px-3 py-1.5 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
                                >
                                    <Icons.FileText className="w-3 h-3" />
                                    <span>Date, Status &amp; Notes</span>
                                    <Icons.ChevronDown
                                        className={`w-3 h-3 transition-transform ${
                                            showMoreOptions ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCopySummary}
                                    className="px-3 py-1.5 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
                                >
                                    <Icons.Copy className="w-3 h-3" />
                                    <span>{copiedSummary ? 'Copied' : 'Copy text'}</span>
                                </button>
                                {draft.items.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onResetNew();
                                            onClose();
                                        }}
                                        className="px-3 py-1.5 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold text-slate-500 dark:text-dark-muted inline-flex items-center gap-1.5"
                                    >
                                        <Icons.Refresh className="w-3 h-3" />
                                        <span>New quote</span>
                                    </button>
                                )}
                            </div>

                            {showMoreOptions && (
                                <div className="rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3.5 space-y-3">
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                                Quote Date
                                            </label>
                                            <IndianDateInput
                                                value={draft.date}
                                                onDateChange={date =>
                                                    setDraft(prev => ({ ...prev, date }))
                                                }
                                                className="w-full h-9 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 text-xs font-semibold"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                                Status
                                            </label>
                                            <select
                                                value={draft.status}
                                                onChange={e =>
                                                    setDraft(prev => ({
                                                        ...prev,
                                                        status: e.target.value as QuotationStatus,
                                                    }))
                                                }
                                                className="w-full h-9 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2.5 text-xs font-semibold"
                                            >
                                                <option value="draft">Draft</option>
                                                <option value="sent">Sent</option>
                                                <option value="approved">Approved</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                            Notes
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={draft.notes}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    notes: e.target.value,
                                                }))
                                            }
                                            className="w-full rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-2 text-xs resize-none focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                            Terms &amp; Conditions
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={draft.terms}
                                            onChange={e =>
                                                setDraft(prev => ({
                                                    ...prev,
                                                    terms: e.target.value,
                                                }))
                                            }
                                            className="w-full rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card p-2 text-xs resize-none focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Primary Save / PDF / WhatsApp Action Dock */}
                <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            disabled={saving || draft.items.length === 0}
                            onClick={() => onExecuteAction('save')}
                            className="h-10 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            <Icons.Save className="w-4 h-4" />
                            <span>{saving ? 'Saving...' : 'Save Draft'}</span>
                        </button>
                        <button
                            type="button"
                            disabled={saving || draft.items.length === 0}
                            onClick={() => onExecuteAction('pdf')}
                            className="h-10 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            <Icons.Download className="w-4 h-4" />
                            <span>Save &amp; PDF</span>
                        </button>
                    </div>
                    <button
                        type="button"
                        disabled={saving || sharingWhatsApp || draft.items.length === 0}
                        onClick={() => onExecuteAction('whatsapp')}
                        className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        <Icons.Whatsapp className="w-4 h-4" />
                        <span>
                            {sharingWhatsApp ? 'Preparing PDF...' : 'Save & Send WhatsApp PDF'}
                        </span>
                    </button>
                </div>
            </section>
        </div>
    );
};
