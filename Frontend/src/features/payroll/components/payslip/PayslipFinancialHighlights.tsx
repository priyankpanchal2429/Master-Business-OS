import React from 'react';
import { Icons } from '../../../../components/Icons';
import { formatDecimalAsTime } from '../../salary-utils';

interface PayslipFinancialHighlightsProps {
    otHours: number;
    otAmount: number;
    hourlyRate: number;
    loanDeduction: number;
    loanTotalAmount: number;
    loanOpeningBalance: number;
    bonusDays: number;
    bonusAmount: number;
    formatCurrency: (amount: number) => string;
}

export const PayslipFinancialHighlights: React.FC<PayslipFinancialHighlightsProps> = ({
    otHours,
    otAmount,
    hourlyRate,
    loanDeduction,
    loanTotalAmount,
    loanOpeningBalance,
    bonusDays,
    bonusAmount,
    formatCurrency,
}) => {
    if (otHours <= 0 && loanDeduction <= 0 && bonusAmount <= 0) {
        return null;
    }

    return (
        <div className="flex gap-2 mb-2 mt-auto">
            {otHours > 0 && (
                <div className="flex-1 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200/80 dark:border-amber-800/30 rounded-lg px-3 py-1.5">
                    <div className="flex items-center gap-1 mb-0.5">
                        <Icons.Clock className="w-3 h-3 text-amber-500" />
                        <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider">Overtime</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                        <span className="text-[10px] text-slate-500 dark:text-dark-muted">
                            {formatDecimalAsTime(otHours)}h × ₹{Math.round(hourlyRate).toLocaleString()}
                        </span>
                        <span className="text-xs font-black text-amber-800">{formatCurrency(otAmount)}</span>
                    </div>
                </div>
            )}

            {loanDeduction > 0 && (
                <div className="flex-1 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200/80 dark:border-blue-800/30 rounded-lg px-3 py-1.5">
                    <div className="flex items-center gap-1 mb-0.5">
                        <Icons.CreditCard className="w-3 h-3 text-blue-500" />
                        <span className="text-[9px] font-bold text-blue-700 uppercase tracking-wider">Loan EMI</span>
                    </div>
                    <div className="space-y-0.5 text-[10px]">
                        {loanTotalAmount > 0 && (
                            <div className="flex justify-between text-slate-400">
                                <span>Original</span>
                                <span className="font-semibold">{formatCurrency(loanTotalAmount)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>Open</span>
                            <span className="font-bold">{formatCurrency(loanOpeningBalance)}</span>
                        </div>
                        <div className="flex justify-between text-red-600">
                            <span>Deduction</span>
                            <span className="font-bold">-{formatCurrency(loanDeduction)}</span>
                        </div>
                        <div className="flex justify-between text-blue-800 border-t border-blue-200/60 pt-0.5">
                            <span className="font-bold">Close</span>
                            <span className="font-black">
                                {formatCurrency(Math.max(0, loanOpeningBalance - loanDeduction))}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {bonusAmount > 0 && (
                <div className="flex-1 bg-gradient-to-r from-purple-50 to-fuchsia-50 dark:from-purple-900/20 dark:to-fuchsia-900/20 border border-purple-200/80 dark:border-purple-800/30 rounded-lg px-3 py-1.5">
                    <div className="flex items-center gap-1 mb-0.5">
                        <Icons.Star className="w-3 h-3 text-purple-500" />
                        <span className="text-[9px] font-bold text-purple-700 uppercase tracking-wider">Bonus</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                        <span className="text-[10px] text-slate-500 dark:text-dark-muted">{bonusDays} Days Present</span>
                        <span className="text-xs font-black text-purple-800">{formatCurrency(bonusAmount)}</span>
                    </div>
                </div>
            )}
        </div>
    );
};
