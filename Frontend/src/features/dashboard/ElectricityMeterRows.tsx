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
        <div className="space-y-3">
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

                const headlineColor =
                    billStatus.status === 'PAID'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : billStatus.status === 'OVERDUE'
                        ? 'text-red-600 dark:text-red-400'
                        : billStatus.status === 'DUE_SOON'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-900 dark:text-white';

                return (
                    <div
                        key={m._id}
                        className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/35 p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 xl:gap-5 group"
                    >
                        {/* Zone 1: Connection Icon + Meter Name & Category */}
                        <div className="flex items-center gap-3.5 min-w-0 xl:flex-[1.2]">
                            <div className="w-12 h-12 rounded-xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                                <Zap className="w-6 h-6" />
                            </div>
                            <div className="min-w-0 flex flex-col items-start gap-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-dark-hover text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider">
                                    <ConnIcon className="w-3 h-3" />
                                    {m.connection_type}
                                </span>
                                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight leading-tight truncate w-full">
                                    {m.meter_name}
                                </h4>
                            </div>
                        </div>

                        <div className="hidden xl:block w-px h-14 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                        {/* Zone 2: DISCOM Provider Badge + Consumer # with Copy */}
                        <div className="flex items-center gap-3 min-w-0 xl:flex-1">
                            <div
                                className={`w-12 h-11 rounded-xl border font-black text-[10px] tracking-tight flex items-center justify-center shrink-0 ${discom.bgClass}`}
                            >
                                {discom.shortCode}
                            </div>
                            <div className="min-w-0 flex flex-col gap-0.5">
                                <span className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                                    {m.provider}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onCopyConsumerNo(m.consumer_number)}
                                    className="font-mono font-bold text-sm tracking-wide text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1.5 group/btn text-left"
                                    title="Copy consumer number"
                                >
                                    <span>#{m.consumer_number}</span>
                                    {copiedId === m.consumer_number ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                    ) : (
                                        <Copy className="w-3.5 h-3.5 text-slate-400 opacity-70 group-hover/btn:opacity-100 shrink-0" />
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="hidden xl:block w-px h-14 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                        {/* Zone 3: Status & Due Date Focus */}
                        <div className="flex flex-col items-start gap-1 shrink-0">
                            <span
                                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${badgeStyles}`}
                            >
                                <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                                {billStatus.statusTag}
                            </span>
                            <div className={`text-xl font-black tracking-tight leading-tight ${headlineColor}`}>
                                {billStatus.headline}
                            </div>
                            <div className="text-xs font-bold text-slate-500 dark:text-dark-muted">
                                Due:{' '}
                                <span className="text-slate-800 dark:text-slate-200">
                                    {formatReadableDate(bill?.due_date)}
                                </span>
                            </div>
                        </div>

                        <div className="hidden xl:block w-px h-14 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                        {/* Zone 4: Amount + Units + MoM + Actions */}
                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between xl:justify-end gap-4 shrink-0">
                            <div className="text-left xl:text-right">
                                <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                    {bill?.units_kwh ? `${bill.units_kwh.toLocaleString('en-IN')} kWh` : 'Current Bill'}
                                </span>
                                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none my-0.5">
                                    ₹{mom.thisBillAmount.toLocaleString('en-IN')}
                                </div>
                                {mom.hasPriorHistory && mom.lastBillAmount !== null ? (
                                    <div className="flex items-center xl:justify-end gap-1.5 text-[11px] font-semibold">
                                        <span className="text-slate-400">
                                            Last: ₹{mom.lastBillAmount.toLocaleString('en-IN')}
                                        </span>
                                        {mom.diffAmount !== null && mom.diffAmount > 0 ? (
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
                                        )}
                                    </div>
                                ) : (
                                    <span className="text-[11px] font-medium text-slate-400 dark:text-dark-muted">
                                        Last: No prior data
                                    </span>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1.5 shrink-0">
                                {bill?.status !== 'PAID' ? (
                                    <button
                                        type="button"
                                        disabled={payingId === m._id}
                                        onClick={() => handlePayClick(m)}
                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50"
                                        title="Mark current bill as paid"
                                    >
                                        <CheckCircle2 className="w-3 h-3" />
                                        {payingId === m._id ? '...' : 'Mark Paid'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onLogNewBill(m)}
                                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-black shadow-xs flex items-center gap-1 transition-all active:scale-95"
                                        title="Log next month's bill"
                                    >
                                        <PlusCircle className="w-3 h-3" />
                                        New Bill
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onViewHistory(m)}
                                    className="px-2.5 py-1.5 bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                                    title="View past electricity bills"
                                >
                                    <History className="w-3 h-3" />
                                    History
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onEdit(m)}
                                    className="p-1.5 text-slate-400 hover:text-amber-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                                    title="Edit meter"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(m._id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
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
