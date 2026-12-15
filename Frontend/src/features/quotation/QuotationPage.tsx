import React, { useCallback, useEffect, useState } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/Toast';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import { getTodayIstDateIso } from '../../utils/dateUtils';
import {
    createQuotation,
    extractQuotationError,
    getNextQuoteNumber,
    getQuotationCatalog,
    getQuotations,
    updateQuotation,
} from './quotation.service';
import {
    appendCatalogItemToLines,
    DEFAULT_QUOTATION_NOTE,
    DEFAULT_QUOTATION_TERMS,
    QuotationCatalogItem,
    QuotationRecord,
} from './quotation.types';
import { QuotationBuilderTab } from './QuotationBuilderTab';
import { QuotationHistoryTab } from './QuotationHistoryTab';
import { QuotationCatalogTab } from './QuotationCatalogTab';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface QuotationPageProps {
    standaloneMobile?: boolean;
}

type ActiveTab = 'builder' | 'history' | 'catalog';

const createEmptyDraft = (quoteNo = 'REQ-001'): QuotationRecord => ({
    quote_no: quoteNo,
    date: getTodayIstDateIso(),
    valid_until: '',
    customer_name: '',
    customer_phone: '',
    customer_location: '',
    items: [],
    discount_amount: 0,
    subtotal: 0,
    gst_5_total: 0,
    gst_18_total: 0,
    total_gst: 0,
    grand_total: 0,
    notes: DEFAULT_QUOTATION_NOTE,
    terms: DEFAULT_QUOTATION_TERMS,
    status: 'draft',
});

export const QuotationPage: React.FC<QuotationPageProps> = ({ standaloneMobile = false }) => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<ActiveTab>('builder');
    const [catalog, setCatalog] = useState<QuotationCatalogItem[]>([]);
    const [loadingCatalog, setLoadingCatalog] = useState(true);
    const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
    const [loadingQuotes, setLoadingQuotes] = useState(true);
    const [draft, setDraft] = useState<QuotationRecord>(() => createEmptyDraft('REQ-001'));
    const [saving, setSaving] = useState(false);

    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);
    const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

    useEffect(() => {
        if (standaloneMobile) {
            applyThemePreference(isDarkMode);
        }
    }, [isDarkMode, standaloneMobile]);

    useEffect(() => {
        if (!standaloneMobile) return;
        const handler = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e as BeforeInstallPromptEvent);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => window.removeEventListener('beforeinstallprompt', handler);
    }, [standaloneMobile]);

    const handleInstallApp = async () => {
        if (!installPrompt) return;
        await installPrompt.prompt();
        await installPrompt.userChoice;
        setInstallPrompt(null);
    };

    const loadCatalog = useCallback(async () => {
        setLoadingCatalog(true);
        try {
            const list = await getQuotationCatalog();
            setCatalog(list);
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to load quotation catalog'), 'error');
        } finally {
            setLoadingCatalog(false);
        }
    }, [showToast]);

    const loadQuotations = useCallback(async () => {
        setLoadingQuotes(true);
        try {
            const list = await getQuotations();
            setQuotations(list);
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to load quotations'), 'error');
        } finally {
            setLoadingQuotes(false);
        }
    }, [showToast]);

    const resetToNewQuote = useCallback(async () => {
        try {
            const nextNo = await getNextQuoteNumber();
            setDraft(createEmptyDraft(nextNo));
        } catch {
            setDraft(createEmptyDraft('REQ-001'));
        }
    }, []);

    useEffect(() => {
        loadCatalog();
        loadQuotations();
        resetToNewQuote();
    }, [loadCatalog, loadQuotations, resetToNewQuote]);

    const handleSaveQuote = async (
        silent = false,
        overrideDraft?: QuotationRecord
    ): Promise<QuotationRecord | null> => {
        const targetDraft = overrideDraft || draft;
        if (!targetDraft.customer_name.trim()) {
            showToast('Please enter Customer Name', 'warning');
            return null;
        }
        const validItems = targetDraft.items.filter(item => item.name.trim().length > 0);
        if (validItems.length === 0) {
            showToast('Add at least one machine or accessory', 'warning');
            return null;
        }

        setSaving(true);
        try {
            const payload: Partial<QuotationRecord> = {
                ...targetDraft,
                items: validItems,
            };

            const saved = targetDraft._id
                ? await updateQuotation(targetDraft._id, payload)
                : await createQuotation(payload);

            setDraft(saved);
            await loadQuotations();
            if (!silent) {
                showToast(`Saved quotation ${saved.quote_no}`, 'success');
            }
            return saved;
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to save quotation'), 'error');
            return null;
        } finally {
            setSaving(false);
        }
    };

    const handleEditFromHistory = (quotation: QuotationRecord) => {
        setDraft({
            ...quotation,
            items: (quotation.items || []).map((item, idx) => ({
                ...item,
                row_id: item.row_id || `hist-${idx}-${Date.now()}`,
            })),
        });
        setActiveTab('builder');
    };

    const handleDuplicateFromHistory = async (quotation: QuotationRecord) => {
        let nextNo = `REQ-${Math.floor(100 + Math.random() * 900)}`;
        try {
            nextNo = await getNextQuoteNumber();
        } catch {
            // Keep generated fallback number
        }

        setDraft({
            ...quotation,
            _id: undefined,
            quote_no: nextNo,
            date: getTodayIstDateIso(),
            status: 'draft',
            customer_name: `${quotation.customer_name} (Copy)`,
            items: (quotation.items || []).map((item, idx) => ({
                ...item,
                row_id: `dup-${idx}-${Date.now()}`,
            })),
        });
        setActiveTab('builder');
        showToast('Duplicated quotation into Builder', 'info');
    };

    const handleAddToQuoteFromCatalog = (item: QuotationCatalogItem) => {
        setDraft(prev => ({
            ...prev,
            items: appendCatalogItemToLines(prev.items, item),
        }));
        showToast(`Added "${item.name}" to quote`, 'success');
    };

    const quoteStatusDotClass =
        draft.status === 'approved'
            ? 'bg-emerald-500'
            : draft.status === 'sent'
            ? 'bg-blue-500'
            : 'bg-amber-500';

    const renderQuoteStatusBadge = () => (
        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs">
            <span className={`w-2 h-2 rounded-full ${quoteStatusDotClass}`} />
            <span className="font-mono">#{draft.quote_no}</span>
            <span className="text-slate-400 dark:text-dark-muted">·</span>
            <span className="capitalize">{draft.status}</span>
        </span>
    );

    const renderTabSwitcher = () => (
        <div className="inline-flex flex-wrap rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border p-1 gap-1 shadow-2xs">
            {(
                [
                    {
                        id: 'builder',
                        label: `${draft._id ? 'Edit Quote' : 'New Quote'}${
                            draft.items.length > 0 ? ` (${draft.items.length})` : ''
                        }`,
                        icon: Icons.FileText,
                    },
                    { id: 'history', label: `Saved (${quotations.length})`, icon: Icons.History },
                    { id: 'catalog', label: `Catalog (${catalog.length})`, icon: Icons.Grid },
                ] as const
            ).map(tab => {
                const TabIcon = tab.icon;
                const active = activeTab === tab.id;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all ${
                            active
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <TabIcon className="w-4 h-4" />
                        <span>{tab.label}</span>
                    </button>
                );
            })}
        </div>
    );

    const content = (
        <div className="space-y-4">
            {activeTab === 'builder' && (
                <QuotationBuilderTab
                    draft={draft}
                    setDraft={setDraft}
                    catalog={catalog}
                    isEditing={Boolean(draft._id)}
                    saving={saving}
                    onSave={handleSaveQuote}
                    onResetNew={resetToNewQuote}
                    onGoToCatalog={() => setActiveTab('catalog')}
                    showToast={showToast}
                    standaloneMobile={standaloneMobile}
                />
            )}
            {activeTab === 'history' && (
                <QuotationHistoryTab
                    quotations={quotations}
                    loading={loadingQuotes}
                    onEdit={handleEditFromHistory}
                    onDuplicate={handleDuplicateFromHistory}
                    onRefresh={loadQuotations}
                    showToast={showToast}
                />
            )}
            {activeTab === 'catalog' && (
                <QuotationCatalogTab
                    items={catalog}
                    loading={loadingCatalog}
                    onRefresh={loadCatalog}
                    onAddToQuote={handleAddToQuoteFromCatalog}
                    showToast={showToast}
                    compactMobile={standaloneMobile}
                />
            )}
        </div>
    );

    if (standaloneMobile) {
        return (
            <div className="min-h-[100dvh] bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text pb-24 overflow-x-clip">
                <header className="sticky top-0 z-30 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-slate-200/80 dark:border-dark-border px-3 sm:px-4 safe-pt-header-sm pb-2.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-1.5">
                        <div className="min-w-0 flex items-center gap-2">
                            <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate">
                                RE Quote
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-dark-bg text-[11px] font-mono font-bold text-slate-500 dark:text-dark-muted shrink-0">
                                #{draft.quote_no}
                            </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            {(
                                [
                                    { id: 'builder', label: 'Build' },
                                    { id: 'history', label: `Saved (${quotations.length})` },
                                    { id: 'catalog', label: 'Catalog' },
                                ] as const
                            ).map(tab => {
                                const active = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                                            active
                                                ? 'bg-primary/10 text-primary dark:bg-blue-500/15 dark:text-blue-400'
                                                : 'text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}

                            {installPrompt && (
                                <button
                                    type="button"
                                    onClick={handleInstallApp}
                                    className="px-2 py-1 rounded-lg bg-primary text-white text-[11px] font-bold shadow-xs active:scale-95 transition-transform"
                                >
                                    Install
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !isDarkMode;
                                    applyThemePreference(next);
                                    setIsDarkMode(next);
                                }}
                                className="w-7 h-7 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center shrink-0"
                                title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                                aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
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

                <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-3">{content}</main>
            </div>
        );
    }

    return (
        <div className="font-['DM_Sans',sans-serif] space-y-5">
            <PageHeader
                title="Quotation"
                subtitle="Standalone machine & accessory quotes with 5% / 18% GST"
                actions={
                    <div className="flex flex-wrap items-center gap-2.5">
                        {renderQuoteStatusBadge()}
                        {renderTabSwitcher()}
                    </div>
                }
                className="mb-1 px-1"
            />
            {content}
        </div>
    );
};
