import React, { useState, useCallback, useEffect } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';

import {
    FactoryLogEntry,
    FactoryLogCategory,
    FactoryLogStatus,
    CATEGORIES,
    getEntries,
    createEntry,
    updateEntry,
    updateStatus,
    deleteEntry,
} from './factoryLog.service';
import { FactoryLogForm } from './FactoryLogForm';
import { FactoryLogDetail } from './FactoryLogDetail';

/**
 * FactoryLogWidget
 *
 * Paper & Pen Aesthetic:
 * Dark Charcoal Gray Paper Texture background paired with sharp, vibrant Yellow Pen ink typography.
 */

// Category badge styles tailored for the yellow-on-dark-paper palette
const CATEGORY_TAG: Record<FactoryLogCategory, { label: string; bg: string; text: string; border: string }> = {
    TASK: {
        label: 'Task',
        bg: 'bg-yellow-400/10',
        text: 'text-yellow-300',
        border: 'border-yellow-400/30',
    },
    REMINDER: {
        label: 'Reminder',
        bg: 'bg-amber-400/15',
        text: 'text-amber-300',
        border: 'border-amber-400/40',
    },
    VISITOR: {
        label: 'Visitor',
        bg: 'bg-orange-400/15',
        text: 'text-orange-300',
        border: 'border-orange-400/35',
    },
    LABOUR: {
        label: 'Labour',
        bg: 'bg-lime-400/15',
        text: 'text-lime-300',
        border: 'border-lime-400/35',
    },
    EVENT: {
        label: 'Event',
        bg: 'bg-zinc-700/30',
        text: 'text-yellow-200/80',
        border: 'border-zinc-600/40',
    },
};

// Helpers
const formatShortDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

const isOverdue = (entry: FactoryLogEntry) => {
    if (!entry.dueDate) return false;
    if (entry.status === 'COMPLETED' || entry.status === 'CANCELLED') return false;
    return new Date(entry.dueDate) < new Date(new Date().toDateString());
};

const isDueToday = (entry: FactoryLogEntry) => {
    if (!entry.dueDate) return false;
    if (entry.status === 'COMPLETED' || entry.status === 'CANCELLED') return false;
    return new Date(entry.dueDate).toDateString() === new Date().toDateString();
};

const INITIAL_VISIBLE = 8;

export const FactoryLogWidget: React.FC = () => {
    const { showToast } = useToast();

    // Filter state
    const [activeCategory, setActiveCategory] = useState<FactoryLogCategory | 'ALL'>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [showAll, setShowAll] = useState(false);

    // Quick-add state
    const [quickAddValue, setQuickAddValue] = useState('');
    const [quickAdding, setQuickAdding] = useState(false);

    // Modal state
    const [showForm, setShowForm] = useState(false);
    const [editingEntry, setEditingEntry] = useState<FactoryLogEntry | null>(null);
    const [detailEntry, setDetailEntry] = useState<FactoryLogEntry | null>(null);
    const [showDetail, setShowDetail] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [showSearch, setShowSearch] = useState(false);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => setSearchQuery(searchInput), 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // Data fetching
    const fetchEntries = useCallback(async () => {
        const filters: Record<string, any> = { limit: 200, sortBy: 'date', sortOrder: 'desc' };
        if (activeCategory !== 'ALL') filters.category = activeCategory;
        if (searchQuery.trim()) filters.search = searchQuery.trim();
        const result = await getEntries(filters);
        return result.data;
    }, [activeCategory, searchQuery]);

    const {
        data: entries,
        isLoading,
        refresh: refreshEntries,
        setData: setEntries,
    } = useCachedFetch<FactoryLogEntry[]>('factory-log-widget', fetchEntries, [activeCategory, searchQuery]);

    const entryList = entries || [];

    // Sort: pending/in-progress first, then completed/cancelled
    const sortedEntries = [...entryList].sort((a, b) => {
        const activeStatuses = ['PENDING', 'IN_PROGRESS'];
        const aActive = activeStatuses.includes(a.status) ? 0 : 1;
        const bActive = activeStatuses.includes(b.status) ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        if (aActive === 0) {
            const aOverdue = isOverdue(a) ? 0 : 1;
            const bOverdue = isOverdue(b) ? 0 : 1;
            if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        }
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const visibleEntries = showAll ? sortedEntries : sortedEntries.slice(0, INITIAL_VISIBLE);
    const hasMore = sortedEntries.length > INITIAL_VISIBLE;

    // Quick-add handler
    const handleQuickAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const title = quickAddValue.trim();
        if (!title) return;

        setQuickAdding(true);
        try {
            await createEntry({
                category: 'TASK',
                title,
                date: new Date().toISOString(),
                priority: 'MEDIUM',
                status: 'PENDING',
            });
            setQuickAddValue('');
            showToast('Task recorded in yellow ink', 'success');
            refreshEntries();
        } catch (err: any) {
            showToast(err.message || 'Failed to add task', 'error');
        } finally {
            setQuickAdding(false);
        }
    };

    // CRUD handlers
    const handleSave = async (data: Partial<FactoryLogEntry>) => {
        try {
            if (editingEntry) {
                const updated = await updateEntry(editingEntry._id, data);
                setEntries(entryList.map(e => (e._id === updated._id ? updated : e)));
                showToast('Entry updated', 'success');
            } else {
                await createEntry(data);
                showToast('Entry created', 'success');
            }
            setEditingEntry(null);
            refreshEntries();
        } catch (err: any) {
            showToast(err.message || 'Failed to save', 'error');
            throw err;
        }
    };

    const handleStatusChange = async (id: string, status: FactoryLogStatus) => {
        try {
            const updated = await updateStatus(id, status);
            setEntries(entryList.map(e => (e._id === updated._id ? updated : e)));
            if (detailEntry?._id === id) setDetailEntry(updated);
            showToast(status === 'COMPLETED' ? 'Marked done ✓' : `Status: ${status.replace('_', ' ')}`, 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to update', 'error');
        }
    };

    const handleDelete = async () => {
        if (!deletingId) return;
        try {
            await deleteEntry(deletingId);
            setEntries(entryList.filter(e => e._id !== deletingId));
            showToast('Entry deleted', 'success');
            setShowDetail(false);
            setDetailEntry(null);
            refreshEntries();
        } catch (err: any) {
            showToast(err.message || 'Failed to delete', 'error');
        } finally {
            setShowDeleteConfirm(false);
            setDeletingId(null);
        }
    };

    const handleQuickComplete = (e: React.MouseEvent, entry: FactoryLogEntry) => {
        e.stopPropagation();
        const newStatus = entry.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
        handleStatusChange(entry._id, newStatus);
    };

    const openDetail = (entry: FactoryLogEntry) => {
        setDetailEntry(entry);
        setShowDetail(true);
    };

    const openEdit = (entry: FactoryLogEntry) => {
        setEditingEntry(entry);
        setShowDetail(false);
        setShowForm(true);
    };

    const confirmDelete = (id: string) => {
        setDeletingId(id);
        setShowDeleteConfirm(true);
    };

    // Counts
    const pendingCount = entryList.filter(e => e.status === 'PENDING' || e.status === 'IN_PROGRESS').length;
    const overdueCount = entryList.filter(e => isOverdue(e)).length;

    return (
        <>
            {/* Main Widget Card: Dark Charcoal Gray Paper Texture */}
            <div className="relative bg-[#1a1d24] text-white rounded-3xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.2)] border border-zinc-700/60 flex flex-col overflow-hidden shrink-0">
                {/* Embedded SVG Paper Fiber Texture Overlay */}
                <div
                    className="absolute inset-0 pointer-events-none opacity-25 mix-blend-screen rounded-3xl"
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.15'/%3E%3C/svg%3E")`,
                    }}
                />

                {/* Header */}
                <div className="relative z-10 flex justify-between items-end mb-6 shrink-0 px-2">
                    <div>
                        <h3 className="text-[#facc15] font-light text-[22px] tracking-tight">
                            Factory <span className="font-black text-[#fde047]">Journal & Tasks</span>
                        </h3>
                    </div>
                    <div className="flex items-center gap-4">
                        {/* Live pending indicator in yellow */}
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse"></span>
                            <span className="text-[12px] font-bold text-yellow-300 tracking-wide">
                                {pendingCount} PENDING
                            </span>
                        </div>
                        {overdueCount > 0 && (
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                <span className="text-[12px] font-bold text-red-400 tracking-wide">
                                    {overdueCount} OVERDUE
                                </span>
                            </div>
                        )}
                        {/* Search toggle */}
                        <button
                            onClick={() => setShowSearch(!showSearch)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                                showSearch
                                    ? 'bg-[#facc15] text-zinc-950 font-black shadow-sm'
                                    : 'text-yellow-400/80 hover:text-yellow-200 hover:bg-yellow-400/10'
                            }`}
                            title="Search journal"
                        >
                            <Icons.Search className="w-3.5 h-3.5" />
                        </button>
                        {/* New Entry button */}
                        <button
                            onClick={() => {
                                setEditingEntry(null);
                                setShowForm(true);
                            }}
                            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12px] font-black bg-[#facc15] hover:bg-[#eab308] text-zinc-950 transition-colors shadow-sm"
                        >
                            <Icons.Plus className="w-3.5 h-3.5 stroke-[3]" />
                            New Entry
                        </button>
                    </div>
                </div>

                {/* Quick-Add Bar with Yellow Pen Styling */}
                <div className="relative z-10 mb-4 px-2">
                    <form
                        onSubmit={handleQuickAdd}
                        className="flex items-center gap-3 bg-[#13161c] border border-yellow-500/30 rounded-2xl px-4 py-2.5 focus-within:border-yellow-400 focus-within:ring-2 focus-within:ring-yellow-400/20 transition-all shadow-inner"
                    >
                        <Icons.Edit className="w-4 h-4 text-yellow-400 shrink-0" />
                        <input
                            type="text"
                            value={quickAddValue}
                            onChange={e => setQuickAddValue(e.target.value)}
                            placeholder="Write a task, labour note, or reminder and press Enter..."
                            className="flex-1 bg-transparent border-0 outline-none text-[13.5px] font-semibold text-[#facc15] placeholder:text-yellow-500/35"
                            disabled={quickAdding}
                        />
                        {quickAddValue.trim() ? (
                            <button
                                type="submit"
                                disabled={quickAdding}
                                className="px-3.5 py-1 text-xs font-black bg-[#facc15] hover:bg-[#eab308] text-zinc-950 rounded-xl shadow-xs transition-colors shrink-0 disabled:opacity-50"
                            >
                                {quickAdding ? 'Writing...' : 'Write'}
                            </button>
                        ) : (
                            <span className="text-[10px] font-bold text-yellow-400/70 bg-yellow-400/10 px-2 py-0.5 rounded-md border border-yellow-500/30 shrink-0 select-none">
                                Enter ↵
                            </span>
                        )}
                    </form>
                </div>

                {/* Search Bar (toggleable) */}
                {showSearch && (
                    <div className="relative z-10 mb-4 px-2">
                        <div className="relative">
                            <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-yellow-400/60" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                placeholder="Search by title, visitor, labourer, or tags..."
                                autoFocus
                                className="w-full pl-9 pr-4 py-2 rounded-xl border border-yellow-500/30 bg-[#13161c] text-sm font-semibold text-[#facc15] placeholder:text-yellow-500/35 focus:outline-none focus:ring-2 focus:ring-yellow-400/20 focus:border-yellow-400 transition-all"
                            />
                        </div>
                    </div>
                )}

                {/* Category Filter Pills */}
                <div className="relative z-10 flex items-center gap-1.5 mb-4 px-2 overflow-x-auto hide-scrollbar pb-1">
                    <button
                        onClick={() => setActiveCategory('ALL')}
                        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-black whitespace-nowrap transition-colors ${
                            activeCategory === 'ALL'
                                ? 'bg-[#facc15] text-zinc-950 shadow-sm'
                                : 'text-yellow-300/80 hover:text-yellow-200 hover:bg-yellow-400/10'
                        }`}
                    >
                        All
                        <span className={`text-[10px] ${activeCategory === 'ALL' ? 'opacity-90' : 'text-yellow-400/60'}`}>
                            {entryList.length}
                        </span>
                    </button>
                    {CATEGORIES.map(cat => {
                        const count = entryList.filter(e => e.category === cat.value).length;
                        const isActive = activeCategory === cat.value;
                        return (
                            <button
                                key={cat.value}
                                onClick={() => setActiveCategory(cat.value)}
                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-black whitespace-nowrap transition-colors ${
                                    isActive
                                        ? 'bg-[#facc15] text-zinc-950 shadow-sm'
                                        : 'text-yellow-300/80 hover:text-yellow-200 hover:bg-yellow-400/10'
                                }`}
                            >
                                {cat.label}
                                {count > 0 && (
                                    <span className={`text-[10px] ${isActive ? 'opacity-90' : 'text-yellow-400/60'}`}>
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Entry Items List: Yellow Pen on Charcoal Paper */}
                <div className="relative z-10 space-y-1.5 px-2">
                    {isLoading && entryList.length === 0 ? (
                        <div className="flex items-center justify-center py-12">
                            <div className="w-6 h-6 border-2 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin" />
                        </div>
                    ) : sortedEntries.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 flex items-center justify-center mb-3">
                                <Icons.FileText className="w-6 h-6" />
                            </div>
                            <p className="text-sm font-bold text-[#facc15]">No journal entries found</p>
                            <p className="text-xs text-yellow-400/60 mt-0.5">
                                {searchQuery || activeCategory !== 'ALL'
                                    ? 'Try adjusting your search or category filter'
                                    : 'Write a task above or click "+ New Entry" to get started'}
                            </p>
                        </div>
                    ) : (
                        <>
                            {visibleEntries.map(entry => {
                                const overdue = isOverdue(entry);
                                const dueToday = isDueToday(entry);
                                const isCompleted = entry.status === 'COMPLETED';
                                const isCancelled = entry.status === 'CANCELLED';
                                const isDone = isCompleted || isCancelled;
                                const catTag = CATEGORY_TAG[entry.category] || CATEGORY_TAG.TASK;

                                return (
                                    <div
                                        key={entry._id}
                                        onClick={() => openDetail(entry)}
                                        className={`
                                            group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer
                                            border transition-all duration-150
                                            ${overdue
                                                ? 'bg-red-950/30 border-red-500/50 hover:bg-red-950/40'
                                                : 'bg-[#14171d] border-yellow-500/20 hover:border-yellow-400/50 hover:bg-[#181c24]'
                                            }
                                        `}
                                    >
                                        {/* Checkbox with Yellow Pen Styling */}
                                        <button
                                            onClick={e => handleQuickComplete(e, entry)}
                                            className={`
                                                w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all
                                                ${isCompleted
                                                    ? 'bg-[#facc15] border-[#facc15] text-zinc-950 font-black shadow-xs'
                                                    : 'border-yellow-400/70 group-hover:border-yellow-300 group-hover:bg-yellow-400/10'
                                                }
                                            `}
                                            title={isCompleted ? 'Mark pending' : 'Mark done'}
                                        >
                                            {isCompleted && <Icons.Check className="w-3.5 h-3.5 stroke-[3]" />}
                                        </button>

                                        {/* Title & metadata in vivid yellow pen ink */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className={`text-[13.5px] font-bold tracking-tight truncate ${
                                                    isDone
                                                        ? 'line-through text-yellow-600/40'
                                                        : 'text-[#facc15]'
                                                }`}>
                                                    {entry.title}
                                                </p>
                                            </div>

                                            {/* Sub-info for special categories */}
                                            {entry.category === 'VISITOR' && entry.visitorName && (
                                                <p className="text-[11px] text-yellow-300/80 font-medium truncate mt-0.5">
                                                    {entry.visitorName}{entry.visitorCompany ? ` · ${entry.visitorCompany}` : ''}
                                                </p>
                                            )}
                                            {entry.category === 'LABOUR' && entry.amount !== undefined && (
                                                <p className={`text-[11px] font-bold truncate mt-0.5 ${
                                                    entry.paymentStatus === 'PAID' ? 'text-lime-400' :
                                                    entry.paymentStatus === 'PARTIAL' ? 'text-amber-400' : 'text-red-400'
                                                }`}>
                                                    ₹{entry.amount.toLocaleString('en-IN')} · {entry.paymentStatus}
                                                </p>
                                            )}
                                        </div>

                                        {/* Right side: Category badge + urgency + date */}
                                        <div className="flex items-center gap-2 shrink-0">
                                            {/* Category Badge */}
                                            <span className={`text-[10.5px] font-black px-2.5 py-0.5 rounded-full border ${catTag.bg} ${catTag.text} ${catTag.border}`}>
                                                {catTag.label}
                                            </span>

                                            {/* Overdue / Due Today Badge */}
                                            {overdue && (
                                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-950/60 text-red-300 border border-red-500/60">
                                                    Overdue
                                                </span>
                                            )}
                                            {dueToday && !overdue && (
                                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-400/20 text-[#fde047] border border-yellow-400/60">
                                                    Today
                                                </span>
                                            )}

                                            {/* Priority tags (for active items) */}
                                            {!isDone && entry.priority === 'URGENT' && (
                                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40">
                                                    Urgent
                                                </span>
                                            )}
                                            {!isDone && entry.priority === 'HIGH' && (
                                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-400/15 text-yellow-300 border border-yellow-400/30">
                                                    High
                                                </span>
                                            )}

                                            {/* Done Badge */}
                                            {isDone && (
                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-yellow-500/50 border border-zinc-700">
                                                    {entry.status === 'COMPLETED' ? 'Done' : 'Cancelled'}
                                                </span>
                                            )}

                                            {/* Due Date */}
                                            {entry.dueDate && !isDone && (
                                                <span className={`text-[11px] font-bold ${
                                                    overdue ? 'text-red-400 font-extrabold' : 'text-yellow-400/60'
                                                }`}>
                                                    {formatShortDate(entry.dueDate)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Show more / less toggle */}
                            {hasMore && (
                                <button
                                    onClick={() => setShowAll(!showAll)}
                                    className="w-full py-2.5 mt-2 text-[12px] font-bold text-yellow-400/70 hover:text-yellow-300 rounded-xl hover:bg-yellow-400/10 transition-colors text-center"
                                >
                                    {showAll
                                        ? 'Show less'
                                        : `View all ${sortedEntries.length} entries`}
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Modals */}
            <FactoryLogForm
                isOpen={showForm}
                onClose={() => {
                    setShowForm(false);
                    setEditingEntry(null);
                }}
                onSave={handleSave}
                editingEntry={editingEntry}
            />

            <FactoryLogDetail
                isOpen={showDetail}
                onClose={() => {
                    setShowDetail(false);
                    setDetailEntry(null);
                }}
                entry={detailEntry}
                onEdit={openEdit}
                onDelete={confirmDelete}
                onStatusChange={handleStatusChange}
            />

            <ConfirmDialog
                isOpen={showDeleteConfirm}
                onCancel={() => {
                    setShowDeleteConfirm(false);
                    setDeletingId(null);
                }}
                onConfirm={handleDelete}
                title="Delete Entry"
                message="Are you sure you want to delete this entry? This action cannot be undone."
                confirmLabel="Delete"
                variant="danger"
            />
        </>
    );
};
