import React, { useState } from 'react';
import { Icons } from '../../../components/Icons';
import { format } from 'date-fns';
import { getTodayIstDateIso } from '../../../utils/dateUtils';
import { IndianDateInput } from '../../../components/ui/IndianDateInput';
import { AdvanceEntry } from '../types';

interface TimesheetAdvanceSectionProps {
    advanceEntries: AdvanceEntry[];
    setAdvanceEntries: React.Dispatch<React.SetStateAction<AdvanceEntry[]>>;
    advanceDeductionTotal: number;
    isFinalized: boolean;
}

export const TimesheetAdvanceSection: React.FC<TimesheetAdvanceSectionProps> = ({
    advanceEntries,
    setAdvanceEntries,
    advanceDeductionTotal,
    isFinalized
}) => {
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate, setNewAdvanceDate] = useState(getTodayIstDateIso);

    const [editingAdvanceId, setEditingAdvanceId] = useState<string | null>(null);
    const [editAdvanceAmount, setEditAdvanceAmount] = useState<number>(0);
    const [editAdvanceReason, setEditAdvanceReason] = useState('');
    const [editAdvanceDate, setEditAdvanceDate] = useState('');

    const handleAddAdvance = () => {
        if (newAdvanceAmount > 0) {
            setAdvanceEntries(prev => [
                ...prev,
                {
                    id: Math.random().toString(36).substring(2, 9),
                    amount: newAdvanceAmount,
                    reason: newAdvanceReason || 'Advance',
                    date: newAdvanceDate
                }
            ]);
            setNewAdvanceAmount(0);
            setNewAdvanceReason('');
            setShowAdvanceForm(false);
        }
    };

    const handleSaveEdit = (id: string) => {
        if (editAdvanceAmount > 0) {
            setAdvanceEntries(prev =>
                prev.map(e =>
                    e.id === id
                        ? { ...e, amount: editAdvanceAmount, reason: editAdvanceReason, date: editAdvanceDate }
                        : e
                )
            );
            setEditingAdvanceId(null);
        }
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900 dark:text-dark-text">Advance Salary</h3>
                <div className="flex items-center gap-3">
                    {advanceDeductionTotal > 0 && (
                        <span className="px-1.5 py-0.5 bg-red-50 text-red-600 text-[10px] font-bold uppercase rounded-md tracking-wider border border-red-200 dark:bg-red-950/20 dark:border-red-900/30 dark:text-red-400">
                            Active
                        </span>
                    )}
                    {!isFinalized && (
                        <button
                            onClick={() => setShowAdvanceForm(!showAdvanceForm)}
                            className="text-xs bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg font-bold transition-colors border border-slate-200 dark:border-dark-border flex items-center gap-1.5 shadow-sm"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                        </button>
                    )}
                </div>
            </div>

            {advanceEntries.length === 0 && (
                <div className="text-center py-6 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-xl bg-white dark:bg-dark-card mb-4">
                    <p className="text-xs text-slate-500 dark:text-dark-muted font-medium">No advances recorded</p>
                </div>
            )}

            {showAdvanceForm && !isFinalized && (
                <div className="p-4 bg-white dark:bg-dark-card rounded-xl mb-4 animate-in slide-in-from-top-2 border border-slate-200 dark:border-dark-border shadow-sm">
                    <input
                        type="number"
                        value={newAdvanceAmount || ''}
                        onChange={e => setNewAdvanceAmount(Number(e.target.value))}
                        placeholder="Amount (₹)"
                        className="w-full mb-3 px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text placeholder:text-slate-400"
                    />
                    <input
                        type="text"
                        value={newAdvanceReason}
                        onChange={e => setNewAdvanceReason(e.target.value)}
                        placeholder="Reason"
                        className="w-full mb-3 px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text placeholder:text-slate-400"
                    />
                    <IndianDateInput
                        value={newAdvanceDate}
                        onChange={e => setNewAdvanceDate(e.target.value)}
                        containerClassName="w-full mb-3"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text placeholder:text-slate-400"
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowAdvanceForm(false)}
                            className="flex-1 py-2 text-xs font-bold text-slate-500 dark:text-dark-muted hover:bg-slate-100 dark:hover:bg-dark-hover rounded-lg"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAddAdvance}
                            className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-sm"
                        >
                            Add Deduction
                        </button>
                    </div>
                </div>
            )}

            {advanceEntries.length > 0 && (
                <div className="space-y-2">
                    {advanceEntries.map(entry => (
                        <div key={entry.id} className="group p-3 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-xl">
                            {editingAdvanceId === entry.id ? (
                                <div className="space-y-3">
                                    <input
                                        type="number"
                                        value={editAdvanceAmount || ''}
                                        onChange={e => setEditAdvanceAmount(Number(e.target.value))}
                                        placeholder="Amount (₹)"
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text"
                                    />
                                    <input
                                        type="text"
                                        value={editAdvanceReason}
                                        onChange={e => setEditAdvanceReason(e.target.value)}
                                        placeholder="Reason"
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text"
                                    />
                                    <IndianDateInput
                                        value={editAdvanceDate}
                                        onChange={e => setEditAdvanceDate(e.target.value)}
                                        containerClassName="w-full"
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text"
                                    />
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setEditingAdvanceId(null)}
                                            className="flex-1 py-2 text-xs font-bold text-slate-500 dark:text-dark-muted hover:bg-slate-100 dark:hover:bg-dark-hover rounded-lg"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={() => handleSaveEdit(entry.id)}
                                            className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold"
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center border border-red-200 dark:bg-red-900/20 dark:border-red-900/30">
                                            <Icons.Wallet className="w-4 h-4 text-red-500 dark:text-red-400" />
                                        </div>
                                        <div>
                                            <div className="text-sm font-bold text-slate-900 dark:text-dark-text">{entry.reason || 'Advance'}</div>
                                            <div className="text-[10px] font-medium text-slate-500 dark:text-dark-muted">{format(new Date(entry.date), 'dd/MMM/yyyy')}</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-sm font-black text-red-600 bg-red-50 px-2 py-1 rounded-md border border-red-200 dark:bg-red-950/20 dark:border-red-900/30 dark:text-red-400">
                                            -₹{entry.amount.toLocaleString()}
                                        </span>
                                        {!isFinalized && (
                                            <div className="flex items-center gap-1">
                                                <button
                                                    onClick={() => {
                                                        setEditingAdvanceId(entry.id);
                                                        setEditAdvanceAmount(entry.amount);
                                                        setEditAdvanceReason(entry.reason);
                                                        setEditAdvanceDate(entry.date);
                                                    }}
                                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-md text-slate-500 dark:text-dark-muted hover:text-blue-600 transition-colors"
                                                    title="Edit advance"
                                                >
                                                    <Icons.Edit className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => setAdvanceEntries(prev => prev.filter(e => e.id !== entry.id))}
                                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-md text-slate-500 dark:text-dark-muted hover:text-red-600 transition-colors"
                                                    title="Delete advance"
                                                >
                                                    <Icons.Trash className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
