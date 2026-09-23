import React, { useState, useCallback, useEffect } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';
import {
    CheckSquare,
    Bell,
    Users,
    HardHat,
    Calendar,
    AlertTriangle,
    CornerDownLeft,
} from 'lucide-react';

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
 * Supercharged, lightning-fast 2-second task & log entry directly on the Dashboard.
 * Paper & Pen Aesthetic: Dark charcoal textured paper with vivid yellow ink.
 */

const CATEGORY_ICONS: Record<FactoryLogCategory, React.ComponentType<{ className?: string }>> = {
    TASK: CheckSquare,
    REMINDER: Bell,
    VISITOR: Users,
    LABOUR: HardHat,
    EVENT: Calendar,
};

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

    // Fast Quick-add state
    const [quickAddValue, setQuickAddValue] = useState('');
    const [quickCategory, setQuickCategory] = useState<FactoryLogCategory>('TASK');
    const [quickDueDate, setQuickDueDate] = useState<string>(''); // '', 'today', 'tomorrow', or 'YYYY-MM-DD'
    const [quickAmount, setQuickAmount] = useState<string>('');
    const [quickContact, setQuickContact] = useState<string>('');
    const [quickAdding, setQuickAdding] = useState(false);

    // Modal state
    const [showForm, setShowForm] = useState(false);
    const [editingEntry, setEditingEntry] = useState<FactoryLogEntry | null>(null);
    const [detailEntry, setDetailEntry] = useState<FactoryLogEntry | null>(null);
    const [showDetail, setShowDetail] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [showSearch, setShowSearch] = useState(false);

    // Sync quickCategory when category tab changes (if user selected a specific category tab)
    useEffect(() => {
        if (activeCategory !== 'ALL') {
            setQuickCategory(activeCategory);
        }
    }, [activeCategory]);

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

    // Fast Quick-add handler (takes 2 seconds)
    const handleQuickAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const title = quickAddValue.trim();
        if (!title) return;

        setQuickAdding(true);
        try {
            let dueDateStr: string | undefined = undefined;
            if (quickDueDate === 'today') {
                dueDateStr = new Date().toISOString().split('T')[0];
            } else if (quickDueDate === 'tomorrow') {
                const tmrw = new Date();
                tmrw.setDate(tmrw.getDate() + 1);
                dueDateStr = tmrw.toISOString().split('T')[0];
            } else if (quickDueDate) {
                dueDateStr = quickDueDate;
            }

            const payload: Partial<FactoryLogEntry> = {
                category: quickCategory,
                title,
                date: new Date().toISOString(),
                dueDate: dueDateStr,
                priority: 'MEDIUM',
                status: 'PENDING',
            };

            if (quickCategory === 'LABOUR' && quickAmount.trim()) {
                payload.amount = Number(quickAmount.trim());
                payload.paymentStatus = 'UNPAID';
            }

            if (quickCategory === 'VISITOR' && quickContact.trim()) {
                payload.visitorName = quickContact.trim();
            }

            await createEntry(payload);
            setQuickAddValue('');
            setQuickAmount('');
            setQuickContact('');
            setQuickDueDate('');
            showToast('Entry recorded in yellow ink', 'success');
            refreshEntries();
        } catch (err: any) {
            showToast(err.message || 'Failed to add entry', 'error');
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
            showToast(status === 'COMPLETED' ? 'Marked completed' : `Status: ${status.replace('_', ' ')}`, 'success');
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
            <div className="relative bg-[#1a1d24] text-white rounded-3xl p-6 shadow-[0_8px_32px_rgba(0,0,0,0.2)] border border-zinc-700/60 flex flex-col justify-between h-full overflow-hidden">
                {/* Embedded SVG Paper Fiber Texture Overlay */}
                <div
                    className="absolute inset-0 pointer-events-none opacity-25 mix-blend-screen rounded-3xl"
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.15'/%3E%3C/svg%3E")`,
                    }}
                />

                {/* Header */}
                <div className="relative z-10 flex justify-between items-end mb-5 shrink-0 px-2">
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
                        {/* Full form popup (for detailed editing) */}
                        <button
                            onClick={() => {
                                setEditingEntry(null);
                                setShowForm(true);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold text-yellow-400/80 hover:text-yellow-200 border border-yellow-500/30 hover:bg-yellow-400/10 transition-colors"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" />
                            Form
                        </button>
                    </div>
                </div>

                {/* Supercharged 2-Second Fast Add Bar */}
                <div className="relative z-10 mb-4 px-2">
                    <form
                        onSubmit={handleQuickAdd}
                        className="bg-[#13161c] border border-yellow-500/30 rounded-2xl p-3 focus-within:border-yellow-400 focus-within:ring-2 focus-within:ring-yellow-400/20 transition-all shadow-inner"
                    >
                        {/* Main Input Line */}
                        <div className="flex items-center gap-2.5 mb-2">
                            {/* Inline Category Dropdown */}
                            <select
                                value={quickCategory}
                                onChange={e => setQuickCategory(e.target.value as FactoryLogCategory)}
                                className="bg-yellow-400/10 border border-yellow-500/40 text-yellow-300 font-extrabold text-xs rounded-xl px-2.5 py-1.5 outline-none focus:border-yellow-400 cursor-pointer shrink-0"
                            >
                                <option value="TASK" className="bg-zinc-900 text-yellow-300">Task</option>
                                <option value="REMINDER" className="bg-zinc-900 text-amber-300">Reminder</option>
                                <option value="LABOUR" className="bg-zinc-900 text-lime-300">Labour</option>
                                <option value="VISITOR" className="bg-zinc-900 text-orange-300">Visitor</option>
                                <option value="EVENT" className="bg-zinc-900 text-yellow-200">Event</option>
                            </select>

                            {/* Main Note Input */}
                            <input
                                type="text"
                                value={quickAddValue}
                                onChange={e => setQuickAddValue(e.target.value)}
                                placeholder={
                                    quickCategory === 'LABOUR'
                                        ? 'What work was done? (e.g. 4 workers unloaded truck)'
                                        : quickCategory === 'VISITOR'
                                        ? 'Visitor inquiry / discussion...'
                                        : quickCategory === 'REMINDER'
                                        ? 'Reminder note (e.g. Call Rajesh for quotation)'
                                        : 'Quick task or note... (Press Enter to save)'
                                }
                                className="flex-1 bg-transparent border-0 outline-none text-[13.5px] font-semibold text-[#facc15] placeholder:text-yellow-500/35"
                                disabled={quickAdding}
                                autoFocus
                            />

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={quickAdding || !quickAddValue.trim()}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-black bg-[#facc15] hover:bg-[#eab308] text-zinc-950 rounded-xl shadow-xs transition-colors shrink-0 disabled:opacity-30"
                            >
                                {quickAdding ? (
                                    'Saving...'
                                ) : (
                                    <>
                                        Add
                                        <CornerDownLeft className="w-3 h-3 stroke-[2.5]" />
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Quick 1-Click Chips: Due Date & Contextual Fields */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-yellow-500/15 text-xs">
                            <span className="text-[11px] font-bold text-yellow-500/60 uppercase tracking-wider mr-1">
                                Due:
                            </span>
                            <button
                                type="button"
                                onClick={() => setQuickDueDate('')}
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-colors ${
                                    !quickDueDate
                                        ? 'bg-yellow-400/20 text-[#fde047] border border-yellow-400/40'
                                        : 'text-yellow-500/60 hover:text-yellow-300 hover:bg-yellow-400/10'
                                }`}
                            >
                                None
                            </button>
                            <button
                                type="button"
                                onClick={() => setQuickDueDate('today')}
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-colors ${
                                    quickDueDate === 'today'
                                        ? 'bg-yellow-400/20 text-[#fde047] border border-yellow-400/40'
                                        : 'text-yellow-500/60 hover:text-yellow-300 hover:bg-yellow-400/10'
                                }`}
                            >
                                Today
                            </button>
                            <button
                                type="button"
                                onClick={() => setQuickDueDate('tomorrow')}
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-colors ${
                                    quickDueDate === 'tomorrow'
                                        ? 'bg-yellow-400/20 text-[#fde047] border border-yellow-400/40'
                                        : 'text-yellow-500/60 hover:text-yellow-300 hover:bg-yellow-400/10'
                                }`}
                            >
                                Tomorrow
                            </button>
                            <input
                                type="date"
                                value={quickDueDate !== 'today' && quickDueDate !== 'tomorrow' ? quickDueDate : ''}
                                onChange={e => setQuickDueDate(e.target.value)}
                                className="bg-transparent border border-yellow-500/20 rounded-lg px-2 py-0.5 text-[11px] text-yellow-300/80 outline-none focus:border-yellow-400 cursor-pointer"
                                title="Pick custom date"
                            />

                            {/* Contextual Labour Amount Field */}
                            {quickCategory === 'LABOUR' && (
                                <div className="flex items-center gap-1.5 ml-auto">
                                    <span className="text-[11px] font-bold text-lime-400">₹</span>
                                    <input
                                        type="number"
                                        value={quickAmount}
                                        onChange={e => setQuickAmount(e.target.value)}
                                        placeholder="Amount"
                                        className="w-24 bg-yellow-400/10 border border-lime-400/40 rounded-lg px-2 py-0.5 text-[11px] font-bold text-lime-300 placeholder:text-lime-500/40 outline-none focus:border-lime-400"
                                    />
                                </div>
                            )}

                            {/* Contextual Visitor Field */}
                            {quickCategory === 'VISITOR' && (
                                <div className="flex items-center gap-1.5 ml-auto">
                                    <input
                                        type="text"
                                        value={quickContact}
                                        onChange={e => setQuickContact(e.target.value)}
                                        placeholder="Visitor Name / Co."
                                        className="w-36 bg-yellow-400/10 border border-orange-400/40 rounded-lg px-2 py-0.5 text-[11px] font-bold text-orange-300 placeholder:text-orange-500/40 outline-none focus:border-orange-400"
                                    />
                                </div>
                            )}
                        </div>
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
                        const CatIcon = CATEGORY_ICONS[cat.value];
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
                                <CatIcon className="w-3.5 h-3.5" />
                                <span>{cat.label}</span>
                                {count > 0 && (
                                    <span className={`text-[10px] ${isActive ? 'opacity-90' : 'text-yellow-400/60'}`}>
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Entry Items List */}
                <div className="relative z-10 space-y-1.5 px-2 flex-1">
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
                                    : 'Write a task above to add it in 2 seconds'}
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
                                            {(() => {
                                                const ItemCatIcon = CATEGORY_ICONS[entry.category] || CheckSquare;
                                                return (
                                                    <span className={`inline-flex items-center gap-1 text-[10.5px] font-black px-2.5 py-0.5 rounded-full border ${catTag.bg} ${catTag.text} ${catTag.border}`}>
                                                        <ItemCatIcon className="w-2.5 h-2.5" />
                                                        {catTag.label}
                                                    </span>
                                                );
                                            })()}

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
                                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40">
                                                    <AlertTriangle className="w-2.5 h-2.5" />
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
