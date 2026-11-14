import React from 'react';
import { Icons } from '../../../components/Icons';
import { PageHeader } from '../../../components/ui/PageHeader';
import { PayrollPeriodInfo } from '../types';

interface PayrollHeaderProps {
    period: PayrollPeriodInfo;
    onPrevPeriod: () => void;
    onNextPeriod: () => void;
}

export const PayrollHeader: React.FC<PayrollHeaderProps> = ({
    period,
    onPrevPeriod,
    onNextPeriod
}) => {
    const formattedDateRange = React.useMemo(() => {
        try {
            const s = new Date(period.startStr);
            const e = new Date(period.endStr);
            if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${period.startStr} - ${period.endStr}`;
            const format = (d: Date) => `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()}`;
            return `${format(s)} — ${format(e)}`;
        } catch {
            return `${period.startStr} — ${period.endStr}`;
        }
    }, [period.startStr, period.endStr]);

    const weekLabel = period.label.split('• ')[1] || period.label;

    return (
        <PageHeader
            title="Payroll"
            subtitle="Bi-weekly salary calculation and payslip generation"
            actions={
                <div className="flex items-center gap-4 p-2 rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-sm">
                    {/* Calendar Icon */}
                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        {Icons && Icons.Calendar ? <Icons.Calendar className="w-6 h-6" /> : <span>📅</span>}
                    </div>

                    {/* Date Details */}
                    <div className="flex flex-col mr-6">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-0.5">
                            {formattedDateRange}
                        </span>
                        <span className="text-xl font-black text-slate-900 dark:text-dark-text tracking-tight tabular-nums">
                            {weekLabel}
                        </span>
                    </div>

                    {/* Period Navigation */}
                    <div className="flex items-center gap-3 pl-4 border-l border-slate-100 dark:border-dark-card">
                        <button
                            onClick={onPrevPeriod}
                            className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white transition-all active:scale-95 group"
                            title="Previous Period"
                        >
                            {Icons && Icons.ChevronRight ? (
                                <Icons.ChevronRight className="w-5 h-5 rotate-180 group-hover:-translate-x-0.5 transition-transform" />
                            ) : (
                                <span>&lt;</span>
                            )}
                        </button>
                        <button
                            onClick={onNextPeriod}
                            className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white transition-all active:scale-95 group"
                            title="Next Period"
                        >
                            {Icons && Icons.ChevronRight ? (
                                <Icons.ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                            ) : (
                                <span>&gt;</span>
                            )}
                        </button>
                    </div>
                </div>
            }
        />
    );
};
