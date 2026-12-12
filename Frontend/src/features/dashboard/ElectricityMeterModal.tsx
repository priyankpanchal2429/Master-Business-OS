import React, { useState, useEffect } from 'react';
import { X, Zap, Factory, Building2, Home, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import {
    IElectricityMeter,
    ElectricityMeterFormData,
    createElectricityMeter,
    updateElectricityMeter,
    extractApiErrorMessage
} from './electricity.service';
import { useToast } from '../../components/ui/Toast';

interface ElectricityMeterModalProps {
    isOpen: boolean;
    meter?: IElectricityMeter | null;
    onClose: () => void;
    onSuccess: () => void;
}

const COMMON_DISCOMS = [
    'DGVCL',
    'Torrent Power',
    'UGVCL',
    'MGVCL',
    'PGVCL',
    'Adani Electricity',
    'Tata Power',
    'MSEDCL (Mahavitaran)',
    'BESCOM',
    'BSES Rajdhani'
];

export const ElectricityMeterModal: React.FC<ElectricityMeterModalProps> = ({
    isOpen,
    meter,
    onClose,
    onSuccess
}) => {
    const { showToast } = useToast();
    const isEdit = !!meter;

    const [meterName, setMeterName] = useState(meter?.meter_name || '');
    const [provider, setProvider] = useState(meter?.provider || '');
    const [consumerNumber, setConsumerNumber] = useState(meter?.consumer_number || '');
    const [connectionType, setConnectionType] = useState<'INDUSTRIAL' | 'COMMERCIAL' | 'RESIDENTIAL'>(
        meter?.connection_type || 'INDUSTRIAL'
    );

    const [dueDate, setDueDate] = useState(meter?.current_bill?.due_date || '');
    const [amount, setAmount] = useState<string>(
        meter?.current_bill?.amount !== undefined ? String(meter.current_bill.amount) : ''
    );
    const [unitsKwh, setUnitsKwh] = useState<string>(
        meter?.current_bill?.units_kwh ? String(meter.current_bill.units_kwh) : ''
    );
    const [status, setStatus] = useState<'UNPAID' | 'PAID'>(meter?.current_bill?.status || 'UNPAID');

    const [priorMonthAmount, setPriorMonthAmount] = useState<string>('');
    const [notes, setNotes] = useState(meter?.current_bill?.notes || '');
    const [showOptional, setShowOptional] = useState(false);

    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setMeterName(meter?.meter_name || '');
        setProvider(meter?.provider || '');
        setConsumerNumber(meter?.consumer_number || '');
        setConnectionType(meter?.connection_type || 'INDUSTRIAL');
        setDueDate(meter?.current_bill?.due_date || '');
        setAmount(meter?.current_bill?.amount !== undefined ? String(meter.current_bill.amount) : '');
        setUnitsKwh(meter?.current_bill?.units_kwh ? String(meter.current_bill.units_kwh) : '');
        setStatus(meter?.current_bill?.status || 'UNPAID');
        setPriorMonthAmount('');
        setNotes(meter?.current_bill?.notes || '');
        setShowOptional(Boolean(meter?.current_bill?.units_kwh || meter?.current_bill?.notes));
        setErrorMsg('');
    }, [isOpen, meter]);

    if (!isOpen) return null;

    // When editing a previously Paid meter and assigning a new cycle's due date,
    // default status back to UNPAID until the user explicitly marks the new due date paid.
    const handleDueDateChange = (nextDate: string) => {
        setDueDate(nextDate);
        if (
            isEdit &&
            nextDate &&
            meter?.current_bill?.due_date &&
            nextDate !== meter.current_bill.due_date &&
            status === 'PAID'
        ) {
            setStatus('UNPAID');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        if (!meterName.trim()) {
            setErrorMsg('Meter name is required (e.g. Factory Shed, Office).');
            return;
        }
        if (!provider.trim()) {
            setErrorMsg('Electricity board / provider is required.');
            return;
        }
        if (!consumerNumber.trim()) {
            setErrorMsg('Consumer number is required.');
            return;
        }
        if (!dueDate) {
            setErrorMsg('Please enter or select a valid Due Date (DD/MM/YYYY).');
            return;
        }

        setIsSaving(true);
        try {
            if (isEdit && meter) {
                await updateElectricityMeter(meter._id, {
                    meter_name: meterName.trim(),
                    provider: provider.trim(),
                    consumer_number: consumerNumber.trim().replace(/\s+/g, ''),
                    connection_type: connectionType,
                    current_bill: {
                        bill_month: dueDate.slice(0, 7),
                        due_date: dueDate,
                        amount: Number(amount) || 0,
                        units_kwh: Number(unitsKwh) || 0,
                        status,
                        paid_at: status === 'PAID' ? meter.current_bill?.paid_at || new Date().toISOString() : undefined,
                        notes: notes.trim(),
                        recorded_at: meter.current_bill?.recorded_at || new Date().toISOString()
                    }
                });
                showToast('Electricity meter updated', 'success');
            } else {
                const payload: ElectricityMeterFormData = {
                    meter_name: meterName.trim(),
                    provider: provider.trim(),
                    consumer_number: consumerNumber.trim().replace(/\s+/g, ''),
                    connection_type: connectionType,
                    due_date: dueDate,
                    amount: Number(amount) || 0,
                    units_kwh: Number(unitsKwh) || 0,
                    status,
                    prior_month_amount: priorMonthAmount ? Number(priorMonthAmount) : undefined,
                    notes: notes.trim()
                };
                await createElectricityMeter(payload);
                showToast('Electricity meter added', 'success');
            }
            onSuccess();
            onClose();
        } catch (err: any) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to save electricity meter'));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center shrink-0">
                            <Zap className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                {isEdit ? 'Edit Electricity Meter' : 'Add Electricity Meter'}
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                Save Consumer #, track due dates &amp; compare monthly bills
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                    {errorMsg && (
                        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Meter Location / Name *
                            </label>
                            <input
                                type="text"
                                value={meterName}
                                onChange={e => setMeterName(e.target.value)}
                                placeholder="e.g. Factory Shed / Office"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Consumer / Service No. *
                            </label>
                            <input
                                type="text"
                                value={consumerNumber}
                                onChange={e => setConsumerNumber(e.target.value)}
                                placeholder="e.g. 104928172"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                                required
                            />
                        </div>
                    </div>

                    {/* Connection Category */}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Connection Type
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { id: 'INDUSTRIAL', label: 'Industrial', icon: Factory },
                                { id: 'COMMERCIAL', label: 'Commercial', icon: Building2 },
                                { id: 'RESIDENTIAL', label: 'Home', icon: Home }
                            ].map(item => {
                                const isSelected = connectionType === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setConnectionType(item.id as any)}
                                        className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                            isSelected
                                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                                                : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-400 border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                                        }`}
                                    >
                                        <item.icon className="w-3.5 h-3.5" />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Electricity Provider *
                            </label>
                            <input
                                type="text"
                                list="discom-list"
                                value={provider}
                                onChange={e => setProvider(e.target.value)}
                                placeholder="e.g. DGVCL / Torrent Power"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                                required
                            />
                            <datalist id="discom-list">
                                {COMMON_DISCOMS.map(d => (
                                    <option key={d} value={d} />
                                ))}
                            </datalist>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Current Bill Status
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Due Date *
                            </label>
                            <IndianDateInput
                                value={dueDate}
                                onDateChange={handleDueDateChange}
                                placeholder="DD/MM/YYYY"
                                containerClassName="w-full"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Current Bill Amount (₹)
                            </label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                    ₹
                                </span>
                                <input
                                    type="number"
                                    value={amount}
                                    onChange={e => setAmount(e.target.value)}
                                    placeholder="e.g. 18450"
                                    className="w-full pl-8 pr-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Optional Accordion */}
                    <div className="pt-1">
                        <button
                            type="button"
                            onClick={() => setShowOptional(!showOptional)}
                            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 transition-colors"
                        >
                            {showOptional ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            {showOptional ? 'Hide extra fields' : '+ Add Units (kWh), Last Month\'s Bill or Notes (Optional)'}
                        </button>

                        {showOptional && (
                            <div className="mt-3 p-3.5 bg-slate-50/80 dark:bg-dark-bg/60 rounded-2xl border border-slate-200/80 dark:border-dark-border space-y-3 animate-in fade-in duration-150">
                                {!isEdit && (
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            Last Bill Amount (₹ for MoM Comparison)
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                                                ₹
                                            </span>
                                            <input
                                                type="number"
                                                value={priorMonthAmount}
                                                onChange={e => setPriorMonthAmount(e.target.value)}
                                                placeholder="e.g. 16200 (Previous bill)"
                                                className="w-full pl-7 pr-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            Units Consumed (kWh)
                                        </label>
                                        <input
                                            type="number"
                                            value={unitsKwh}
                                            onChange={e => setUnitsKwh(e.target.value)}
                                            placeholder="e.g. 1820"
                                            className="w-full px-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            Notes
                                        </label>
                                        <input
                                            type="text"
                                            value={notes}
                                            onChange={e => setNotes(e.target.value)}
                                            placeholder="e.g. 3-Phase LT connection"
                                            className="w-full px-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-dark-border">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-xl transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-sm font-black shadow-md shadow-amber-500/20 transition-all active:scale-95 disabled:opacity-50"
                        >
                            {isSaving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Meter'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
