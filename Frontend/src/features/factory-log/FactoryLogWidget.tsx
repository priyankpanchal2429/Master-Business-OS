import React, { useState, useCallback, useEffect } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';
import {
    Plus,
    Clock,
    Home,
    Layers,
    Truck,
    Users,
    Bell,
    Calendar,
    Sparkles,
    Check,
    ChevronDown,
    ChevronUp,
    Search,
    X,
    FileText,
} from 'lucide-react';

import {
    FactoryLogEntry,
    FactoryLogCategory,
    FactoryLogStatus,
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
 * Streamlined "To Do List" widget matching the modern dark matte reference design.
 * Features:
 * - Clean "To Do List" title with golden ratio counter (e.g. 2/5) & (+) button
 * - Active tasks with category squircle icons, bold white titles, clock timestamps, and hollow round checkboxes
 * - Completed section with collapsible header, sparkle badges, strikethrough titles, done timestamps, and gold checkmark badges
 * - Instant inline quick-add
 */

// Helper to determine the best matching icon based on entry category and title keywords
const getTaskIcon = (entry: FactoryLogEntry) => {
    const titleLower = (entry.title || '').toLowerCase();
    if (
        titleLower.includes('truck') ||
        titleLower.includes('deliver') ||
        titleLower.includes('transport') ||
        titleLower.includes('freight') ||
        titleLower.includes('dispatch') ||
        titleLower.includes('unloaded') ||
        titleLower.includes('cargo')
    ) {
        return Truck;
    }
    if (
        entry.category === 'LABOUR' ||
        titleLower.includes('labour') ||
        titleLower.includes('worker') ||
        titleLower.includes('craft') ||
        titleLower.includes('upholstery') ||
        titleLower.includes('stitch') ||
        titleLower.includes('foam')
    ) {
        return Layers;
    }
    if (
        entry.category === 'VISITOR' ||
        titleLower.includes('visitor') ||
        titleLower.includes('client') ||
        titleLower.includes('guest')
    ) {
        return Users;
    }
    if (
        entry.category === 'REMINDER' ||
        titleLower.includes('call') ||
        titleLower.includes('remind')
    ) {
        return Bell;
    }
    if (
        entry.category === 'EVENT' ||
        titleLower.includes('meeting') ||
        titleLower.includes('event')
    ) {
        return Calendar;
    }
    return Home;
};

// Formats timestamp matching reference image: "Sep 13, 01:00 PM"
const formatTaskDateTime = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    const day = d.getDate();
    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${month} ${day}, ${time}`;
};

// Formats completion time: "Done at 09:15 AM"
const formatCompletionTime = (entry: FactoryLogEntry) => {
    const d = entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.date);
    if (isNaN(d.getTime())) return 'Done';
    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `Done at ${time}`;
};

export const FactoryLogWidget: React.FC = () => {
    const { showToast } = useToast();

    // Search and display state
    const [searchQuery, setSearchQuery] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [showCompleted, setShowCompleted] = useState(true);

    // Fast Quick-add state
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [quickAddValue, setQuickAddValue] = useState('');
    const [quickCategory, setQuickCategory] = useState<FactoryLogCategory>('TASK');
    const [quickDueDate, setQuickDueDate] = useState<string>('');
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

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => setSearchQuery(searchInput), 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // Data fetching
    const fetchEntries = useCallback(async () => {
        const filters: Record<string, any> = { limit: 150, sortBy: 'date', sortOrder: 'desc' };
        if (searchQuery.trim()) filters.search = searchQuery.trim();
        const result = await getEntries(filters);
        return result.data;
    }, [searchQuery]);

    const {
        data: entries,
        isLoading,
        refresh: refreshEntries,
        setData: setEntries,
    } = useCachedFetch<FactoryLogEntry[]>('factory-log-widget', fetchEntries, [searchQuery]);

    const entryList = entries || [];

    // Separate active tasks and completed tasks
    const activeEntries = entryList.filter(
        e => e.status !== 'COMPLETED' && e.status !== 'CANCELLED'
    );
    const completedEntries = entryList.filter(e => e.status === 'COMPLETED');

    // Quick-add handler
    const handleQuickAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const title = quickAddValue.trim();
        if (!title) return;

        setQuickAdding(true);
        try {
            const payload: Partial<FactoryLogEntry> = {
                category: quickCategory,
                title,
                date: new Date().toISOString(),
                dueDate: quickDueDate || undefined,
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
            setShowQuickAdd(false);
            showToast('Task added to To Do List', 'success');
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
                showToast('Task updated', 'success');
            } else {
                await createEntry(data);
                showToast('Task created', 'success');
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
            showToast(status === 'COMPLETED' ? 'Task completed' : 'Task marked active', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to update', 'error');
        }
    };

    const handleDelete = async () => {
        if (!deletingId) return;
        try {
            await deleteEntry(deletingId);
            setEntries(entryList.filter(e => e._id !== deletingId));
            showToast('Task deleted', 'success');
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

    return (
        <>
            {/* Main Widget Card: Modern Dark Matte Card matching Reference Image */}
            <div className="bg-zinc-950 text-white rounded-3xl p-6 border border-zinc-800/80 shadow-2xl flex flex-col justify-between h-full transition-all">
                {/* Top Section: Header, Add Bar & Active Tasks */}
                <div className="flex-1 flex flex-col min-h-0">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-5 shrink-0">
                        <h3 className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
                            To Do List
                        </h3>

                        <div className="flex items-center gap-3">
                            {/* Gold Ratio Counter */}
                            <span className="text-amber-400 font-black text-xl sm:text-2xl tracking-tight">
                                {completedEntries.length}/{entryList.length}
                            </span>

                            {/* Search Toggle Button */}
                            <button
                                type="button"
                                onClick={() => setShowSearch(!showSearch)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                                    showSearch
                                        ? 'bg-amber-400 text-zinc-950 font-bold'
                                        : 'bg-zinc-800/90 hover:bg-zinc-700 text-zinc-400 hover:text-white'
                                }`}
                                title="Search tasks"
                            >
                                <Search className="w-3.5 h-3.5" />
                            </button>

                            {/* Round (+) Button */}
                            <button
                                type="button"
                                onClick={() => setShowQuickAdd(!showQuickAdd)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-sm ${
                                    showQuickAdd
                                        ? 'bg-amber-400 text-zinc-950'
                                        : 'bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white'
                                }`}
                                title="Add task"
                            >
                                <Plus
                                    className={`w-4 h-4 transition-transform duration-200 ${
                                        showQuickAdd ? 'rotate-45' : ''
                                    }`}
                                />
                            </button>
                        </div>
                    </div>

                    {/* Search Input Bar */}
                    {showSearch && (
                        <div className="mb-4 relative shrink-0">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                placeholder="Search tasks by title, contact, or note..."
                                autoFocus
                                className="w-full pl-9 pr-8 py-2 bg-zinc-900/90 border border-zinc-700/60 rounded-xl text-sm text-white placeholder:text-zinc-500 outline-none focus:border-zinc-500 transition-colors"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => setSearchInput('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    )}

                    {/* Inline Quick Add Form */}
                    {showQuickAdd && (
                        <form
                            onSubmit={handleQuickAdd}
                            className="mb-4 p-3.5 bg-zinc-900/90 border border-zinc-800 rounded-2xl space-y-3 shrink-0 shadow-inner"
                        >
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={quickAddValue}
                                    onChange={e => setQuickAddValue(e.target.value)}
                                    placeholder="What needs to be done?"
                                    autoFocus
                                    className="flex-1 bg-transparent text-sm font-semibold text-white placeholder:text-zinc-500 outline-none"
                                    disabled={quickAdding}
                                />
                                <button
                                    type="submit"
                                    disabled={quickAdding || !quickAddValue.trim()}
                                    className="px-4 py-1.5 bg-amber-400 hover:bg-amber-500 text-zinc-950 text-xs font-black rounded-xl transition-colors disabled:opacity-40 shrink-0"
                                >
                                    {quickAdding ? 'Adding...' : 'Add'}
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/80 text-xs text-zinc-400">
                                <select
                                    value={quickCategory}
                                    onChange={e => setQuickCategory(e.target.value as FactoryLogCategory)}
                                    className="bg-zinc-800 text-zinc-200 text-xs rounded-lg px-2.5 py-1 outline-none border border-zinc-700 cursor-pointer"
                                >
                                    <option value="TASK">Task</option>
                                    <option value="REMINDER">Reminder</option>
                                    <option value="LABOUR">Labour</option>
                                    <option value="VISITOR">Visitor</option>
                                    <option value="EVENT">Event</option>
                                </select>
                                <IndianDateInput
                                    value={quickDueDate}
                                    onChange={e => setQuickDueDate(e.target.value)}
                                    className="bg-zinc-800 text-zinc-300 text-xs rounded-lg px-2 py-1 outline-none border border-zinc-700 cursor-pointer w-28"
                                    title="Due Date (DD/MM/YYYY)"
                                />
                                {quickCategory === 'LABOUR' && (
                                    <input
                                        type="number"
                                        value={quickAmount}
                                        onChange={e => setQuickAmount(e.target.value)}
                                        placeholder="Amount ₹"
                                        className="w-24 bg-zinc-800 text-zinc-300 text-xs rounded-lg px-2 py-1 outline-none border border-zinc-700"
                                    />
                                )}
                                {quickCategory === 'VISITOR' && (
                                    <input
                                        type="text"
                                        value={quickContact}
                                        onChange={e => setQuickContact(e.target.value)}
                                        placeholder="Visitor Name"
                                        className="w-28 bg-zinc-800 text-zinc-300 text-xs rounded-lg px-2 py-1 outline-none border border-zinc-700"
                                    />
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowQuickAdd(false);
                                        setEditingEntry(null);
                                        setShowForm(true);
                                    }}
                                    className="ml-auto text-xs text-zinc-400 hover:text-white underline underline-offset-2"
                                >
                                    More fields
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Active Tasks List */}
                    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-[140px] max-h-[380px]">
                        {isLoading && entryList.length === 0 ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="w-6 h-6 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                            </div>
                        ) : activeEntries.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                                <div className="w-10 h-10 rounded-2xl bg-zinc-800/80 border border-zinc-700/40 text-zinc-400 flex items-center justify-center mb-2.5">
                                    <FileText className="w-5 h-5" />
                                </div>
                                <p className="text-sm font-bold text-zinc-300">
                                    {entryList.length > 0 ? 'All active tasks completed!' : 'No tasks yet'}
                                </p>
                                <p className="text-xs text-zinc-500 mt-1">
                                    Click (+) above to add your first task
                                </p>
                            </div>
                        ) : (
                            activeEntries.map(entry => {
                                const IconComp = getTaskIcon(entry);
                                return (
                                    <div
                                        key={entry._id}
                                        onClick={() => openDetail(entry)}
                                        className="group flex items-center gap-3.5 p-3 rounded-2xl hover:bg-zinc-800/40 transition-colors cursor-pointer"
                                    >
                                        {/* Squircle category icon badge */}
                                        <div className="w-10 h-10 rounded-2xl bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-zinc-400 group-hover:text-zinc-200 group-hover:border-zinc-600 transition-colors shrink-0">
                                            <IconComp className="w-5 h-5 stroke-[1.8]" />
                                        </div>

                                        {/* Center: Title & Subtitle timestamp */}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[14px] font-bold text-white tracking-tight leading-snug truncate group-hover:text-zinc-100">
                                                {entry.title}
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-0.5 text-zinc-400 text-[12px] font-medium">
                                                <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                                <span>{formatTaskDateTime(entry.dueDate || entry.date)}</span>
                                                {entry.category === 'LABOUR' && entry.amount !== undefined && (
                                                    <span className="ml-2 font-bold text-emerald-400">
                                                        ₹{entry.amount.toLocaleString('en-IN')}
                                                    </span>
                                                )}
                                                {entry.category === 'VISITOR' && entry.visitorName && (
                                                    <span className="ml-2 text-zinc-400 truncate">
                                                        · {entry.visitorName}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right: Round hollow checkbox */}
                                        <button
                                            type="button"
                                            onClick={e => handleQuickComplete(e, entry)}
                                            className="w-5 h-5 rounded-full border-2 border-zinc-600 hover:border-amber-400 hover:scale-105 transition-all shrink-0 flex items-center justify-center focus:outline-none"
                                            title="Mark as completed"
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Bottom Section: Divider & Completed Items */}
                {completedEntries.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-zinc-800/80 shrink-0">
                        {/* Collapsible Completed Header */}
                        <button
                            type="button"
                            onClick={() => setShowCompleted(!showCompleted)}
                            className="flex items-center justify-between w-full py-1 text-xs font-bold text-zinc-500 uppercase tracking-wider hover:text-zinc-400 transition-colors"
                        >
                            <span>COMPLETED ({completedEntries.length})</span>
                            {showCompleted ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                            )}
                        </button>

                        {/* Completed Items List */}
                        {showCompleted && (
                            <div className="space-y-1 mt-2 max-h-[180px] overflow-y-auto pr-1">
                                {completedEntries.map(entry => (
                                    <div
                                        key={entry._id}
                                        onClick={() => openDetail(entry)}
                                        className="group flex items-center gap-3.5 p-3 rounded-2xl hover:bg-zinc-800/30 transition-colors cursor-pointer"
                                    >
                                        {/* Squircle Sparkle Icon Badge */}
                                        <div className="w-10 h-10 rounded-2xl bg-zinc-800/40 border border-zinc-800/60 flex items-center justify-center text-zinc-500 group-hover:text-zinc-400 transition-colors shrink-0">
                                            <Sparkles className="w-5 h-5 stroke-[1.8]" />
                                        </div>

                                        {/* Strikethrough Title & Done Timestamp */}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[14px] font-bold text-zinc-500 line-through tracking-tight leading-snug truncate">
                                                {entry.title}
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-0.5 text-zinc-500 text-[11.5px] font-medium">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                                <span className="text-emerald-500/90 font-semibold">
                                                    {formatCompletionTime(entry)}
                                                </span>
                                                <span className="text-zinc-600">•</span>
                                                <span>{formatTaskDateTime(entry.date)}</span>
                                            </div>
                                        </div>

                                        {/* Gold Checkmark Button */}
                                        <button
                                            type="button"
                                            onClick={e => handleQuickComplete(e, entry)}
                                            className="w-5 h-5 rounded-full border-2 border-amber-400 bg-amber-400/10 text-amber-400 hover:bg-amber-400 hover:text-zinc-950 transition-all shrink-0 flex items-center justify-center focus:outline-none"
                                            title="Mark as active"
                                        >
                                            <Check className="w-3 h-3 stroke-[3]" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Detailed Modals */}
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
