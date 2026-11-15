import React from 'react';
import { Icons } from '../../../components/Icons';

export interface ILoanLedger {
    _id: string;
    employeeId: string;
    periodStartDate: string;
    periodEndDate: string;
    openingBalance: number;
    newLoanTotal: number;
    deductionAmount: number;
    closingBalance: number;
    isFinalized: boolean;
    newLoansDetails?: { _id: string; date: string; amount: number; reason?: string }[];
}

interface TimesheetLoanSectionProps {
    loanLedger: ILoanLedger | null;
    isFinalized: boolean;
    onUpdateDeduction: (amount: number) => void;
}

export const TimesheetLoanSection: React.FC<TimesheetLoanSectionProps> = ({
    loanLedger,
    isFinalized,
    onUpdateDeduction
}) => {
    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900 dark:text-dark-text">Loan & Advance Ledger</h3>
                {loanLedger && loanLedger.deductionAmount > 0 && (
                    <span className="px-1.5 py-0.5 bg-violet-50 text-violet-600 text-[10px] font-bold uppercase rounded-md tracking-wider border border-violet-200 dark:bg-violet-950/20 dark:border-violet-900/30 dark:text-violet-400">
                        Active
                    </span>
                )}
            </div>

            {loanLedger ? (
                <div className="p-3 bg-violet-50 dark:bg-violet-950/20 rounded-xl border border-violet-200 dark:border-violet-900/30 mb-6 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-slate-500 dark:text-dark-muted font-medium">Opening Balance:</span>
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">₹{loanLedger.openingBalance.toLocaleString()}</span>
                    </div>

                    {loanLedger.newLoanTotal > 0 && (
                        <div className="flex items-center justify-between mb-2 text-amber-600 dark:text-amber-400">
                            <span className="text-xs font-medium">+ New Loan/Adv:</span>
                            <span className="text-sm font-bold">+₹{loanLedger.newLoanTotal.toLocaleString()}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-between py-1 border-t border-violet-200 dark:border-violet-900/30">
                        <span className="text-xs font-bold text-slate-900 dark:text-dark-text">Deduction (This Period):</span>
                        {isFinalized ? (
                            <span className="text-sm font-black text-violet-700 dark:text-violet-400">₹{loanLedger.deductionAmount.toLocaleString()}</span>
                        ) : (
                            <div className="flex items-center gap-1">
                                <span className="text-xs text-slate-400 font-bold">₹</span>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={loanLedger.deductionAmount || ''}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(/[^0-9]/g, '');
                                        onUpdateDeduction(val === '' ? 0 : parseInt(val));
                                    }}
                                    className="w-24 px-2 py-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded text-right text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-1 focus:ring-violet-500/50"
                                    placeholder="0"
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-violet-200 dark:border-violet-900/30 border-dashed">
                        <span className="text-xs font-bold text-slate-700 dark:text-violet-300">Closing Balance:</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-dark-text">₹{loanLedger.closingBalance.toLocaleString()}</span>
                    </div>
                </div>
            ) : (
                <div className="text-center py-6 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-xl bg-white dark:bg-dark-card mb-6">
                    <p className="text-xs text-slate-500 dark:text-dark-muted font-medium">No active loan ledger</p>
                </div>
            )}
        </div>
    );
};
