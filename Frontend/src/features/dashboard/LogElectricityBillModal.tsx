import React, { useState, useEffect } from 'react';
import { X, Zap, AlertCircle, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import {
    IElectricityMeter,
    NewBillFormData,
    logElectricityBill,
    extractApiErrorMessage
} from './electricity.service';
import { getTodayIstDateIso, toDateKey } from '../../utils/dateUtils';
import { useToast } from '../../components/ui/Toast';

interface LogElectricityBillModalProps {
    isOpen: boolean;
    meter: IElectricityMeter | null;
    onClose: () => void;
    onSuccess: () => void;
}

const nextMonthIso = (iso?: string): string => {
    try {
        if (iso) {
            const [y, m, d] = iso.split('-').map(Number);
            const dt = new Date(y, m, d);
            return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        }
    } catch {
        // fallback below
    }
    const now = new Date();
    now.setDate(now.getDate() + 15);
    return toDateKey(now);
};

export const LogElectricityBillModal: React.FC<LogElectricityBillModalProps> = ({
    isOpen,
    meter,
    onClose,
    onSuccess
}) => {
    const { showToast } = useToast();
    const lastAmount = meter?.current_bill?.amount || 0;

    const [dueDate, setDueDate] = useState('');
    const [amount, setAmount] = useState('');
    const [unitsKwh, setUnitsKwh] = useState('');
    const [status, setStatus] = useState<'UNPAID' | 'PAID'>('UNPAID');
    const [notes, setNotes] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!isOpen || !meter) return;
        setDueDate(nextMonthIso(meter.current_bill?.due_date));
        setAmount('');
        setUnitsKwh('');
        setStatus('UNPAID');
        setNotes('');
        setErrorMsg('');
    }, [isOpen, meter]);

    if (!isOpen || !meter) return null;

    const newAmt = Number(amount) || 0;
    const diffAmount = newAmt - lastAmount;
    const diffPercent = lastAmount > 0 ? (diffAmount / lastAmount) * 100 : 0;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        if (!dueDate) {
            setErrorMsg('Please select or enter a valid Due Date.');
            return;
        }
        if (!amount || Number(amount) < 0) {
            setErrorMsg('Please enter valid bill amount.');
            return;
        }

        setIsSaving(true);
        try {
            const payload: NewBillFormData = {
                bill_month: dueDate.slice(0, 7),
                due_date: dueDate,
                amount: Number(amount),
                units_kwh: Number(unitsKwh) || 0,
                status,
                notes: notes.trim()
            };
            await logElectricityBill(meter._id, payload);
            showToast('New electricity bill logged! Previous bill archived.', 'success');
            onSuccess();
            onClose();
        } catch (err: any) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to log bill'));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-md shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center">
                            <Zap className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                Log New Electricity Bill
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                {meter.meter_name} ({meter.provider} · #{meter.consumer_number})
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                    {errorMsg && (
                        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {meter.current_bill && (
                        <div className="p-3.5 bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border rounded-2xl flex items-center justify-between">
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Previous Bill
                                </span>
                                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                                    Due: {meter.current_bill.due_date}
                                    {meter.current_bill.units_kwh ? ` · ${meter.current_bill.units_kwh} kWh` : ''}
                                </div>
                            </div>
                            <div className="text-base font-black text-slate-900 dark:text-white">
                                ₹{meter.current_bill.amount.toLocaleString('en-IN')}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Due Date *
                            </label>
                            <IndianDateInput
                                value={dueDate}
                                onDateChange={setDueDate}
                                placeholder="DD/MM/YYYY"
                                containerClassName="w-full"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Bill Amount (₹) *
                            </label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                    ₹
                                </span>
                                <input
                                    type="number"
                                    value={amount}
                                    onChange={e => setAmount(e.target.value)}
                                    placeholder="e.g. 19200"
                                    className="w-full pl-8 pr-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {newAmt > 0 && lastAmount > 0 && (
                        <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                Cost vs Last Bill:
                            </span>
                            <div className="text-xs font-black">
                                {diffAmount > 0 ? (
                                    <span className="text-rose-600 dark:text-rose-400 flex items-center">
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                        +₹{diffAmount.toLocaleString('en-IN')} (+{diffPercent.toFixed(1)}%)
                                    </span>
                                ) : diffAmount < 0 ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center">
                                        <ArrowDownRight className="w-3.5 h-3.5" />
                                        −₹{Math.abs(diffAmount).toLocaleString('en-IN')} ({diffPercent.toFixed(1)}%)
                                    </span>
                                ) : (
                                    <span className="text-slate-500 flex items-center">
                                        <Minus className="w-3.5 h-3.5" />
                                        ₹0 diff
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Units (kWh Optional)
                            </label>
                            <input
                                type="number"
                                value={unitsKwh}
                                onChange={e => setUnitsKwh(e.target.value)}
                                placeholder="e.g. 1890"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Payment Status
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {(['UNPAID', 'PAID'] as const).map(st => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => setStatus(st)}
                                        className={`py-2.5 rounded-xl border text-xs font-black transition-all ${
                                            status === st
                                                ? st === 'PAID'
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'bg-rose-600 text-white border-rose-600'
                                                : 'bg-slate-50 dark:bg-dark-bg text-slate-500 border-slate-200 dark:border-dark-border'
                                        }`}
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Notes (Optional)
                        </label>
                        <input
                            type="text"
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            placeholder="e.g. High lathe run hours this month"
                            className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-dark-border">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-xl"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-sm font-black shadow-md shadow-amber-500/20 disabled:opacity-50"
                        >
                            {isSaving ? 'Saving...' : 'Log New Bill'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
