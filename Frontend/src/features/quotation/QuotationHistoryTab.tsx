import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { openWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
import { deleteQuotation, extractQuotationError } from './quotation.service';
import { exportQuotationPdf, shareQuotationToWhatsApp } from './quotationPdf';
import { formatInr, QuotationRecord, QuotationStatus } from './quotation.types';

interface QuotationHistoryTabProps {
    quotations: QuotationRecord[];
    loading: boolean;
    onEdit: (quotation: QuotationRecord) => void;
    onDuplicate: (quotation: QuotationRecord) => void;
    onRefresh: () => Promise<void>;
    showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const STATUS_BADGE: Record<QuotationStatus, string> = {
    draft: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    sent: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    approved: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
};

export const QuotationHistoryTab: React.FC<QuotationHistoryTabProps> = ({
    quotations,
    loading,
    onEdit,
    onDuplicate,
    onRefresh,
    showToast,
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
    const [sharingId, setSharingId] = useState<string | null>(null);
    const [quoteToDelete, setQuoteToDelete] = useState<QuotationRecord | null>(null);

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return quotations.filter(item => {
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (!q) return true;
            return (
                item.quote_no.toLowerCase().includes(q) ||
                item.customer_name.toLowerCase().includes(q) ||
                (item.customer_location || '').toLowerCase().includes(q) ||
                (item.customer_phone || '').toLowerCase().includes(q)
            );
        });
    }, [quotations, searchQuery, statusFilter]);

    const handleDownload = (q: QuotationRecord) => {
        try {
            const filename = exportQuotationPdf(q);
            showToast(`Downloaded ${filename}`, 'success');
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to generate PDF'), 'error');
        }
    };

    const handleWhatsAppShare = async (q: QuotationRecord) => {
        const id = q._id || q.quote_no;
        setSharingId(id);
        try {
            const result = await shareQuotationToWhatsApp(q);
            if (result.mode === 'cancelled') return;
            if (result.mode === 'shared') {
                showToast(`Quotation PDF attached (${result.filename})`, 'success');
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
            showToast(extractQuotationError(error, 'Failed to share quotation PDF'), 'error');
        } finally {
            setSharingId(null);
        }
    };

    const handleDelete = async () => {
        if (!quoteToDelete?._id) return;
        try {
            await deleteQuotation(quoteToDelete._id);
            showToast(`Deleted quotation ${quoteToDelete.quote_no}`, 'success');
            setQuoteToDelete(null);
            await onRefresh();
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to delete quotation'), 'error');
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-3.5 sm:p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-dark-bg p-1 gap-1">
                        {(['all', 'draft', 'sent', 'approved'] as const).map(st => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                                    statusFilter === st
                                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                    <span className="text-xs font-bold text-slate-400">
                        {filtered.length} quotation{filtered.length === 1 ? '' : 's'}
                    </span>
                </div>

                <div className="relative">
                    <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Search by customer name, phone, location, or REQ number..."
                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                    />
                </div>
            </div>

            {loading ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-10 text-center text-sm font-semibold text-slate-500 dark:text-dark-muted">
                    Loading saved quotations...
                </div>
            ) : filtered.length === 0 ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-10 text-center space-y-2">
                    <p className="text-base font-bold text-slate-800 dark:text-dark-text">
                        No quotations found
                    </p>
                    <p className="text-xs text-slate-500 dark:text-dark-muted">
                        Create a new machine + accessories quotation from the Build Quote tab.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {filtered.map(q => {
                        const isSharing = sharingId === (q._id || q.quote_no);
                        const machineCount = (q.items || []).filter(i => i.item_type === 'machine').length;
                        const accessoryCount = (q.items || []).filter(i => i.item_type === 'accessory').length;

                        return (
                            <div
                                key={q._id || q.quote_no}
                                className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 flex flex-col justify-between gap-3 shadow-xs"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-mono font-black text-blue-600 dark:text-blue-400">
                                            {q.quote_no}
                                        </span>
                                        <span
                                            className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                                                STATUS_BADGE[q.status || 'draft']
                                            }`}
                                        >
                                            {q.status || 'draft'}
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                                            {q.customer_name}
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-dark-muted truncate">
                                            {[q.customer_phone, q.customer_location, q.date]
                                                .filter(Boolean)
                                                .join(' • ')}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-dark-bg rounded-xl px-3 py-2">
                                        <span className="text-slate-600 dark:text-slate-300 font-semibold">
                                            {machineCount} Machine{machineCount === 1 ? '' : 's'} · {accessoryCount}{' '}
                                            Accessory
                                        </span>
                                        <span className="text-sm font-black text-slate-900 dark:text-white">
                                            ₹{formatInr(q.grand_total)}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-dark-border">
                                    <button
                                        type="button"
                                        onClick={() => onEdit(q)}
                                        className="flex-1 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-dark-hover text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 transition-colors"
                                    >
                                        <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(q)}
                                        className="px-2.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1 transition-colors"
                                        title="Download PDF"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" /> PDF
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSharing}
                                        onClick={() => handleWhatsAppShare(q)}
                                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white flex items-center gap-1 transition-colors"
                                        title="Share PDF via WhatsApp"
                                    >
                                        <Icons.Whatsapp className="w-3.5 h-3.5" />
                                        <span>{isSharing ? '...' : 'WhatsApp'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onDuplicate(q)}
                                        className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                                        title="Duplicate Quote"
                                    >
                                        <Icons.Copy className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setQuoteToDelete(q)}
                                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                        title="Delete Quote"
                                    >
                                        <Icons.Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                isOpen={Boolean(quoteToDelete)}
                title="Delete Quotation"
                message={`Delete quotation ${quoteToDelete?.quote_no || ''} for ${quoteToDelete?.customer_name || ''}?`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={handleDelete}
                onCancel={() => setQuoteToDelete(null)}
            />
        </div>
    );
};
