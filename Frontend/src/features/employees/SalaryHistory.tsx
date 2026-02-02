import React, { useState } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';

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
        if (!dateString) return '-';
        const d = new Date(dateString);
        return `${d.getDate()}.${d.toLocaleString('en-GB', { month: 'short' })}.${d.getFullYear()}`;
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
        <GlassCard className="p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Icons.History className="w-4 h-4" /> Salary History
                </h3>
                {!editing ? (
                    <button type="button" onClick={() => setEditing(true)} className="text-xs font-bold text-blue-400 hover:text-blue-300 bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-500/20 transition-colors">
                        Edit History
                    </button>
                ) : (
                    <div className="flex gap-2">
                        <button type="button" onClick={() => { setEditing(false); setTempHistory(history || []); }} className="text-xs font-bold text-slate-400 hover:text-white px-3 py-1.5 rounded-lg transition-colors">
                            Cancel
                        </button>
                        <button type="button" onClick={handleSave} className="text-xs font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20 transition-colors">
                            Save Changes
                        </button>
                    </div>
                )}
            </div>

            {editing && (
                <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        {/* Week Helper */}
                        <div className="col-span-2 bg-blue-500/5 border border-blue-500/10 p-3 rounded-lg flex items-end gap-3">
                            <div className="space-y-1">
                                <label className="text-[10px] text-blue-300 uppercase font-bold">Year</label>
                                <input type="number" value={formState.year} onChange={e => setFormState({ ...formState, year: parseInt(e.target.value) })} className="w-20 bg-black/20 border border-blue-500/20 rounded px-2 py-1 text-sm text-blue-100 font-mono focus:outline-none focus:border-blue-400" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] text-blue-300 uppercase font-bold">Week Start</label>
                                <input type="number" placeholder="44" value={formState.weekStart} onChange={e => setFormState({ ...formState, weekStart: e.target.value })} className="w-16 bg-black/20 border border-blue-500/20 rounded px-2 py-1 text-sm text-blue-100 font-mono focus:outline-none focus:border-blue-400" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] text-blue-300 uppercase font-bold">Week End</label>
                                <input type="number" placeholder="50" value={formState.weekEnd} onChange={e => setFormState({ ...formState, weekEnd: e.target.value })} className="w-16 bg-black/20 border border-blue-500/20 rounded px-2 py-1 text-sm text-blue-100 font-mono focus:outline-none focus:border-blue-400" />
                            </div>
                            <button type="button" onClick={applyWeekRange} className="px-3 py-1.5 bg-blue-500 text-white text-xs font-bold rounded shadow-lg shadow-blue-500/20 hover:bg-blue-400 transition-all">
                                Apply Range
                            </button>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs text-slate-400 ml-1">New Amount ({currency})</label>
                            <input
                                type="number"
                                value={formState.amount}
                                onChange={e => setFormState({ ...formState, amount: parseFloat(e.target.value) })}
                                className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white font-bold focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400 ml-1">Effective Date (Start)</label>
                            <input
                                type="date"
                                value={formState.effective_date}
                                onChange={e => setFormState({ ...formState, effective_date: e.target.value })}
                                className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div className="col-span-2 space-y-1">
                            <label className="text-xs text-slate-400 ml-1">End Date (Optional) - <span className="text-slate-500 italic">Leave empty for open-ended</span></label>
                            <input
                                type="date"
                                value={formState.end_date}
                                onChange={e => setFormState({ ...formState, end_date: e.target.value })}
                                className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <button type="button" onClick={handleAdd} className="w-full py-2 bg-white/10 hover:bg-white/20 text-white font-bold text-sm rounded-lg transition-colors border border-white/5">
                        Add Record
                    </button>
                </div>
            )}

            {sortedHistory.length === 0 ? (
                <div className="text-center p-4 text-slate-500 text-sm italic border border-white/5 rounded-lg bg-white/5">
                    No history recorded. Current salary is active.
                </div>
            ) : (
                <div className="overflow-hidden rounded-lg border border-white/10">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 text-slate-400 font-bold">
                            <tr>
                                <th className="p-3">Effective Range</th>
                                <th className="p-3 text-right">Amount</th>
                                {editing && <th className="p-3 text-center w-10"></th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {sortedHistory.map((rec, idx) => {
                                // Logic for styling
                                const isFuture = new Date(rec.effective_date) > new Date();
                                const isRange = !!rec.end_date;

                                return (
                                    <tr key={idx} className={`hover:bg-white/5 transition-colors ${idx === 0 && !isFuture && !isRange ? 'bg-emerald-500/5' : ''}`}>
                                        <td className="p-3">
                                            <div className="flex flex-col">
                                                <div className="flex items-center gap-2 font-mono text-slate-300">
                                                    {formatDate(rec.effective_date)}
                                                    {rec.end_date && (
                                                        <>
                                                            <span className="text-slate-600">→</span>
                                                            <span className="text-amber-200">{formatDate(rec.end_date)}</span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1">
                                                    {isRange ? (
                                                        <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-bold border border-blue-500/20">
                                                            TEMPORARY RANGE
                                                        </span>
                                                    ) : (
                                                        idx === 0 && !isFuture && (
                                                            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-bold border border-emerald-500/20">CURRENT</span>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-3 text-right font-bold text-white">
                                            {currency} {rec.amount.toLocaleString()}
                                        </td>
                                        {editing && (
                                            <td className="p-3 text-center">
                                                <button type="button" onClick={() => handleDelete(idx)} className="text-slate-500 hover:text-red-400 transition-colors p-1">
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
        </GlassCard>
    );
};
