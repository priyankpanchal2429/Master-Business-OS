import React, { useState } from 'react';
import { Icons } from '../../../components/Icons';

interface TimesheetManualAdjustmentsProps {
    manualAdditions: number;
    manualDeductions: number;
    manualReason: string;
    isFinalized: boolean;
    onUpdateManualAdjustment: (type: 'add' | 'subtract', amount: number, reason: string) => void;
}

export const TimesheetManualAdjustments: React.FC<TimesheetManualAdjustmentsProps> = ({
    manualAdditions,
    manualDeductions,
    manualReason,
    isFinalized,
    onUpdateManualAdjustment
}) => {
    const [showMiscForm, setShowMiscForm] = useState(false);
    const [miscAmount, setMiscAmount] = useState<number>(0);
    const [miscReason, setMiscReason] = useState('');
    const [miscType, setMiscType] = useState<'add' | 'subtract'>('add');

    const handleSaveAdjustment = () => {
        if (miscAmount > 0) {
            onUpdateManualAdjustment(miscType, miscAmount, miscReason || 'Adjustment');
            setShowMiscForm(false);
            setMiscAmount(0);
            setMiscReason('');
        }
    };

    const handleClearAdjustment = () => {
        onUpdateManualAdjustment('add', 0, '');
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900 dark:text-dark-text">Miscellaneous</h3>
                {(manualAdditions > 0 || manualDeductions > 0) && (
                    <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-md tracking-wider border ${
                            manualAdditions > 0
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30'
                                : 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30'
                        }`}
                    >
                        Active
                    </span>
                )}
                {!isFinalized && !showMiscForm && manualAdditions === 0 && manualDeductions === 0 && (
                    <button
                        onClick={() => setShowMiscForm(true)}
                        className="text-xs bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg font-bold transition-colors border border-slate-200 dark:border-dark-border flex items-center gap-1.5 shadow-sm"
                    >
                        <Icons.Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                    </button>
                )}
            </div>

            {showMiscForm ? (
                <div className="p-4 bg-white dark:bg-dark-card rounded-xl mb-6 animate-in slide-in-from-top-2 border border-slate-200 dark:border-dark-border shadow-sm">
                    <div className="flex gap-2 mb-3">
                        <button
                            onClick={() => setMiscType('add')}
                            className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                                miscType === 'add'
                                    ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30'
                                    : 'bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-dark-muted border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                            }`}
                        >
                            Add (Pay)
                        </button>
                        <button
                            onClick={() => setMiscType('subtract')}
                            className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                                miscType === 'subtract'
                                    ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30'
                                    : 'bg-slate-50 dark:bg-dark-bg text-slate-500 dark:text-dark-muted border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                            }`}
                        >
                            Subtract (Deduct)
                        </button>
                    </div>

                    <input
                        type="text"
                        value={miscReason}
                        onChange={e => setMiscReason(e.target.value)}
                        placeholder="Reason (e.g. Incentive, Fine)"
                        className="w-full mb-3 px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text placeholder:text-slate-400"
                    />

                    <input
                        type="number"
                        value={miscAmount || ''}
                        onChange={e => setMiscAmount(Number(e.target.value))}
                        placeholder="Amount (₹)"
                        className="w-full mb-3 px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-slate-900 dark:text-dark-text placeholder:text-slate-400"
                    />

                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowMiscForm(false)}
                            className="flex-1 py-2 text-xs font-bold text-slate-500 dark:text-dark-muted hover:bg-slate-100 dark:hover:bg-dark-hover rounded-lg"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSaveAdjustment}
                            className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-sm"
                        >
                            Save
                        </button>
                    </div>
                </div>
            ) : (manualAdditions > 0 || manualDeductions > 0) ? (
                <div className="p-3 bg-white dark:bg-dark-card rounded-xl border border-slate-200 dark:border-dark-border flex justify-between items-center mb-6 shadow-sm">
                    <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-dark-text">{manualReason || 'Miscellaneous'}</div>
                        <div className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">
                            {manualAdditions > 0 ? 'Addition to Salary' : 'Deduction from Salary'}
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span
                            className={`text-sm font-black ${
                                manualAdditions > 0
                                    ? 'text-emerald-600 bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30'
                                    : 'text-red-600 bg-red-50 border border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30'
                            } px-2 py-1 rounded-md`}
                        >
                            {manualAdditions > 0 ? '+' : '-'}₹{(manualAdditions || manualDeductions).toLocaleString()}
                        </span>
                        {!isFinalized && (
                            <button
                                onClick={handleClearAdjustment}
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-md text-slate-500 dark:text-dark-muted hover:text-red-600 transition-colors"
                                title="Remove adjustment"
                            >
                                <Icons.Trash className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="text-center py-6 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-xl bg-white dark:bg-dark-card mb-6">
                    <p className="text-xs text-slate-500 dark:text-dark-muted font-medium">No adjustments recorded</p>
                </div>
            )}
        </div>
    );
};
