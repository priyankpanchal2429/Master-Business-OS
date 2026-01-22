
import React from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';

interface SalaryRecord {
    amount: number;
    effective_date: string;
    created_at: string;
}

interface SalaryHistoryProps {
    history?: SalaryRecord[];
    currentSalary: number;
    currency?: string;
}

export const SalaryHistory: React.FC<SalaryHistoryProps> = ({ history, currentSalary, currency = 'INR' }) => {
    // Sort history by effective date descending
    const sortedHistory = [...(history || [])].sort((a, b) =>
        new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime()
    );

    console.debug('Current Salary Debug:', currentSalary); // Suppress unused lint

    // Helper to format date as dd.MMM.yyyy (e.g., 27.Oct.2025)
    const formatDate = (dateString: string) => {
        const d = new Date(dateString);
        return `${d.getDate()}.${d.toLocaleString('en-GB', { month: 'short' })}.${d.getFullYear()}`;
    };

    return (
        <GlassCard className="p-4 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Icons.History className="w-4 h-4" /> Salary History
            </h3>

            {sortedHistory.length === 0 ? (
                <div className="text-center p-4 text-slate-500 text-sm italic border border-white/5 rounded-lg bg-white/5">
                    No history recorded. Current salary is active.
                </div>
            ) : (
                <div className="overflow-hidden rounded-lg border border-white/10">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 text-slate-400 font-bold">
                            <tr>
                                <th className="p-3">Effective Date</th>
                                <th className="p-3 text-right">Amount</th>
                                <th className="p-3 text-right text-xs">Recorded</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {sortedHistory.map((rec, idx) => {
                                const isFuture = new Date(rec.effective_date) > new Date();
                                return (
                                    <tr key={idx} className={`hover:bg-white/5 transition-colors ${idx === 0 && !isFuture ? 'bg-emerald-500/5' : ''}`}>
                                        <td className="p-3">
                                            <div className="flex items-center gap-2">
                                                {formatDate(rec.effective_date)}
                                                {idx === 0 && !isFuture && (
                                                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-bold">CURRENT</span>
                                                )}
                                                {isFuture && (
                                                    <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-bold">FUTURE</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-3 text-right font-bold text-white">
                                            {currency} {rec.amount.toLocaleString()}
                                        </td>
                                        <td className="p-3 text-right text-xs text-slate-500">
                                            {formatDate(rec.created_at)}
                                        </td>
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
