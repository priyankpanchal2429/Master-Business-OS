import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    CheckSquare,
    Check,
    Plus,
    Trash2,
    RotateCcw,
    Sparkles,
    Calendar,
    ChevronLeft,
    ChevronRight,
    ListFilter,
    ClipboardCheck,
    Tag,
} from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import {
    CashTaskItem,
    CashTaskCategory,
    CASH_TASK_CATEGORIES,
    getTasksForDate,
    addTask,
    toggleTask,
    deleteTask,
    resetToDefaults,
} from './dailyCashTasks.service';

interface DailyCashChecklistProps {
    initialDate?: string;
    onDateChange?: (dateKey: string) => void;
}

const formatDateKey = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDisplayDate = (dateStr: string): string => {
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return dt.toLocaleDateString('en-IN', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
        });
    } catch {
        return dateStr;
    }
};

const formatCompletedTime = (isoString?: string): string => {
    if (!isoString) return '';
    try {
        const dt = new Date(isoString);
        return dt.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return '';
    }
};

type FilterTab = 'ALL' | 'PENDING' | 'DONE';

export const DailyCashChecklist: React.FC<DailyCashChecklistProps> = ({
    initialDate,
    onDateChange,
}) => {
    const { showToast } = useToast();
    const [selectedDate, setSelectedDate] = useState<string>(() => initialDate || formatDateKey());
    const [tasks, setTasks] = useState<CashTaskItem[]>([]);
    const [filter, setFilter] = useState<FilterTab>('ALL');
    const [newTitle, setNewTitle] = useState('');
    const [newCategory, setNewCategory] = useState<CashTaskCategory>('CUSTOM');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Sync when initialDate changes externally
    useEffect(() => {
        if (initialDate && initialDate !== selectedDate) {
            setSelectedDate(initialDate);
        }
    }, [initialDate]);

    // Load tasks whenever selected date changes
    const loadTasks = useCallback((dateKey: string) => {
        const items = getTasksForDate(dateKey);
        setTasks(items);
    }, []);

    useEffect(() => {
        loadTasks(selectedDate);
    }, [selectedDate, loadTasks]);

    // Date change navigation
    const handleDateStep = (daysOffset: number) => {
        const [y, m, d] = selectedDate.split('-').map(Number);
        const next = new Date(y, m - 1, d);
        next.setDate(next.getDate() + daysOffset);
        const nextKey = formatDateKey(next);
        setSelectedDate(nextKey);
        if (onDateChange) onDateChange(nextKey);
    };

    const handleJumpToToday = () => {
        const today = formatDateKey();
        setSelectedDate(today);
        if (onDateChange) onDateChange(today);
    };

    const isToday = selectedDate === formatDateKey();

    // Stats
    const totalCount = tasks.length;
    const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
    const pendingCount = totalCount - completedCount;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    // Filtered list
    const filteredTasks = useMemo(() => {
        if (filter === 'PENDING') return tasks.filter((t) => !t.completed);
        if (filter === 'DONE') return tasks.filter((t) => t.completed);
        return tasks;
    }, [tasks, filter]);

    // Actions
    const handleToggle = (taskId: string) => {
        const updated = toggleTask(selectedDate, taskId);
        setTasks(updated);
        const toggled = updated.find((t) => t.id === taskId);
        if (toggled?.completed) {
            showToast(`Completed: ${toggled.title}`, 'success');
        }
    };

    const handleDelete = (taskId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const updated = deleteTask(selectedDate, taskId);
        setTasks(updated);
        showToast('Task removed', 'info');
    };

    const handleAddTask = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newTitle.trim();
        if (!trimmed) {
            showToast('Please type a task description', 'error');
            return;
        }

        setIsSubmitting(true);
        try {
            const updated = addTask(selectedDate, trimmed, newCategory);
            setTasks(updated);
            setNewTitle('');
            showToast('Task added to cash desk', 'success');
        } catch {
            showToast('Failed to add task', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResetRoutine = () => {
        const updated = resetToDefaults(selectedDate);
        setTasks(updated);
        showToast('Loaded standard cash routine checklist', 'success');
    };

    return (
        <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-2xl p-5 shadow-xs transition-all flex flex-col">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3.5 border-b border-slate-100 dark:border-dark-border">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <ClipboardCheck className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                                Cash Desk To-Do
                            </h3>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-700/80">
                                {completedCount}/{totalCount} Done
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                            Daily Cash Routine & Closing Checklist
                        </p>
                    </div>
                </div>

                {/* Date Navigator & Routine Reset */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <div className="flex items-center bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-lg p-0.5 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => handleDateStep(-1)}
                            className="p-1 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-700 rounded transition-all"
                            title="Previous Day"
                            aria-label="Previous Day"
                        >
                            <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={handleJumpToToday}
                            className={`px-2 py-0.5 text-[11px] font-bold rounded transition-all flex items-center gap-1 ${
                                isToday
                                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                            title="Jump to Today"
                        >
                            <Calendar className="w-3 h-3" />
                            {isToday ? 'Today' : formatDisplayDate(selectedDate)}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleDateStep(1)}
                            className="p-1 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-700 rounded transition-all"
                            title="Next Day"
                            aria-label="Next Day"
                        >
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleResetRoutine}
                        title="Reload Standard Cash Routine Tasks"
                        className="p-1.5 text-slate-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-transparent hover:border-slate-200 dark:hover:border-zinc-700 rounded-lg transition-all"
                        aria-label="Reload Standard Cash Routine Tasks"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Progress Bar & Filter Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                {/* Progress bar */}
                <div className="flex-1 max-w-xs">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                        <span className="text-slate-500 dark:text-zinc-400">Completion</span>
                        <span
                            className={
                                progressPercent === 100
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-700 dark:text-zinc-300'
                            }
                        >
                            {progressPercent}%
                        </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                        <div
                            className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                            style={{ width: `${progressPercent}%` }}
                        />
                    </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800/80 p-0.5 rounded-lg self-start sm:self-auto">
                    {(['ALL', 'PENDING', 'DONE'] as FilterTab[]).map((tab) => {
                        const count =
                            tab === 'ALL'
                                ? totalCount
                                : tab === 'PENDING'
                                ? pendingCount
                                : completedCount;
                        const isActive = filter === tab;
                        return (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setFilter(tab)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                                    isActive
                                        ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
                                }`}
                            >
                                {tab === 'ALL' ? 'All' : tab === 'PENDING' ? 'Pending' : 'Done'} ({count})
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Task List */}
            <div className="space-y-1.5 mb-4 min-h-[140px] max-h-[300px] overflow-y-auto pr-0.5 custom-scrollbar">
                {filteredTasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center px-4 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/30">
                        {totalCount === 0 ? (
                            <>
                                <Sparkles className="w-6 h-6 text-emerald-500 mb-2 opacity-80" />
                                <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 mb-1">
                                    No checklist items for this day
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mb-3 max-w-xs">
                                    Start tracking your cash routine by loading the standard 5-step closing checklist.
                                </p>
                                <button
                                    type="button"
                                    onClick={handleResetRoutine}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Load Cash Routine Checklist
                                </button>
                            </>
                        ) : filter === 'PENDING' ? (
                            <>
                                <CheckSquare className="w-6 h-6 text-emerald-500 mb-1.5" />
                                <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                                    All cash desk tasks are complete!
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                                    Every routine check has been checked off for this day.
                                </p>
                            </>
                        ) : (
                            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                                No completed tasks yet.
                            </p>
                        )}
                    </div>
                ) : (
                    filteredTasks.map((task) => {
                        const catConfig = CASH_TASK_CATEGORIES[task.category] || CASH_TASK_CATEGORIES.CUSTOM;
                        return (
                            <div
                                key={task.id}
                                onClick={() => handleToggle(task.id)}
                                className={`group flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                                    task.completed
                                        ? 'bg-slate-50/80 dark:bg-zinc-900/40 border-slate-200/60 dark:border-zinc-800/60 opacity-80 hover:opacity-100'
                                        : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border hover:border-emerald-300 dark:hover:border-emerald-700/50 shadow-xs'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {/* Custom Checkbox */}
                                    <div
                                        className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                                            task.completed
                                                ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                                                : 'border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 group-hover:border-emerald-400'
                                        }`}
                                    >
                                        {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
                                    </div>

                                    {/* Task Text & Details */}
                                    <div className="min-w-0 flex-1">
                                        <p
                                            className={`text-xs font-semibold leading-tight truncate transition-all ${
                                                task.completed
                                                    ? 'line-through text-slate-400 dark:text-zinc-500'
                                                    : 'text-slate-800 dark:text-zinc-100'
                                            }`}
                                        >
                                            {task.title}
                                        </p>
                                        {task.completed && task.completedAt && (
                                            <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
                                                Done at {formatCompletedTime(task.completedAt)}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Right Side: Category Badge & Delete */}
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                        className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${catConfig.badgeClass}`}
                                    >
                                        {catConfig.label}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={(e) => handleDelete(task.id, e)}
                                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded transition-all"
                                        title="Delete Task"
                                        aria-label="Delete Task"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Quick Add Bar */}
            <form onSubmit={handleAddTask} className="pt-2 border-t border-slate-100 dark:border-dark-border flex items-center gap-2">
                {/* Category select */}
                <div className="relative shrink-0">
                    <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as CashTaskCategory)}
                        className="text-[11px] font-bold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1.5 pr-5 appearance-none focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        title="Select Category"
                    >
                        <option value="CUSTOM">Custom</option>
                        <option value="AUDIT">Audit</option>
                        <option value="COLLECTION">Vouchers</option>
                        <option value="PAYOUT">Payout</option>
                    </select>
                    <Tag className="w-2.5 h-2.5 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Input */}
                <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Add cash task or voucher reminder..."
                    className="flex-1 min-w-0 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />

                {/* Submit button */}
                <button
                    type="submit"
                    disabled={isSubmitting || !newTitle.trim()}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-bold rounded-lg shadow-xs transition-all active:scale-95 shrink-0"
                >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Add</span>
                </button>
            </form>
        </div>
    );
};
