import React from 'react';
import { Icons } from '../../../../components/Icons';

interface PayslipEarningsBreakdownProps {
    basicSalary: number;
    otAmount: number;
    manualAdditions: number;
    manualReason?: string;
    loanDeduction: number;
    advanceDeduction: number;
    hasAdvances: boolean;
    manualDeductions: number;
    totalEarnings: number;
    totalDeductions: number;
    formatCurrency: (amount: number) => string;
}

export const PayslipEarningsBreakdown: React.FC<PayslipEarningsBreakdownProps> = ({
    basicSalary,
    otAmount,
    manualAdditions,
    manualReason,
    loanDeduction,
    advanceDeduction,
    hasAdvances,
    manualDeductions,
    totalEarnings,
    totalDeductions,
    formatCurrency,
}) => {
    return (
        <div className="border border-emerald-200/80 rounded-lg overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-3 py-1 border-b border-emerald-100 flex justify-between items-center">
                <h3 className="font-bold text-emerald-800 uppercase text-[10px] tracking-wider">Earnings</h3>
                <Icons.TrendingUp className="w-3 h-3 text-emerald-500" />
            </div>
            <table className="w-full text-xs">
                <tbody>
                    {/* Positive items */}
                    <tr className="border-b border-slate-100 dark:border-dark-card/80">
                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Basic Pay</td>
                        <td className="px-3 py-1 text-right font-bold text-slate-800 dark:text-white">
                            {formatCurrency(basicSalary)}
                        </td>
                    </tr>
                    {otAmount > 0 && (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-amber-50/30">
                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Overtime Pay</td>
                            <td className="px-3 py-1 text-right font-bold text-amber-700">{formatCurrency(otAmount)}</td>
                        </tr>
                    )}
                    {manualAdditions > 0 && (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80">
                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">{manualReason || 'Adjustment'}</td>
                            <td className="px-3 py-1 text-right font-bold text-emerald-600">
                                {formatCurrency(manualAdditions)}
                            </td>
                        </tr>
                    )}

                    {/* Negative items */}
                    {loanDeduction > 0 && (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-blue-50/20">
                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Loan Deduction</td>
                            <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(loanDeduction)}</td>
                        </tr>
                    )}
                    {(advanceDeduction > 0 || hasAdvances) && (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-red-50/20">
                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Total Advance</td>
                            <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(advanceDeduction)}</td>
                        </tr>
                    )}
                    {manualDeductions > 0 && (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-red-50/20">
                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">{manualReason || 'Deduction'}</td>
                            <td className="px-3 py-1 text-right font-bold text-red-600">
                                -{formatCurrency(manualDeductions)}
                            </td>
                        </tr>
                    )}
                </tbody>
                <tfoot>
                    <tr className="bg-emerald-50/50">
                        <td className="px-3 py-1.5 font-bold text-emerald-700 uppercase text-[10px]">Total Earnings</td>
                        <td className="px-3 py-1.5 text-right font-black text-emerald-800 text-sm">
                            {formatCurrency(totalEarnings - totalDeductions)}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
};
