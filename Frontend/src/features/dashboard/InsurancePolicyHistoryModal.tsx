import React from 'react';
import {
    X,
    History,
    ArrowUpRight,
    ArrowDownRight,
    Minus,
} from 'lucide-react';
import {
    IInsurancePolicy,
    POLICY_CATEGORY_LABELS,
} from './insurancePolicy.service';
import { formatReadableDate } from './insuranceFormatters';

interface InsurancePolicyHistoryModalProps {
    isOpen: boolean;
    policy: IInsurancePolicy | null;
    onClose: () => void;
}

export const InsurancePolicyHistoryModal: React.FC<InsurancePolicyHistoryModalProps> = ({
    isOpen,
    policy,
    onClose,
}) => {
    if (!isOpen || !policy) return null;

    const history = (policy.renewal_history || [])
        .slice()
        .sort(
            (a, b) =>
                new Date(b.expiry_date).getTime() - new Date(a.expiry_date).getTime(),
        );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-300 flex items-center justify-center">
                            <History className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                Policy Renewal History
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                {policy.policy_name} · {POLICY_CATEGORY_LABELS[policy.category]}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Timeline */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {history.length === 0 ? (
                        <div className="text-center py-10 text-slate-400 text-sm font-medium">
                            No historical renewal payments recorded yet.
                        </div>
                    ) : (
                        history.map((record, index) => {
                            const isCurrent =
                                policy.current_policy?.policy_number === record.policy_number &&
                                policy.current_policy?.expiry_date === record.expiry_date;
                            const nextOlder = history[index + 1];
                            const diff = nextOlder
                                ? record.premium_paid - nextOlder.premium_paid
                                : null;

                            return (
                                <div
                                    key={record._id || index}
                                    className={`p-4 rounded-2xl border transition-all ${
                                        isCurrent
                                            ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/40 shadow-xs'
                                            : 'bg-slate-50 dark:bg-dark-bg/60 border-slate-200/80 dark:border-dark-border'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-slate-900 dark:text-white text-sm">
                                                    {record.insurance_company || 'Not Recorded'}
                                                </span>
                                                {isCurrent && (
                                                    <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-[10px] font-black uppercase tracking-wider">
                                                        Active
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-xs font-mono text-slate-500 dark:text-dark-muted mt-0.5">
                                                Policy #: {record.policy_number || 'Not recorded'}
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                                                ₹{record.premium_paid.toLocaleString('en-IN')}
                                            </div>
                                            {diff !== null && (
                                                <div className="text-[11px] font-bold mt-0.5">
                                                    {diff > 0 ? (
                                                        <span className="text-amber-600 dark:text-amber-400 flex items-center justify-end">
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

                                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-200/60 dark:border-dark-border/60 text-[11px] text-slate-500 dark:text-dark-muted">
                                        <span>
                                            Period: {formatReadableDate(record.start_date)} to{' '}
                                            {formatReadableDate(record.expiry_date)}
                                        </span>
                                        {record.coverage_amount && record.coverage_amount > 0 ? (
                                            <span className="font-bold text-slate-700 dark:text-slate-300">
                                                Cover: ₹{record.coverage_amount.toLocaleString('en-IN')}
                                            </span>
                                        ) : null}
                                    </div>

                                    {record.notes && (
                                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 italic">
                                            “{record.notes}”
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
};
