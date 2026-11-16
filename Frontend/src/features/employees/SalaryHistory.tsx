import React, { useState } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { formatIndianDate } from '../../utils/dateUtils';
import { IndianDateInput } from '../../components/ui/IndianDateInput';

interface SalaryRecord {
    amount: number;
    currency: string;
    effective_date: string;
    end_date?: string;
    created_at: string;
}

interface SalaryHistoryProps {
    history?: SalaryRecord[];
    currentSalary: number;
    currency?: string;
    onUpdateHistory: (newHistory: SalaryRecord[]) => void;
}

// Week Helper Functions
const getWeekDate = (year: number, week: number, isEnd = false) => {
    // Standard ISO Week Calculation
    const simple = new Date(year, 0, 1 + (week - 1) * 7);
    const dayOfWeek = simple.getDay();
    const isoWeekStart = simple;
    if (dayOfWeek <= 4)
        isoWeekStart.setDate(simple.getDate() - simple.getDay() + 1);
    else
        isoWeekStart.setDate(simple.getDate() + 8 - simple.getDay());

    // Start of week (Monday)
    if (!isEnd) return isoWeekStart;

    // End of week (Sunday)
    const end = new Date(isoWeekStart);
    end.setDate(end.getDate() + 6);
    return end;
};

// Main Component
export const SalaryHistory: React.FC<SalaryHistoryProps> = ({ history, currentSalary, currency = 'INR', onUpdateHistory }) => {
    const [editing, setEditing] = useState(false);
    const [tempHistory, setTempHistory] = useState<SalaryRecord[]>(history || []);
    const [formState, setFormState] = useState<{
        amount: number;
        effective_date: string;
        end_date: string;
        weekStart: string;
        weekEnd: string;
        year: number;
    }>({
        amount: currentSalary,
        effective_date: new Date().toISOString().split('T')[0],
        end_date: '',
        weekStart: '',
        weekEnd: '',
        year: new Date().getFullYear()
    });

    const sortedHistory = [...(tempHistory || [])].sort((a, b) =>
        new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime()
    );

    const formatDate = (dateString: string) => {
        return formatIndianDate(dateString);
    };

    const handleAdd = () => {
        const newRecord = {
            amount: formState.amount,
            currency: currency,
            effective_date: new Date(formState.effective_date).toISOString(),
            end_date: formState.end_date ? new Date(formState.end_date).toISOString() : undefined,
            created_at: new Date().toISOString()
        };
        const updated = [newRecord, ...tempHistory];
        setTempHistory(updated);
        // Reset Form - Keep Year/Amount for convenience
        setFormState({ ...formState, effective_date: new Date().toISOString().split('T')[0], end_date: '', weekStart: '', weekEnd: '' });
    };

    const handleDelete = (index: number) => {
        const updated = [...tempHistory];
        updated.splice(index, 1);
        setTempHistory(updated);
    };

    const handleSave = () => {
        onUpdateHistory(tempHistory);
        setEditing(false);
    };

    const applyWeekRange = () => {
        if (formState.weekStart && formState.weekEnd && formState.year) {
            const start = getWeekDate(formState.year, parseInt(formState.weekStart));
            const end = getWeekDate(formState.year, parseInt(formState.weekEnd), true);
            setFormState({
                ...formState,
                effective_date: start.toISOString().split('T')[0],
                end_date: end.toISOString().split('T')[0]
            });
        }
    };

    return (
        <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border/80 rounded-2xl p-5 shadow-[0_2px_8px_rgba(0,0,0,0.01)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider flex items-center gap-2">
                    <Icons.History className="w-4 h-4" /> Salary History
                </h3>
                {!editing ? (
                    <button type="button" onClick={() => setEditing(true)} className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-50 dark:bg-dark-bg px-3 py-1.5 rounded-xl border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors">
                        Edit History
                    </button>
                ) : (
                    <div className="flex gap-2">
                        <button type="button" onClick={() => { setEditing(false); setTempHistory(history || []); }} className="text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-slate-900 px-3 py-1.5 rounded-lg transition-colors">
                            Cancel
                        </button>
                        <button type="button" onClick={handleSave} className="text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-xl transition-colors">
                            Save Changes
                        </button>
                    </div>
                )}
            </div>

            {editing && (
                <div className="bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-slate-200 dark:border-dark-border/60 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        {/* Week Helper */}
                        <div className="col-span-2 bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border/80 p-3 rounded-lg flex items-end gap-3">
                            <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-bold">Year</label>
                                <input type="number" value={formState.year} onChange={e => setFormState({ ...formState, year: parseInt(e.target.value) })} className="w-20 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-sm text-slate-900 dark:text-dark-text font-mono focus:outline-none focus:border-slate-400" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-bold">Week Start</label>
                                <input type="number" placeholder="44" value={formState.weekStart} onChange={e => setFormState({ ...formState, weekStart: e.target.value })} className="w-16 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-sm text-slate-900 dark:text-dark-text font-mono focus:outline-none focus:border-slate-400" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-bold">Week End</label>
                                <input type="number" placeholder="50" value={formState.weekEnd} onChange={e => setFormState({ ...formState, weekEnd: e.target.value })} className="w-16 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-sm text-slate-900 dark:text-dark-text font-mono focus:outline-none focus:border-slate-400" />
                            </div>
                            <button type="button" onClick={applyWeekRange} className="px-3 py-1.5 bg-slate-950 text-white text-xs font-bold rounded shadow hover:bg-slate-850 transition-all">
                                Apply Range
                            </button>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs text-slate-500 dark:text-dark-muted ml-1">New Amount ({currency})</label>
                            <input
                                type="number"
                                value={formState.amount}
                                onChange={e => setFormState({ ...formState, amount: parseFloat(e.target.value) })}
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-slate-900 dark:text-dark-text font-bold focus:outline-none focus:border-slate-400"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-500 dark:text-dark-muted ml-1">Effective Date (Start)</label>
                            <IndianDateInput
                                value={formState.effective_date}
                                onChange={e => setFormState({ ...formState, effective_date: e.target.value })}
                                containerClassName="w-full"
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                            />
                        </div>
                        <div className="col-span-2 space-y-1">
                            <label className="text-xs text-slate-500 dark:text-dark-muted ml-1">End Date (Optional) - <span className="text-slate-400 italic">Leave empty for open-ended</span></label>
                            <IndianDateInput
                                value={formState.end_date}
                                onChange={e => setFormState({ ...formState, end_date: e.target.value })}
                                containerClassName="w-full"
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                            />
                        </div>
                    </div>
                    <button type="button" onClick={handleAdd} className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-lg transition-colors border border-slate-200 dark:border-dark-border shadow-sm">
                        Add Record
                    </button>
                </div>
            )}

            {sortedHistory.length === 0 ? (
                <div className="text-center p-4 text-slate-500 dark:text-dark-muted text-sm italic border border-slate-100 dark:border-dark-card rounded-xl bg-slate-50 dark:bg-dark-bg/50">
                    No history recorded. Current salary is active.
                </div>
            ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-dark-border/60">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-dark-bg/50 text-slate-500 dark:text-dark-muted font-bold">
                            <tr>
                                <th className="p-3">Effective Range</th>
                                <th className="p-3 text-right">Amount</th>
                                {editing && <th className="p-3 text-center w-10"></th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {sortedHistory.map((rec, idx) => {
                                // Logic for styling
                                const isFuture = new Date(rec.effective_date) > new Date();
                                const isRange = !!rec.end_date;

                                return (
                                    <tr key={idx} className={`hover:bg-slate-50 dark:hover:bg-dark-hover/50 transition-colors ${idx === 0 && !isFuture && !isRange ? 'bg-emerald-50/30' : ''}`}>
                                        <td className="p-3">
                                            <div className="flex flex-col">
                                                <div className="flex items-center gap-2 font-mono text-slate-700">
                                                    {formatDate(rec.effective_date)}
                                                    {rec.end_date && (
                                                        <>
                                                            <span className="text-slate-400">→</span>
                                                            <span className="text-amber-800">{formatDate(rec.end_date)}</span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1">
                                                    {isRange ? (
                                                        <span className="text-[10px] bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-bold border border-slate-200 dark:border-dark-border">
                                                            TEMPORARY RANGE
                                                        </span>
                                                    ) : (
                                                        idx === 0 && !isFuture && (
                                                            <span className="text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold border border-emerald-200">CURRENT</span>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-3 text-right font-bold text-slate-900 dark:text-dark-text">
                                            {currency} {rec.amount.toLocaleString()}
                                        </td>
                                        {editing && (
                                            <td className="p-3 text-center">
                                                <button type="button" onClick={() => handleDelete(idx)} className="text-slate-400 hover:text-red-500 transition-colors p-1">
                                                    <Icons.Trash className="w-4 h-4" />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};
