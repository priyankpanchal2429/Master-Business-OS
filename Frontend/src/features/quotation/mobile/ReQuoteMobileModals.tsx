import React, { useEffect, useState } from 'react';
import { Icons } from '../../../components/Icons';
import {
    QUOTATION_GST_RATES,
    QuotationCatalogItemType,
    QuotationGstRate,
    QuotationLineItem,
    QuotationRecord,
} from '../quotation.types';
import type { QuotationOutputAction, QuotationToastFn } from '../quotationOutput';

interface PartyBottomSheetProps {
    isOpen: boolean;
    draft: QuotationRecord;
    setDraft: React.Dispatch<React.SetStateAction<QuotationRecord>>;
    pendingAction: QuotationOutputAction | null;
    saving: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
    showToast: QuotationToastFn;
}

const SHEET_INPUT_CLS =
    'w-full h-11 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg px-3.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

/**
 * Mobile bottom sheet for Customer Name, WhatsApp Phone, and City/Location entry.
 */
export const ReQuotePartySheet: React.FC<PartyBottomSheetProps> = ({
    isOpen,
    draft,
    setDraft,
    pendingAction,
    saving,
    onClose,
    onConfirm,
    showToast,
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !saving) onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, saving, onClose]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!draft.customer_name.trim()) {
            showToast('Please enter Customer Name', 'warning');
            return;
        }
        await onConfirm();
    };

    const submitLabel =
        pendingAction === 'whatsapp'
            ? 'Save & Send WhatsApp'
            : pendingAction === 'pdf'
            ? 'Save & Download PDF'
            : pendingAction === 'save'
            ? 'Save Quotation'
            : 'Save party';

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => {
                if (!saving) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="re-party-sheet-title"
        >
            <section
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text rounded-t-3xl border-t border-slate-200/80 dark:border-dark-border px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] shadow-2xl"
            >
                <div
                    aria-hidden="true"
                    className="w-9 h-1 rounded-full bg-slate-200 dark:bg-dark-border mx-auto mb-4"
                />
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <h2 id="re-party-sheet-title" className="text-lg font-bold leading-snug">
                            Party for this quote
                        </h2>
                        <p className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-0.5">
                            {pendingAction
                                ? 'Customer name is needed before generating or sharing.'
                                : 'Shown on the quote header, PDF, and WhatsApp message.'}
                        </p>
                    </div>
                    {!saving && (
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close party sheet"
                            className="w-8 h-8 rounded-xl border border-slate-200/80 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                        <label
                            htmlFor="rq-party-name"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                        >
                            Party / customer name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="rq-party-name"
                            type="text"
                            required
                            autoFocus
                            value={draft.customer_name}
                            onChange={e =>
                                setDraft(prev => ({ ...prev, customer_name: e.target.value }))
                            }
                            placeholder="e.g. Patel Agro Mill"
                            className={SHEET_INPUT_CLS}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label
                                htmlFor="rq-party-phone"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                            >
                                WhatsApp phone
                            </label>
                            <input
                                id="rq-party-phone"
                                type="tel"
                                value={draft.customer_phone}
                                onChange={e =>
                                    setDraft(prev => ({ ...prev, customer_phone: e.target.value }))
                                }
                                placeholder="9876543210"
                                className={SHEET_INPUT_CLS}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="rq-party-city"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                            >
                                City / location
                            </label>
                            <input
                                id="rq-party-city"
                                type="text"
                                value={draft.customer_location}
                                onChange={e =>
                                    setDraft(prev => ({
                                        ...prev,
                                        customer_location: e.target.value,
                                    }))
                                }
                                placeholder="e.g. Surat, GJ"
                                className={SHEET_INPUT_CLS}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="h-11 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-700 dark:text-slate-200 text-sm font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="h-11 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold disabled:opacity-60"
                        >
                            {saving ? 'Saving...' : submitLabel}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
};

interface CustomItemBottomSheetProps {
    isOpen: boolean;
    defaultType: QuotationCatalogItemType;
    onClose: () => void;
    onAddLine: (line: QuotationLineItem) => void;
    showToast: QuotationToastFn;
}

/**
 * Mobile bottom sheet for adding a one-off custom machine or accessory with explicit 5%/18% GST.
 */
export const ReQuoteCustomItemSheet: React.FC<CustomItemBottomSheetProps> = ({
    isOpen,
    defaultType,
    onClose,
    onAddLine,
    showToast,
}) => {
    const [itemType, setItemType] = useState<QuotationCatalogItemType>(defaultType);
    const [name, setName] = useState('');
    const [qty, setQty] = useState('1');
    const [price, setPrice] = useState('');
    const [gstRate, setGstRate] = useState<QuotationGstRate>(18);

    useEffect(() => {
        if (!isOpen) return;
        setItemType(defaultType);
        setName('');
        setQty('1');
        setPrice('');
        setGstRate(defaultType === 'machine' ? 5 : 18);
    }, [defaultType, isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) {
            showToast('Enter an item name', 'warning');
            return;
        }
        const parsedQty = Math.max(1, Math.round(Number(qty) || 1));
        const parsedPrice = Number(price || 0);
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
            showToast('Enter a valid non-negative price', 'warning');
            return;
        }

        const newLine: QuotationLineItem = {
            row_id: `qrow-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            item_type: itemType,
            machine_category: itemType === 'accessory' ? 'Universal' : 'Custom',
            name: trimmedName,
            model_number: '',
            description: '',
            qty: parsedQty,
            unit_price: parsedPrice,
            gst_rate: gstRate,
        };
        onAddLine(newLine);
        onClose();
        showToast(`Added "${trimmedName}" to quote`, 'success');
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="re-custom-sheet-title"
        >
            <section
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text rounded-t-3xl border-t border-slate-200/80 dark:border-dark-border px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] shadow-2xl"
            >
                <div
                    aria-hidden="true"
                    className="w-9 h-1 rounded-full bg-slate-200 dark:bg-dark-border mx-auto mb-4"
                />
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <h2 id="re-custom-sheet-title" className="text-lg font-bold leading-snug">
                            Add custom item
                        </h2>
                        <p className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-0.5">
                            Price before GST — choose 5% or 18% GST below.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close custom item sheet"
                        className="w-8 h-8 rounded-xl border border-slate-200/80 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/70 dark:border-dark-border">
                        {(['machine', 'accessory'] as const).map(type => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => setItemType(type)}
                                className={`h-8 rounded-lg text-xs font-semibold capitalize transition-colors ${
                                    itemType === type
                                        ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-white shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                {type}
                            </button>
                        ))}
                    </div>

                    <div>
                        <label
                            htmlFor="rq-custom-name"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                        >
                            Item name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="rq-custom-name"
                            type="text"
                            required
                            autoFocus
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. Installation & commissioning"
                            className={SHEET_INPUT_CLS}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label
                                htmlFor="rq-custom-price"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                            >
                                Price (₹, excl. GST)
                            </label>
                            <input
                                id="rq-custom-price"
                                type="number"
                                inputMode="numeric"
                                min="0"
                                step="1"
                                required
                                value={price}
                                onChange={e => setPrice(e.target.value)}
                                placeholder="e.g. 15000"
                                className={`${SHEET_INPUT_CLS} tabular-nums`}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="rq-custom-qty"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                            >
                                Quantity
                            </label>
                            <input
                                id="rq-custom-qty"
                                type="number"
                                inputMode="numeric"
                                min="1"
                                step="1"
                                required
                                value={qty}
                                onChange={e => setQty(e.target.value)}
                                className={`${SHEET_INPUT_CLS} tabular-nums`}
                            />
                        </div>
                    </div>

                    <div>
                        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            GST Rate
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                            {QUOTATION_GST_RATES.map(rate => (
                                <button
                                    key={rate}
                                    type="button"
                                    onClick={() => setGstRate(rate)}
                                    className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                                        gstRate === rate
                                            ? 'border-primary bg-blue-50 dark:bg-blue-500/20 text-primary dark:text-blue-300'
                                            : 'border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {rate}% GST
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-11 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-700 dark:text-slate-200 text-sm font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="h-11 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold"
                        >
                            Add to quote
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
};
