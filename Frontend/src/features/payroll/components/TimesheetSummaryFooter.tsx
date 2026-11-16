import React from 'react';
import { Icons } from '../../../components/Icons';
import { PayslipTotals } from '../salary-utils';

interface TimesheetSummaryFooterProps {
    totals: PayslipTotals;
    manualReason?: string;
    liveBonusAmount: number;
    liveBonusDays: number;
    bonusStrategyType: 'DAILY_RATE' | 'SALARY_PERCENTAGE' | 'SPLIT';
    splitDetails?: { oldDays: number; newDays: number };
    isFinalized: boolean;
    isSaving: boolean;
    onSave?: () => void;
    onClose: () => void;
}

export const TimesheetSummaryFooter: React.FC<TimesheetSummaryFooterProps> = ({
    totals,
    manualReason,
    liveBonusAmount,
    liveBonusDays,
    bonusStrategyType,
    splitDetails,
    isFinalized,
    isSaving,
    onSave,
    onClose
}) => {
    return (
        <div>
            {/* Salary Calculation Breakdown Card */}
            <div>
                <h3 className="font-bold text-slate-900 dark:text-dark-text mb-4">Calculation</h3>
                <div className="bg-slate-50 dark:bg-dark-bg/60 p-4 rounded-xl border border-slate-200 dark:border-dark-border shadow-sm">
                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 dark:text-dark-muted font-medium">Basic Pay</span>
                            <span className="font-bold text-slate-900 dark:text-dark-text">₹{totals.totalBasicPay.toLocaleString()}</span>
                        </div>

                        {totals.totalOTPay > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-slate-500 dark:text-dark-muted font-medium">Overtime</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">+₹{totals.totalOTPay.toLocaleString()}</span>
                            </div>
                        )}

                        <div className="h-px bg-slate-200 dark:bg-dark-border my-1.5"></div>

                        <div className="flex justify-between items-center text-sm">
                            <span className="font-bold text-slate-700 dark:text-dark-muted">Gross Salary</span>
                            <span className="font-bold text-slate-900 dark:text-dark-text">₹{totals.grossPay.toLocaleString()}</span>
                        </div>

                        {totals.advanceDeduction > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-red-500 font-medium">Advance Deductions</span>
                                <span className="font-bold text-red-600 dark:text-red-400">-₹{totals.advanceDeduction.toLocaleString()}</span>
                            </div>
                        )}

                        {totals.loanDeduction > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-red-600 dark:text-red-400">Deduction this Period</span>
                                <span className="font-bold text-red-600 dark:text-red-400">-₹{totals.loanDeduction.toLocaleString()}</span>
                            </div>
                        )}

                        {totals.manualAdditions > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">{manualReason || 'Misc Addition'}</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">+₹{totals.manualAdditions.toLocaleString()}</span>
                            </div>
                        )}
                        {totals.manualDeductions > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-red-600 dark:text-red-400">{manualReason || 'Misc Deduction'}</span>
                                <span className="font-bold text-red-600 dark:text-red-400">-₹{totals.manualDeductions.toLocaleString()}</span>
                            </div>
                        )}

                        <div className="h-px bg-slate-200 dark:bg-dark-border my-1.5"></div>

                        <div className="flex justify-between items-center text-sm">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">Net Payable</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400 text-base">
                                ₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bonus Program Banner */}
            {(liveBonusAmount > 0 || liveBonusDays > 0) && (
                <div className="mt-6">
                    <h3 className="font-bold text-slate-900 dark:text-dark-text mb-4">Bonus Program</h3>
                    <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 shadow-sm dark:bg-purple-950/20 dark:border-purple-900/30">
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-white dark:bg-purple-900/20 flex items-center justify-center border border-purple-100 dark:border-purple-900/30">
                                    <Icons.Zap className="w-4 h-4 text-purple-500" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-purple-600 font-bold uppercase tracking-wider mb-0.5">Bonus (Till Date)</div>
                                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                                        {liveBonusDays} Days
                                        {bonusStrategyType === 'DAILY_RATE' && (
                                            <span className="text-slate-400"> (₹35/day)</span>
                                        )}
                                        {bonusStrategyType === 'SPLIT' && splitDetails && splitDetails.oldDays > 0 && (
                                            <span className="text-slate-400"> ({splitDetails.oldDays}d @ ₹35)</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="text-xl font-black text-slate-900 dark:text-dark-text">
                                ₹{Number(liveBonusAmount || 0).toLocaleString('en-IN', {
                                    minimumFractionDigits: (liveBonusAmount || 0) % 1 !== 0 ? 2 : 0,
                                    maximumFractionDigits: 2
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-dark-border">
                <button
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-bold text-slate-500 dark:text-dark-muted hover:bg-slate-100 dark:hover:bg-dark-hover rounded-xl transition-colors"
                >
                    Close
                </button>
                {onSave && !isFinalized && (
                    <button
                        onClick={onSave}
                        disabled={isSaving}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
                    >
                        {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                )}
            </div>
        </div>
    );
};
