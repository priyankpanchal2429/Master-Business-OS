import React from 'react';
import { Icons } from '../../../../components/Icons';
import { AdvanceEntry } from '../../types';

interface PayslipDeductionsBreakdownProps {
    advanceEntries: AdvanceEntry[];
    advanceDeduction: number;
    formatCurrency: (amount: number) => string;
}

export const PayslipDeductionsBreakdown: React.FC<PayslipDeductionsBreakdownProps> = ({
    advanceEntries,
    advanceDeduction,
    formatCurrency,
}) => {
    return (
        <div className="border border-red-200/80 rounded-lg overflow-hidden">
            <div className="bg-gradient-to-r from-red-50 to-rose-50 px-3 py-1 border-b border-red-100 flex justify-between items-center">
                <h3 className="font-bold text-red-800 uppercase text-[10px] tracking-wider">Advance Salary</h3>
                <Icons.TrendingDown className="w-3 h-3 text-red-500" />
            </div>
            <table className="w-full text-xs">
                <tbody>
                    {advanceEntries.length > 0 ? (
                        advanceEntries.map((entry: AdvanceEntry, idx: number) => (
                            <tr key={idx} className="border-b border-slate-100 dark:border-dark-card/80">
                                <td className="px-3 py-1 text-slate-600 dark:text-slate-300">
                                    Adv: {entry.reason}
                                    {entry.date && (
                                        <span className="ml-1 text-[10px] text-slate-400">
                                            ({new Date(entry.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })})
                                        </span>
                                    )}
                                </td>
                                <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(entry.amount)}</td>
                            </tr>
                        ))
                    ) : (
                        <tr className="border-b border-slate-100 dark:border-dark-card/80">
                            <td className="px-3 py-1 text-slate-400 italic">No Advances</td>
                            <td className="px-3 py-1 text-right text-slate-400">—</td>
                        </tr>
                    )}
                </tbody>
                <tfoot>
                    <tr className="bg-red-50/50">
                        <td className="px-3 py-1.5 font-bold text-red-700 uppercase text-[10px]">Total Advance</td>
                        <td className="px-3 py-1.5 text-right font-black text-red-700 text-sm">
                            -{formatCurrency(advanceDeduction)}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
};
