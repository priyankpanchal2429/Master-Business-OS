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
    calculateBillStatus,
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
    const [payingId, setPayingId] = useState<string | null>(null);

    const handlePayClick = async (meter: IElectricityMeter) => {
        setPayingId(meter._id);
        try {
            await onMarkPaid(meter);
        } finally {
            setPayingId(null);
        }
    };

    return (
        <div className="space-y-2">
            {meters.map(m => {
                const bill = m.current_bill;
                const billStatus = calculateBillStatus(bill);
                const mom = getMoMComparison(m);
                const discom = resolveDiscomBadge(m.provider);
                const ConnIcon = getConnectionIcon(m.connection_type);

                const badgeStyles =
                    billStatus.status === 'PAID'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : billStatus.status === 'OVERDUE'
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35 animate-pulse'
                        : billStatus.status === 'DUE_SOON'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35 animate-pulse'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';

                const dotColor =
                    billStatus.status === 'PAID'
                        ? 'bg-emerald-500'
                        : billStatus.status === 'OVERDUE'
                        ? 'bg-red-500'
                        : billStatus.status === 'DUE_SOON'
                        ? 'bg-amber-500'
                        : 'bg-rose-500';

                return (
                    <div
                        key={m._id}
                        className="rounded-xl border border-slate-200/80 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/35 px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                    >
                        {/* Left: Compact Icon + Meter Name + Type + DISCOM & Consumer # */}
                        <div className="flex items-center gap-2.5 min-w-0 lg:flex-[1.4]">
                            <div className="w-8 h-8 rounded-lg bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                                <Zap className="w-4 h-4" />
                            </div>

                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                                        {m.meter_name}
                                    </h4>
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-dark-hover text-slate-600 dark:text-slate-300 text-[9px] font-bold uppercase tracking-wider">
                                        <ConnIcon className="w-2.5 h-2.5" />
                                        {m.connection_type}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                                    <span
                                        className={`px-1.5 py-0.5 rounded border text-[9px] font-black tracking-tight shrink-0 ${discom.bgClass}`}
                                    >
                                        {discom.shortCode}
                                    </span>
                                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                        {m.provider}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-600">·</span>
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

                        {/* Middle: Inline Status + Due Date */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${badgeStyles}`}
                            >
                                <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                                <span>{billStatus.headline}</span>
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-dark-muted">
                                Due:{' '}
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    {formatReadableDate(bill?.due_date)}
                                </span>
                            </span>
                        </div>

                        {/* Right: Compact Bill Amount + MoM + Actions */}
                        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
                            <div className="text-left lg:text-right">
                                <div className="flex items-baseline lg:justify-end gap-1.5">
                                    <span className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                        ₹{mom.thisBillAmount.toLocaleString('en-IN')}
                                    </span>
                                    {bill?.units_kwh ? (
                                        <span className="text-[10px] font-semibold text-slate-400 dark:text-dark-muted">
                                            {bill.units_kwh.toLocaleString('en-IN')} kWh
                                        </span>
                                    ) : null}
                                </div>
                                {mom.hasPriorHistory && mom.lastBillAmount !== null ? (
                                    <div className="flex items-center lg:justify-end gap-1 text-[10px] font-semibold">
                                        <span className="text-slate-400">
                                            Prev: ₹{mom.lastBillAmount.toLocaleString('en-IN')}
                                        </span>
                                        {mom.diffAmount !== null && mom.diffAmount > 0 ? (
                                            <span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center">
                                                <ArrowUpRight className="w-2.5 h-2.5" />
                                                +₹{mom.diffAmount.toLocaleString('en-IN')}
                                            </span>
                                        ) : mom.diffAmount !== null && mom.diffAmount < 0 ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center">
                                                <ArrowDownRight className="w-2.5 h-2.5" />
                                                −₹{Math.abs(mom.diffAmount).toLocaleString('en-IN')}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400 inline-flex items-center">
                                                <Minus className="w-2.5 h-2.5" />
                                                ₹0
                                            </span>
                                        )}
                                    </div>
                                ) : (
                                    <span className="text-[10px] font-medium text-slate-400 dark:text-dark-muted">
                                        No prior bill
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {bill?.status !== 'PAID' ? (
                                    <button
                                        type="button"
                                        disabled={payingId === m._id}
                                        onClick={() => handlePayClick(m)}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold shadow-xs flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50"
                                        title="Mark current bill as paid"
                                    >
                                        <CheckCircle2 className="w-3 h-3" />
                                        {payingId === m._id ? '...' : 'Mark Paid'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onLogNewBill(m)}
                                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-[11px] font-black shadow-xs flex items-center gap-1 transition-all active:scale-95"
                                        title="Log next month's bill"
                                    >
                                        <PlusCircle className="w-3 h-3" />
                                        New Bill
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onViewHistory(m)}
                                    className="p-1.5 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200/70 dark:hover:bg-dark-hover transition-colors"
                                    title="View past electricity bills"
                                >
                                    <History className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onEdit(m)}
                                    className="p-1.5 text-slate-400 hover:text-amber-500 rounded-lg hover:bg-slate-200/70 dark:hover:bg-dark-hover transition-colors"
                                    title="Edit meter"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(m._id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-200/70 dark:hover:bg-dark-hover transition-colors"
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
