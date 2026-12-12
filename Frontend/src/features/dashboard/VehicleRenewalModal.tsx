import React, { useState, useEffect } from 'react';
import { X, RefreshCw, AlertCircle, ArrowUpRight, ArrowDownRight, Minus, ShieldCheck } from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { IVehicle, RenewalFormData, logVehicleRenewal, extractApiErrorMessage } from './vehicleInsurance.service';
import { getTodayIstDateIso, toDateKey } from '../../utils/dateUtils';
import { useToast } from '../../components/ui/Toast';

interface VehicleRenewalModalProps {
    isOpen: boolean;
    vehicle: IVehicle | null;
    onClose: () => void;
    onSuccess: () => void;
}

const COMMON_INSURERS = [
    'ICICI Lombard',
    'New India Assurance',
    'Bajaj Allianz',
    'HDFC ERGO',
    'Tata AIG',
    'Acko General Insurance',
    'Go Digit General Insurance',
    'United India Insurance',
    'National Insurance',
    'SBI General Insurance',
    'Reliance General Insurance',
    'Oriental Insurance'
];

export const VehicleRenewalModal: React.FC<VehicleRenewalModalProps> = ({
    isOpen,
    vehicle,
    onClose,
    onSuccess
}) => {
    const { showToast } = useToast();
    const current = vehicle?.current_insurance;
    const lastPremiumPaid = current?.premium_paid || 0;

    // Default new start date = previous expiry date, or today (IST)
    const defaultStartDate = current?.expiry_date || getTodayIstDateIso();

    // Compute default expiry date = 1 year later using local date components (never UTC .toISOString())
    const computeNextYearDate = (startDateStr: string) => {
        try {
            const [y, m, d] = startDateStr.split('-').map(Number);
            if (!y || !m || !d) return '';
            const nextYear = new Date(y + 1, m - 1, d);
            return toDateKey(nextYear);
        } catch {
            return '';
        }
    };

    const [policyNumber, setPolicyNumber] = useState('');
    const [insurer, setInsurer] = useState(current?.insurance_company || '');
    const [policyType, setPolicyType] = useState<'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP'>(current?.policy_type || 'COMPREHENSIVE');
    const [startDate, setStartDate] = useState(defaultStartDate);
    const [expiryDate, setExpiryDate] = useState(computeNextYearDate(defaultStartDate));
    const [premiumPaid, setPremiumPaid] = useState<string>('');
    const [idvValue, setIdvValue] = useState<string>(current?.idv_value ? String(current.idv_value) : '');
    const [ncbPercentage, setNcbPercentage] = useState<string>(current?.ncb_percentage ? String(current.ncb_percentage) : '');
    const [notes, setNotes] = useState('');

    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Reset and pre-fill form whenever modal opens or vehicle changes
    useEffect(() => {
        if (!isOpen || !vehicle) return;
        const curr = vehicle.current_insurance;
        const nextStart = curr?.expiry_date || getTodayIstDateIso();
        setPolicyNumber('');
        setInsurer(curr?.insurance_company || '');
        setPolicyType(curr?.policy_type || 'COMPREHENSIVE');
        setStartDate(nextStart);
        setExpiryDate(computeNextYearDate(nextStart));
        setPremiumPaid('');
        setIdvValue(curr?.idv_value ? String(curr.idv_value) : '');
        setNcbPercentage(curr?.ncb_percentage ? String(curr.ncb_percentage) : '');
        setNotes('');
        setErrorMsg('');
    }, [isOpen, vehicle]);

    if (!isOpen || !vehicle) return null;

    // Live YoY Diff Calculation
    const newPrem = Number(premiumPaid) || 0;
    const diffAmount = newPrem - lastPremiumPaid;
    const diffPercent = lastPremiumPaid > 0 ? (diffAmount / lastPremiumPaid) * 100 : 0;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        if (!policyNumber.trim()) {
            setErrorMsg('New policy number is required.');
            return;
        }
        if (!insurer.trim()) {
            setErrorMsg('Insurance company is required.');
            return;
        }
        if (!expiryDate) {
            setErrorMsg('Policy expiry date is required.');
            return;
        }
        if (!premiumPaid || Number(premiumPaid) <= 0) {
            setErrorMsg('Please enter valid premium amount paid.');
            return;
        }

        setIsSaving(true);
        try {
            const payload: RenewalFormData = {
                policy_number: policyNumber.trim(),
                insurance_company: insurer.trim(),
                policy_type: policyType,
                start_date: startDate || getTodayIstDateIso(),
                expiry_date: expiryDate,
                premium_paid: Number(premiumPaid),
                idv_value: Number(idvValue) || 0,
                ncb_percentage: Number(ncbPercentage) || 0,
                notes: notes.trim()
            };

            await logVehicleRenewal(vehicle._id, payload);
            showToast('Renewal logged successfully! Previous policy archived.', 'success');
            onSuccess();
            onClose();
        } catch (err: any) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to log renewal'));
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
                        <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/40 flex items-center justify-center">
                            <RefreshCw className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                Log Insurance Renewal
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                {vehicle.nickname} ({vehicle.registration_number})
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

                {/* Body */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                    {errorMsg && (
                        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* Previous Year Reference Card */}
                    {current && (
                        <div className="p-3.5 bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border rounded-2xl flex items-center justify-between">
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Last Policy Paid
                                </span>
                                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                                    {current.insurance_company} ({current.policy_number})
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                    Expired: {current.expiry_date}
                                </div>
                            </div>
                            <div className="text-right">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Last Amount
                                </span>
                                <div className="text-base font-black text-slate-900 dark:text-white">
                                    ₹{current.premium_paid.toLocaleString()}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* New Policy Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Insurance Company *
                            </label>
                            <input
                                type="text"
                                list="renewal-insurers-list"
                                value={insurer}
                                onChange={e => setInsurer(e.target.value)}
                                placeholder="e.g. ICICI Lombard"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                                required
                            />
                            <datalist id="renewal-insurers-list">
                                {COMMON_INSURERS.map(ins => (
                                    <option key={ins} value={ins} />
                                ))}
                            </datalist>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                New Policy Number *
                            </label>
                            <input
                                type="text"
                                value={policyNumber}
                                onChange={e => setPolicyNumber(e.target.value)}
                                placeholder="e.g. 3001/98472918"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Policy Type
                            </label>
                            <select
                                value={policyType}
                                onChange={e => setPolicyType(e.target.value as any)}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                            >
                                <option value="COMPREHENSIVE">Comprehensive</option>
                                <option value="ZERO_DEP">Zero Dep</option>
                                <option value="THIRD_PARTY">Third Party</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Start Date
                            </label>
                            <IndianDateInput
                                value={startDate}
                                onDateChange={d => {
                                    setStartDate(d);
                                    setExpiryDate(computeNextYearDate(d));
                                }}
                                placeholder="DD/MM/YYYY"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Expiry Date *
                            </label>
                            <IndianDateInput
                                value={expiryDate}
                                onDateChange={setExpiryDate}
                                placeholder="DD/MM/YYYY"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                            />
                        </div>
                    </div>

                    {/* New Premium & Live Difference */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            New Premium Paid (₹ Amount) *
                        </label>
                        <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                ₹
                            </span>
                            <input
                                type="number"
                                value={premiumPaid}
                                onChange={e => setPremiumPaid(e.target.value)}
                                placeholder="e.g. 13200"
                                className="w-full pl-8 pr-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                                required
                            />
                        </div>

                        {/* Live YoY Comparison Banner */}
                        {newPrem > 0 && lastPremiumPaid > 0 && (
                            <div className="p-3 bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/30 rounded-xl flex items-center justify-between">
                                <span className="text-xs font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4" />
                                    Cost vs Last Year:
                                </span>
                                <div className="flex items-center gap-1.5 text-xs font-black">
                                    {diffAmount > 0 ? (
                                        <span className="text-amber-600 dark:text-amber-400 flex items-center">
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                            +₹{diffAmount.toLocaleString()} (+{diffPercent.toFixed(1)}%)
                                        </span>
                                    ) : diffAmount < 0 ? (
                                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center">
                                            <ArrowDownRight className="w-3.5 h-3.5" />
                                            −₹{Math.abs(diffAmount).toLocaleString()} ({diffPercent.toFixed(1)}%)
                                        </span>
                                    ) : (
                                        <span className="text-slate-500 flex items-center">
                                            <Minus className="w-3.5 h-3.5" />
                                            Same as last time (₹0 diff)
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                IDV Value (₹ Optional)
                            </label>
                            <input
                                type="number"
                                value={idvValue}
                                onChange={e => setIdvValue(e.target.value)}
                                placeholder="e.g. 450000"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Notes
                            </label>
                            <input
                                type="text"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="e.g. 50% NCB claim bonus"
                                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                            />
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-dark-border">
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
                            className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-bold shadow-md shadow-purple-500/20 transition-all active:scale-95 disabled:opacity-50"
                        >
                            {isSaving ? 'Logging Renewal...' : 'Save & Archive Old Policy'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
