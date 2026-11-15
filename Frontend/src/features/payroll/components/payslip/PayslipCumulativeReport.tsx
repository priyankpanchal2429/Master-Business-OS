import React from 'react';
import { LazyAvatar } from '../../../../components/ui/LazyAvatar';
import { PayslipRecord } from '../../types';

interface PayslipCumulativeReportProps {
    record: PayslipRecord;
    paidDate: string;
    ledgerStats: {
        totalDaysWorked: number;
        totalEarnings: number;
        totalBonus: number;
        totalAdvance: number;
        netEarnings: number;
        sundayOverrideCount: number;
    };
    totalPossibleDays: number;
    formatCurrency: (amount: number) => string;
}

const page2Style: React.CSSProperties = { padding: '8mm 9mm', boxSizing: 'border-box' };

export const PayslipCumulativeReport: React.FC<PayslipCumulativeReportProps> = ({
    record,
    paidDate,
    ledgerStats,
    totalPossibleDays,
    formatCurrency,
}) => {
    return (
        <div
            id="earnings-report-card"
            className="bg-white dark:bg-dark-card w-[210mm] h-[148mm] shadow-2xl text-slate-800 dark:text-white overflow-hidden print:shadow-none print:border-none"
            style={page2Style}
        >
            {/* ── Header ─────────────────────────────────────────── */}
            <div className="flex items-center gap-4 pb-3 mb-4 border-b-2 border-slate-800">
                {/* Photo */}
                <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-dark-hover p-0.5 shadow-sm border border-slate-200 dark:border-dark-border shrink-0">
                    <div className="w-full h-full rounded-lg overflow-hidden bg-white dark:bg-dark-card flex items-center justify-center">
                        <LazyAvatar
                            employeeId={record.employee_id}
                            name={record.first_name}
                            size={56}
                            variant="simple"
                            className="w-full h-full"
                        />
                    </div>
                </div>

                {/* Identity */}
                <div className="flex-grow min-w-0">
                    <div className="text-[7.5px] font-black tracking-[0.18em] text-slate-400 uppercase leading-none mb-0.5">
                        Employment Statistics Ledger
                    </div>
                    <h2 className="text-[20px] font-black text-slate-900 dark:text-dark-text leading-tight tracking-tight truncate">
                        {record.first_name} {record.last_name}
                    </h2>
                    <div className="flex gap-3 mt-0.5">
                        {record.job_title && (
                            <span className="text-[8.5px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                {record.job_title}
                            </span>
                        )}
                        {record.department && (
                            <span className="text-[8.5px] text-slate-400">· {record.department}</span>
                        )}
                    </div>
                </div>

                {/* Period badge */}
                <div className="shrink-0 text-right">
                    <div className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Period</div>
                    <div className="text-[11px] font-black text-slate-700 dark:text-slate-200 font-mono mt-0.5">
                        27 Oct 2025 – {paidDate}
                    </div>
                </div>
            </div>

            {/* ── Row 1: Starting Date + Worked Days ──────────────── */}
            <div className="grid grid-cols-2 gap-2.5 mb-2.5">
                {/* Starting Date */}
                <div className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-4 py-2.5 flex items-center gap-4">
                    <div>
                        <div className="text-[7.5px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">
                            Starting Date
                        </div>
                        <div className="text-[15px] font-black text-slate-800 dark:text-white leading-tight font-mono">
                            27 October 2025
                        </div>
                    </div>
                </div>

                {/* Total Worked Days */}
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/40 rounded-lg px-4 py-2.5 flex items-center gap-4">
                    <div>
                        <div className="text-[7.5px] font-bold text-blue-500 uppercase tracking-widest leading-none mb-1">
                            Total Worked Days
                        </div>
                        <div className="flex items-baseline gap-1">
                            <span className="text-[22px] font-black text-blue-800 dark:text-blue-300 leading-none font-mono">
                                {ledgerStats.totalDaysWorked}
                            </span>
                            <span className="text-[12px] font-bold text-blue-400 font-mono">
                                / {totalPossibleDays} Days
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Row 2: Earnings | Bonus | Advance ───────────────── */}
            <div className="grid grid-cols-3 gap-2.5">
                {/* Total Earnings */}
                <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 rounded-lg px-4 py-2.5">
                    <div className="text-[7.5px] font-bold text-emerald-500 uppercase tracking-widest leading-none mb-1.5">
                        Total Earnings
                    </div>
                    <div className="text-[15px] font-black text-emerald-800 dark:text-emerald-300 leading-tight font-mono">
                        {formatCurrency(ledgerStats.totalEarnings)}
                    </div>
                    <div className="text-[7.5px] text-emerald-400 font-semibold mt-1">Gross to date</div>
                </div>

                {/* Total Bonus */}
                <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/40 rounded-lg px-4 py-2.5">
                    <div className="text-[7.5px] font-bold text-purple-500 uppercase tracking-widest leading-none mb-1.5">
                        Bonus Credited
                    </div>
                    <div className="text-[15px] font-black text-purple-800 dark:text-purple-300 leading-tight font-mono">
                        +{formatCurrency(ledgerStats.totalBonus)}
                    </div>
                    <div className="text-[7.5px] text-purple-400 font-semibold mt-1">All bonuses</div>
                </div>

                {/* Total Advance */}
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 rounded-lg px-4 py-2.5">
                    <div className="text-[7.5px] font-bold text-red-500 uppercase tracking-widest leading-none mb-1.5">
                        Advance Taken
                    </div>
                    <div className="text-[15px] font-black text-red-700 dark:text-red-300 leading-tight font-mono">
                        -{formatCurrency(ledgerStats.totalAdvance)}
                    </div>
                    <div className="text-[7.5px] text-red-400 font-semibold mt-1">Total deducted</div>
                </div>
            </div>

            {/* ── Net Earnings Banner ─────────────────────────────── */}
            <div className="mt-3 bg-gradient-to-r from-slate-800 to-slate-900 rounded-lg px-5 py-2.5 flex items-center justify-between print:bg-slate-900">
                <div>
                    <div className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest leading-none">
                        Net Cumulative Earnings
                    </div>
                    <div className="text-[9px] text-slate-500 dark:text-dark-muted mt-1">
                        Earnings + Bonus &minus; Advance Salary
                    </div>
                </div>
                <div className="text-[28px] font-black text-white tracking-tight font-mono">
                    {formatCurrency(ledgerStats.netEarnings)}
                </div>
            </div>

            {/* ── Footer ─────────────────────────────────────────── */}
            <div className="mt-2 text-center text-[6.5px] text-slate-400 uppercase tracking-widest leading-none border-t border-slate-100 dark:border-dark-card pt-2">
                Official cumulative ledger &nbsp;·&nbsp; All values from approved &amp; paid records only
            </div>
        </div>
    );
};
