import React from 'react';
import { X, History, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { IElectricityMeter } from './electricity.service';

interface ElectricityBillHistoryModalProps {
    isOpen: boolean;
    meter: IElectricityMeter | null;
    onClose: () => void;
}

export const ElectricityBillHistoryModal: React.FC<ElectricityBillHistoryModalProps> = ({
    isOpen,
    meter,
    onClose
}) => {
    if (!isOpen || !meter) return null;

    const history = (meter.bill_history || [])
        .slice()
        .sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-300 flex items-center justify-center">
                            <History className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                Electricity Bill History
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                {meter.meter_name} ({meter.provider} · #{meter.consumer_number})
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-3">
                    {history.length === 0 ? (
                        <div className="text-center py-10 text-slate-400 text-sm font-medium">
                            No historical bills recorded yet.
                        </div>
                    ) : (
                        history.map((record, index) => {
                            const nextOlder = history[index + 1];
                            const diff = nextOlder ? record.amount - nextOlder.amount : null;

                            return (
                                <div
                                    key={record._id || index}
                                    className="p-4 rounded-2xl border bg-slate-50 dark:bg-dark-bg/60 border-slate-200/80 dark:border-dark-border"
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-slate-900 dark:text-white text-sm">
                                                    Due: {record.due_date}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                        record.status === 'PAID'
                                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                                    }`}
                                                >
                                                    {record.status}
                                                </span>
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-dark-muted mt-1">
                                                {record.units_kwh ? `${record.units_kwh.toLocaleString('en-IN')} kWh consumed` : 'Units not recorded'}
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <div className="text-base font-black text-slate-900 dark:text-white">
                                                ₹{record.amount.toLocaleString('en-IN')}
                                            </div>
                                            {diff !== null && (
                                                <div className="text-[11px] font-bold mt-0.5">
                                                    {diff > 0 ? (
                                                        <span className="text-rose-600 dark:text-rose-400 flex items-center justify-end">
                                                            <ArrowUpRight className="w-3 h-3" />
                                                            +₹{diff.toLocaleString('en-IN')}
                                                        </span>
                                                    ) : diff < 0 ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center justify-end">
                                                            <ArrowDownRight className="w-3 h-3" />
                                                            −₹{Math.abs(diff).toLocaleString('en-IN')}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 flex items-center justify-end">
                                                            <Minus className="w-3 h-3" />
                                                            ₹0 diff
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {record.notes && (
                                        <div className="mt-2 text-[11px] text-slate-400 italic">
                                            Note: {record.notes}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="p-4 border-t border-slate-100 dark:border-dark-border flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-5 py-2 bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white text-xs font-bold rounded-xl"
                    >
                        Close History
                    </button>
                </div>
            </div>
        </div>
    );
};
