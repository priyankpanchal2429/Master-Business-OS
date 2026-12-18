import React, { useMemo, useState } from 'react';
import { Icons } from '../../../components/Icons';
import { QuotationCatalogTab } from '../QuotationCatalogTab';
import { QuotationHistoryTab } from '../QuotationHistoryTab';
import {
    dispatchQuotationExportAction,
    type QuotationOutputAction,
    type QuotationToastFn,
} from '../quotationOutput';
import {
    appendCatalogItemToLines,
    calculateQuotationTotals,
    formatInr,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationLineItem,
    QuotationRecord,
} from '../quotation.types';
import { ReQuoteMobileDeck } from './ReQuoteMobileDeck';
import { ReQuoteCustomItemSheet, ReQuotePartySheet } from './ReQuoteMobileModals';
import { ReQuoteMobileQuoteSheet } from './ReQuoteMobileQuoteSheet';

export type ReQuoteMobileTab = 'builder' | 'history' | 'catalog';

interface ReQuoteMobileShellProps {
    activeTab: ReQuoteMobileTab;
    setActiveTab: React.Dispatch<React.SetStateAction<ReQuoteMobileTab>>;
    draft: QuotationRecord;
    setDraft: React.Dispatch<React.SetStateAction<QuotationRecord>>;
    catalog: QuotationCatalogItem[];
    loadingCatalog: boolean;
    quotations: QuotationRecord[];
    loadingQuotes: boolean;
    saving: boolean;
    isDarkMode: boolean;
    onToggleDarkMode: () => void;
    showInstallButton: boolean;
    onInstallApp: () => void;
    onSave: (silent?: boolean, overrideDraft?: QuotationRecord) => Promise<QuotationRecord | null>;
    onResetNew: () => void;
    onEditFromHistory: (quotation: QuotationRecord) => void;
    onDuplicateFromHistory: (quotation: QuotationRecord) => void;
    onRefreshQuotes: () => Promise<void>;
    onRefreshCatalog: () => Promise<void>;
    onAddToQuoteFromCatalog: (item: QuotationCatalogItem) => void;
    showToast: QuotationToastFn;
}

/**
 * Full-viewport RE Quote Mobile PWA shell (/re-quote) aligned with MasterOS theme tokens,
 * pairing a sticky header + live Quote Bar + 3-tab bottom navigation with swipeable equipment
 * cards and bottom sheets for Party entry, Custom items, Product Details, and Quote Actions.
 */
export const ReQuoteMobileShell: React.FC<ReQuoteMobileShellProps> = ({
    activeTab,
    setActiveTab,
    draft,
    setDraft,
    catalog,
    loadingCatalog,
    quotations,
    loadingQuotes,
    saving,
    isDarkMode,
    onToggleDarkMode,
    showInstallButton,
    onInstallApp,
    onSave,
    onResetNew,
    onEditFromHistory,
    onDuplicateFromHistory,
    onRefreshQuotes,
    onRefreshCatalog,
    onAddToQuoteFromCatalog,
    showToast,
}) => {
    const [quoteSheetOpen, setQuoteSheetOpen] = useState(false);
    const [partySheetOpen, setPartySheetOpen] = useState(false);
    const [customSheetType, setCustomSheetType] = useState<QuotationCatalogItemType | null>(null);
    const [pendingAction, setPendingAction] = useState<QuotationOutputAction | null>(null);
    const [sharingWhatsApp, setSharingWhatsApp] = useState(false);

    const machines = useMemo(
        () => catalog.filter(item => item.item_type === 'machine'),
        [catalog]
    );
    const accessories = useMemo(
        () => catalog.filter(item => item.item_type === 'accessory'),
        [catalog]
    );

    const totals = useMemo(
        () => calculateQuotationTotals(draft.items, draft.discount_amount),
        [draft.items, draft.discount_amount]
    );

    const totalItemCount = useMemo(
        () => draft.items.reduce((sum, line) => sum + (Number(line.qty) || 1), 0),
        [draft.items]
    );

    const handleAddFromCatalog = (catalogItem: QuotationCatalogItem) => {
        setDraft(prev => ({
            ...prev,
            items: appendCatalogItemToLines(prev.items, catalogItem),
        }));
    };

    const handleAdjustCatalogQty = (catalogItemId: string, delta: number) => {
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

    const handleAddCustomLine = (line: QuotationLineItem) => {
        setDraft(prev => ({ ...prev, items: [...prev.items, line] }));
    };

    const executeQuoteAction = async (
        action: QuotationOutputAction,
        overrideDraft?: QuotationRecord
    ) => {
        const target = overrideDraft || draft;
        if (target.items.filter(i => i.name.trim()).length === 0) {
            showToast('Add at least one machine or accessory first', 'warning');
            return;
        }
        if (!target.customer_name.trim()) {
            setPendingAction(action);
            setPartySheetOpen(true);
            return;
        }

        const saved = await onSave(action !== 'save', target);
        if (!saved) return;

        if (action !== 'save') {
            await dispatchQuotationExportAction(saved, action, showToast, setSharingWhatsApp);
        }
    };

    const handlePartyConfirm = async () => {
        const actionToRun = pendingAction;
        setPartySheetOpen(false);
        setPendingAction(null);
        if (actionToRun) {
            await executeQuoteAction(actionToRun, draft);
        } else {
            showToast(
                draft.customer_name.trim()
                    ? `Party set: ${draft.customer_name.trim()}`
                    : 'Party updated',
                'success'
            );
        }
    };

    return (
        <div className="h-[100dvh] flex flex-col bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text overflow-hidden tabular-nums">
            {/* Compact App Header */}
            <header className="shrink-0 bg-white dark:bg-dark-card border-b border-slate-200/80 dark:border-dark-border px-4 safe-pt-header-sm pb-2">
                <div className="flex items-center gap-3">
                    <div
                        aria-hidden="true"
                        className="w-9 h-9 rounded-[10px] bg-primary text-white flex items-center justify-center shrink-0"
                    >
                        <Icons.Logo className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                                RE Quote
                            </h1>
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-400 text-xs font-semibold shrink-0">
                                #{draft.quote_no}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setPendingAction(null);
                                setPartySheetOpen(true);
                            }}
                            className={`mt-0.5 inline-flex items-center gap-1 text-xs font-semibold max-w-full ${
                                draft.customer_name.trim()
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-500 dark:text-dark-muted'
                            }`}
                        >
                            <Icons.Users className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                                {draft.customer_name.trim() || 'Add party'}
                            </span>
                            <Icons.ChevronRight className="w-3 h-3 shrink-0" />
                        </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {showInstallButton && (
                            <button
                                type="button"
                                onClick={onInstallApp}
                                className="h-9 px-3 rounded-[10px] bg-primary text-white text-xs font-semibold active:scale-95 transition-transform"
                            >
                                Install
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onResetNew}
                            title="Reset quotation"
                            aria-label="Reset quotation"
                            className="w-9 h-9 rounded-[10px] border border-slate-200/80 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 flex items-center justify-center"
                        >
                            <Icons.Refresh className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={onToggleDarkMode}
                            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            className="w-9 h-9 rounded-[10px] border border-slate-200/80 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 flex items-center justify-center"
                        >
                            {isDarkMode ? (
                                <Icons.Sun className="w-4 h-4" />
                            ) : (
                                <Icons.Moon className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                </div>
            </header>

            {/* Active Tab Body */}
            <main className="flex-1 min-h-0 flex flex-col">
                {activeTab === 'builder' && (
                    <ReQuoteMobileDeck
                        machines={machines}
                        accessories={accessories}
                        selectedItems={draft.items}
                        loadingCatalog={loadingCatalog}
                        onAddFromCatalog={handleAddFromCatalog}
                        onAdjustItemQty={handleAdjustCatalogQty}
                        onOpenCustomModal={type => setCustomSheetType(type)}
                        onGoToCatalog={() => setActiveTab('catalog')}
                    />
                )}

                {activeTab === 'history' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3">
                        <QuotationHistoryTab
                            quotations={quotations}
                            loading={loadingQuotes}
                            onEdit={onEditFromHistory}
                            onDuplicate={onDuplicateFromHistory}
                            onRefresh={onRefreshQuotes}
                            showToast={showToast}
                        />
                    </div>
                )}

                {activeTab === 'catalog' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3">
                        <QuotationCatalogTab
                            items={catalog}
                            loading={loadingCatalog}
                            onRefresh={onRefreshCatalog}
                            onAddToQuote={item => {
                                onAddToQuoteFromCatalog(item);
                                setActiveTab('builder');
                            }}
                            showToast={showToast}
                            compactMobile
                        />
                    </div>
                )}
            </main>

            {/* Sticky Quote Bar (shown on Build tab) */}
            {activeTab === 'builder' && (
                <div className="shrink-0 flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-dark-card border-t border-slate-200/80 dark:border-dark-border">
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold leading-tight text-slate-900 dark:text-white truncate">
                            <span className="text-primary dark:text-blue-400">
                                {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
                            </span>{' '}
                            · ₹{formatInr(totals.grand_total)}
                        </div>
                        <div className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-0.5 truncate">
                            Subtotal ₹{formatInr(totals.taxable_subtotal)} + GST ₹
                            {formatInr(totals.total_gst)}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setQuoteSheetOpen(true)}
                        className={`shrink-0 h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                            totalItemCount > 0
                                ? 'bg-primary hover:bg-primary-hover text-white'
                                : 'bg-slate-200/80 dark:bg-dark-bg text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border'
                        }`}
                    >
                        <Icons.FileText className="w-4 h-4" />
                        <span>View Quote</span>
                    </button>
                </div>
            )}

            {/* Bottom 3-Tab Bar */}
            <nav
                aria-label="Main navigation"
                className="shrink-0 grid grid-cols-3 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] bg-white dark:bg-dark-card border-t border-slate-200/80 dark:border-dark-border"
            >
                <button
                    type="button"
                    onClick={() => setActiveTab('builder')}
                    aria-pressed={activeTab === 'builder'}
                    className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                        activeTab === 'builder'
                            ? 'text-primary dark:text-blue-400'
                            : 'text-slate-500 dark:text-dark-muted'
                    }`}
                >
                    <Icons.FileText className="w-[18px] h-[18px]" />
                    <span>Build</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    aria-pressed={activeTab === 'history'}
                    className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                        activeTab === 'history'
                            ? 'text-primary dark:text-blue-400'
                            : 'text-slate-500 dark:text-dark-muted'
                    }`}
                >
                    <Icons.History className="w-[18px] h-[18px]" />
                    {quotations.length > 0 && (
                        <span className="absolute top-0.5 left-[calc(50%+10px)] min-w-4 h-4 px-1 rounded-full bg-primary text-white text-[10px] font-semibold flex items-center justify-center border border-white dark:border-dark-card tabular-nums">
                            {quotations.length}
                        </span>
                    )}
                    <span>Saved</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    aria-pressed={activeTab === 'catalog'}
                    className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                        activeTab === 'catalog'
                            ? 'text-primary dark:text-blue-400'
                            : 'text-slate-500 dark:text-dark-muted'
                    }`}
                >
                    <Icons.Grid className="w-[18px] h-[18px]" />
                    <span>Catalog</span>
                </button>
            </nav>

            {/* Interactive Bottom Sheets */}
            <ReQuoteMobileQuoteSheet
                isOpen={quoteSheetOpen}
                draft={draft}
                setDraft={setDraft}
                saving={saving}
                sharingWhatsApp={sharingWhatsApp}
                onClose={() => setQuoteSheetOpen(false)}
                onOpenPartySheet={() => {
                    setPendingAction(null);
                    setPartySheetOpen(true);
                }}
                onExecuteAction={action => executeQuoteAction(action)}
                onResetNew={onResetNew}
                showToast={showToast}
            />

            <ReQuotePartySheet
                isOpen={partySheetOpen}
                draft={draft}
                setDraft={setDraft}
                pendingAction={pendingAction}
                saving={saving}
                onClose={() => {
                    setPartySheetOpen(false);
                    setPendingAction(null);
                }}
                onConfirm={handlePartyConfirm}
                showToast={showToast}
            />

            <ReQuoteCustomItemSheet
                isOpen={customSheetType !== null}
                defaultType={customSheetType || 'machine'}
                onClose={() => setCustomSheetType(null)}
                onAddLine={handleAddCustomLine}
                showToast={showToast}
            />
        </div>
    );
};
