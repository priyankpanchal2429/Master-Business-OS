import React, { useState } from 'react';
import {
    Zap,
    Factory,
    Building2,
    Home,
    Copy,
    Check,
    CheckCircle2,
    PlusCircle,
    History,
    Edit2,
    Trash2,
    ArrowUpRight,
    ArrowDownRight,
    Minus
} from 'lucide-react';
import {
    IElectricityMeter,
    getElectricityCountdownMeta,
    getMoMComparison,
    resolveDiscomBadge
} from './electricity.service';

interface ElectricityMeterRowsProps {
    meters: IElectricityMeter[];
    copiedId: string | null;
    onCopyConsumerNo: (consumerNo: string) => void;
    onMarkPaid: (meter: IElectricityMeter) => void;
    onLogNewBill: (meter: IElectricityMeter) => void;
    onViewHistory: (meter: IElectricityMeter) => void;
    onEdit: (meter: IElectricityMeter) => void;
    onDelete: (meterId: string) => void;
}

const formatReadableDate = (isoDate?: string): string => {
    if (!isoDate) return '—';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

const getConnectionIcon = (type: IElectricityMeter['connection_type']) => {
    switch (type) {
        case 'COMMERCIAL':
            return Building2;
        case 'RESIDENTIAL':
            return Home;
        default:
            return Factory;
    }
};

export const ElectricityMeterRows: React.FC<ElectricityMeterRowsProps> = ({
    meters,
    copiedId,
    onCopyConsumerNo,
    onMarkPaid,
    onLogNewBill,
    onViewHistory,
    onEdit,
    onDelete
}) => {
    const [busyId, setBusyId] = useState<string | null>(null);

    const handlePayClick = async (meter: IElectricityMeter) => {
        setBusyId(meter._id);
        try {
            await onMarkPaid(meter);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-2">
            {meters.map(m => {
                const bill = m.current_bill;
                const countdown = getElectricityCountdownMeta(bill);
                const mom = getMoMComparison(m);
                const discom = resolveDiscomBadge(m.provider);
                const ConnIcon = getConnectionIcon(m.connection_type);
                const hasProviderLabel =
                    Boolean(m.provider) &&
                    m.provider.trim().toLowerCase() !== discom.shortCode.trim().toLowerCase();

                return (
                    <div
                        key={m._id}
                        className="rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card px-3 py-2.5 space-y-2 hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-2xs"
                    >
                        {/* Row 1: Identity + Copyable Consumer # vs Amount + kWh + MoM */}
                        <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-[30px] h-[30px] rounded-lg bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                                    <Zap className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <h4 className="text-[13.5px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                                            {m.meter_name}
                                        </h4>
                                        <span
                                            className={`px-1.5 py-0.5 rounded border text-[9.5px] font-black tracking-tight shrink-0 leading-none ${discom.bgClass}`}
                                        >
                                            {discom.shortCode}
                                        </span>
                                        {hasProviderLabel && (
                                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                                {m.provider}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-dark-muted">
                                        <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide">
                                            <ConnIcon className="w-3 h-3 shrink-0" />
                                            {m.connection_type}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <button
                                            type="button"
                                            onClick={() => onCopyConsumerNo(m.consumer_number)}
                                            className="font-mono font-bold text-[11px] text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 group/btn"
                                            title="Copy consumer number"
                                        >
                                            <span>#{m.consumer_number}</span>
                                            {copiedId === m.consumer_number ? (
                                                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                            ) : (
                                                <Copy className="w-3 h-3 text-slate-400 opacity-70 group-hover/btn:opacity-100 shrink-0" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="text-right shrink-0">
                                <div className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
                                    ₹{mom.thisBillAmount.toLocaleString('en-IN')}
                                </div>
                                <div className="flex items-center justify-end gap-1 mt-1 text-[10.5px] font-semibold tabular-nums">
                                    {bill?.units_kwh ? (
                                        <span className="text-slate-500 dark:text-dark-muted">
                                            {bill.units_kwh.toLocaleString('en-IN')} kWh
                                        </span>
                                    ) : null}
                                    {bill?.units_kwh ? (
                                        <span className="text-slate-400 dark:text-dark-muted" aria-hidden="true">
                                            ·
                                        </span>
                                    ) : null}
                                    {mom.hasPriorHistory && mom.lastBillAmount !== null ? (
                                        mom.diffAmount !== null && mom.diffAmount > 0 ? (
                                            <span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center">
                                                <ArrowUpRight className="w-3 h-3" />
                                                +₹{mom.diffAmount.toLocaleString('en-IN')}
                                            </span>
                                        ) : mom.diffAmount !== null && mom.diffAmount < 0 ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center">
                                                <ArrowDownRight className="w-3 h-3" />
                                                −₹{Math.abs(mom.diffAmount).toLocaleString('en-IN')}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400 inline-flex items-center">
                                                <Minus className="w-3 h-3" />
                                                ₹0
                                            </span>
                                        )
                                    ) : bill?.status === 'PAID' ? (
                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                            Paid
                                        </span>
                                    ) : (
                                        <span className="text-slate-400 dark:text-dark-muted">
                                            No prior
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Row 2: Slim Fleet-Insurance-style Remaining Days Line Bar + Inline Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div
                                className={`flex-1 min-w-[190px] rounded-lg border px-2.5 py-1.5 space-y-1 transition-colors ${countdown.bannerClass}`}
                            >
                                <div className="flex items-baseline justify-between gap-2 text-[11px] tabular-nums">
                                    <div className="inline-flex items-baseline gap-1 font-extrabold min-w-0">
                                        <span className="font-['Outfit',sans-serif] text-sm font-black leading-none tracking-tight">
                                            {countdown.numberText}
                                        </span>
                                        <span className="text-[10.5px] font-extrabold uppercase tracking-wide truncate">
                                            {countdown.unitText}
                                        </span>
                                    </div>
                                    <span className="text-[10.5px] font-semibold opacity-90 truncate">
                                        {countdown.dueDateIso
                                            ? `${countdown.duePrefix} ${formatReadableDate(
                                                  countdown.dueDateIso
                                              )}`
                                            : countdown.sublabel}
                                    </span>
                                </div>
                                <div className="h-[5px] w-full rounded-full bg-slate-900/10 dark:bg-white/15 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${countdown.fillClass}`}
                                        style={{ width: `${countdown.progressPct}%` }}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {bill?.status !== 'PAID' ? (
                                    <button
                                        type="button"
                                        disabled={busyId === m._id}
                                        onClick={() => handlePayClick(m)}
                                        className={`h-7 px-2.5 text-white rounded-lg text-[11px] font-bold shadow-xs inline-flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 ${
                                            countdown.isRed
                                                ? 'bg-red-600 hover:bg-red-500'
                                                : 'bg-emerald-600 hover:bg-emerald-500'
                                        }`}
                                        title="Mark current bill as paid"
                                    >
                                        <CheckCircle2 className="w-3 h-3" />
                                        {busyId === m._id ? '...' : 'Mark Paid'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onLogNewBill(m)}
                                        className="h-7 px-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-[11px] font-black shadow-xs inline-flex items-center gap-1 transition-all active:scale-95"
                                        title="Log next month's bill"
                                    >
                                        <PlusCircle className="w-3 h-3" />
                                        New Bill
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onViewHistory(m)}
                                    className="w-[26px] h-7 text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors"
                                    title="View past electricity bills"
                                >
                                    <History className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onEdit(m)}
                                    className="w-[26px] h-7 text-slate-400 hover:text-amber-500 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors"
                                    title="Edit meter"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(m._id)}
                                    className="w-[26px] h-7 text-slate-400 hover:text-red-500 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors"
                                    title="Delete meter"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
