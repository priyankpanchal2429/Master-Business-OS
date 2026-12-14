import React, { useState, useEffect } from 'react';
import {
    X,
    RefreshCw,
    AlertCircle,
    ArrowUpRight,
    ArrowDownRight,
    Minus,
    ShieldCheck,
} from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { useToast } from '../../components/ui/Toast';
import { getTodayIstDateIso } from '../../utils/dateUtils';
import {
    IInsurancePolicy,
    PolicyRenewalFormData,
    logInsurancePolicyRenewal,
    extractApiErrorMessage,
} from './insurancePolicy.service';
import {
    COMMON_INSURERS,
    MODAL_INPUT_CLASS,
    computeNextYearDate,
} from './insuranceFormatters';

interface InsurancePolicyRenewalModalProps {
    isOpen: boolean;
    policy: IInsurancePolicy | null;
    onClose: () => void;
    onSuccess: () => void;
}

export const InsurancePolicyRenewalModal: React.FC<InsurancePolicyRenewalModalProps> = ({
    isOpen,
    policy,
    onClose,
    onSuccess,
}) => {
    const { showToast } = useToast();
    const current = policy?.current_policy;
    const lastPremiumPaid = current?.premium_paid || 0;

    const [policyNumber, setPolicyNumber] = useState('');
    const [insurer, setInsurer] = useState('');
    const [startDate, setStartDate] = useState(getTodayIstDateIso());
    const [expiryDate, setExpiryDate] = useState('');
    const [premiumPaid, setPremiumPaid] = useState('');
    const [coverageAmount, setCoverageAmount] = useState('');
    const [notes, setNotes] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!isOpen || !policy) return;
        const curr = policy.current_policy;
        const nextStart = curr?.expiry_date || getTodayIstDateIso();
        setPolicyNumber('');
        setInsurer(curr?.insurance_company || '');
        setStartDate(nextStart);
        setExpiryDate(computeNextYearDate(nextStart));
        setPremiumPaid('');
        setCoverageAmount(curr?.coverage_amount ? String(curr.coverage_amount) : '');
        setNotes('');
        setErrorMsg('');
    }, [isOpen, policy]);

    if (!isOpen || !policy) return null;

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
            const payload: PolicyRenewalFormData = {
                policy_number: policyNumber.trim(),
                insurance_company: insurer.trim(),
                start_date: startDate || getTodayIstDateIso(),
                expiry_date: expiryDate,
                premium_paid: Number(premiumPaid),
                coverage_amount: Number(coverageAmount) || 0,
                notes: notes.trim(),
            };
            await logInsurancePolicyRenewal(policy._id, payload);
            showToast(`Renewal logged for ${policy.policy_name}`, 'success');
            onSuccess();
            onClose();
        } catch (err: unknown) {
            setErrorMsg(
                extractApiErrorMessage(err, 'Failed to record policy renewal. Please try again.'),
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border bg-emerald-50/50 dark:bg-emerald-950/20">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <RefreshCw className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                Renew {policy.policy_name}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-dark-muted">
                                {policy.covered_asset || 'Business Insurance Policy'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="w-8 h-8 rounded-full hover:bg-slate-200/50 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors"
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

                    {/* Live YoY Premium Banner */}
                    {lastPremiumPaid > 0 && (
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-dark-bg/80 border border-slate-200 dark:border-dark-border flex items-center justify-between gap-3">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Last Year Paid
                                </div>
                                <div className="text-base font-black text-slate-700 dark:text-slate-300">
                                    ₹{lastPremiumPaid.toLocaleString('en-IN')}
                                </div>
                            </div>

                            {newPrem > 0 && (
                                <div className="text-right">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        YoY Difference
                                    </div>
                                    <div className="flex items-center gap-1 font-bold text-sm justify-end">
                                        {diffAmount > 0 ? (
                                            <span className="text-amber-600 dark:text-amber-400 flex items-center">
                                                <ArrowUpRight className="w-4 h-4" />
                                                +₹{diffAmount.toLocaleString('en-IN')} (+
                                                {diffPercent.toFixed(1)}%)
                                            </span>
                                        ) : diffAmount < 0 ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center">
                                                <ArrowDownRight className="w-4 h-4" />
                                                -₹{Math.abs(diffAmount).toLocaleString('en-IN')} (
                                                {diffPercent.toFixed(1)}%)
                                            </span>
                                        ) : (
                                            <span className="text-slate-500 flex items-center">
                                                <Minus className="w-4 h-4" />
                                                No Change (0%)
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                New Policy Number *
                            </label>
                            <input
                                type="text"
                                value={policyNumber}
                                onChange={(e) => setPolicyNumber(e.target.value)}
                                placeholder="e.g. 211200/11/2027/0109"
                                className={`${MODAL_INPUT_CLASS} font-mono`}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Insurance Company *
                            </label>
                            <input
                                type="text"
                                list="policy-renewal-insurers"
                                value={insurer}
                                onChange={(e) => setInsurer(e.target.value)}
                                placeholder="Select or type company..."
                                className={MODAL_INPUT_CLASS}
                                required
                            />
                            <datalist id="policy-renewal-insurers">
                                {COMMON_INSURERS.map((ins) => (
                                    <option key={ins} value={ins} />
                                ))}
                            </datalist>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Start Date
                            </label>
                            <IndianDateInput
                                value={startDate}
                                onDateChange={(newStart) => {
                                    setStartDate(newStart);
                                    const nextExp = computeNextYearDate(newStart);
                                    if (nextExp) setExpiryDate(nextExp);
                                }}
                                placeholder="DD/MM/YYYY"
                                containerClassName="w-full"
                                className={MODAL_INPUT_CLASS}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                New Expiry Date *
                            </label>
                            <IndianDateInput
                                value={expiryDate}
                                onDateChange={setExpiryDate}
                                placeholder="DD/MM/YYYY"
                                containerClassName="w-full"
                                className={MODAL_INPUT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Premium Paid (₹) *
                            </label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                    ₹
                                </span>
                                <input
                                    type="number"
                                    min="1"
                                    value={premiumPaid}
                                    onChange={(e) => setPremiumPaid(e.target.value)}
                                    placeholder="e.g. 29500"
                                    className={`${MODAL_INPUT_CLASS} pl-8 font-bold`}
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Sum Insured (₹)
                            </label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                    ₹
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    value={coverageAmount}
                                    onChange={(e) => setCoverageAmount(e.target.value)}
                                    placeholder="e.g. 7500000"
                                    className={`${MODAL_INPUT_CLASS} pl-8 font-bold`}
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Renewal Notes (Optional)
                        </label>
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="e.g. Added new lathe coverage"
                            className={MODAL_INPUT_CLASS}
                        />
                    </div>

                    {/* Footer */}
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
                            className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-md shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                            <ShieldCheck className="w-4 h-4" />
                            {isSaving ? 'Logging Renewal...' : 'Save Renewal'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
