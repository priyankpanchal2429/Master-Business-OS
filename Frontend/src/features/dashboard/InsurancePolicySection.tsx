import React from 'react';
import {
    Flame,
    Cog,
    Package,
    HeartPulse,
    Ship,
    Scale,
    ShieldCheck,
    Plus,
    History,
    Edit2,
    Trash2,
    RefreshCw,
} from 'lucide-react';
import {
    BusinessPolicyCategory,
    IInsurancePolicy,
    POLICY_CATEGORY_LABELS,
    getPolicyYoYComparison,
} from './insurancePolicy.service';
import { calculateInsuranceStatus } from './vehicleInsurance.service';
import {
    formatReadableDate,
    getCountdownBannerTheme,
    getPolicyProgressPercent,
} from './insuranceFormatters';
import {
    InsurerLogoBadge,
    PolicyNumberCopyButton,
    YoYComparisonDelta,
} from './insuranceShared';

interface InsurancePolicySectionProps {
    policies: IInsurancePolicy[];
    copiedPolicyId: string | null;
    onCopyPolicyNumber: (policyNumber: string) => void;
    onAddPolicy: () => void;
    onEditPolicy: (policy: IInsurancePolicy) => void;
    onRenewPolicy: (policy: IInsurancePolicy) => void;
    onViewHistory: (policy: IInsurancePolicy) => void;
    onDeletePolicy: (policyId: string) => void;
}

const CATEGORY_ICON_MAP: Record<BusinessPolicyCategory, React.ComponentType<{ className?: string }>> = {
    FIRE: Flame,
    MACHINERY: Cog,
    STOCK: Package,
    HEALTH: HeartPulse,
    MARINE: Ship,
    LIABILITY: Scale,
    OTHER: ShieldCheck,
};

const CATEGORY_BADGE_CLASS: Record<BusinessPolicyCategory, string> = {
    FIRE: 'bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60',
    MACHINERY: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60',
    STOCK: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
    HEALTH: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
    MARINE: 'bg-cyan-50 text-cyan-700 border-cyan-200/80 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800/60',
    LIABILITY: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60',
    OTHER: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
};

export const InsurancePolicySection: React.FC<InsurancePolicySectionProps> = ({
    policies,
    copiedPolicyId,
    onCopyPolicyNumber,
    onAddPolicy,
    onEditPolicy,
    onRenewPolicy,
    onViewHistory,
    onDeletePolicy,
}) => {
    return (
        <div
            id="business-insurance-policies-section"
            className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-gray-50/60 dark:bg-dark-bg/85 p-2.5"
        >
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-gray-200/70 dark:border-dark-border">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-sm font-bold text-gray-900 dark:text-dark-text">
                        Insurance Policies ({policies.length})
                    </h4>
                </div>
                <button
                    type="button"
                    onClick={onAddPolicy}
                    className="px-2.5 py-1 bg-primary hover:bg-primary-hover text-white rounded-lg text-xs font-bold shadow-xs transition-all inline-flex items-center gap-1 active:scale-95"
                >
                    <Plus className="w-3.5 h-3.5" />
                    Add Policy
                </button>
            </div>

            {policies.length === 0 ? (
                <div className="text-center py-6 px-3 rounded-xl border border-dashed border-slate-200 dark:border-dark-border bg-white/60 dark:bg-dark-card/40">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                        No business insurance policies added yet (Fire, Machinery, Stock, Health).
                    </p>
                    <button
                        type="button"
                        onClick={onAddPolicy}
                        className="px-3 py-1 bg-primary/10 text-primary dark:bg-blue-950/40 dark:text-blue-300 rounded-lg text-xs font-bold"
                    >
                        + Add Policy
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {policies.map((p) => {
                        const term = p.current_policy;
                        const statusInfo = calculateInsuranceStatus(term?.expiry_date);
                        const yoy = getPolicyYoYComparison(p);
                        const bannerTheme = getCountdownBannerTheme(statusInfo, {
                            expiredSublabel: 'Renewal Overdue',
                        });
                        const progressPct = getPolicyProgressPercent(
                            term?.start_date,
                            term?.expiry_date,
                            statusInfo,
                        );
                        const CategoryIcon = CATEGORY_ICON_MAP[p.category] || ShieldCheck;
                        const categoryLabel = POLICY_CATEGORY_LABELS[p.category] || 'General Policy';
                        const badgeClass =
                            CATEGORY_BADGE_CLASS[p.category] || CATEGORY_BADGE_CLASS.OTHER;
                        const hasCover = Boolean(term?.coverage_amount && term.coverage_amount > 0);
                        const hasYoY = Boolean(yoy.hasPriorHistory && yoy.lastYearPaid !== null);

                        return (
                            <div
                                key={p._id}
                                className="rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card px-3 py-2.5 space-y-2 hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-2xs"
                            >
                                {/* Row 1: Identity + Asset/Insurer/Policy# vs Premium + Cover/YoY */}
                                <div className="flex items-start justify-between gap-2.5">
                                    <div className="flex items-start gap-2.5 min-w-0">
                                        <div
                                            className={`w-[30px] h-[30px] mt-0.5 rounded-lg border flex items-center justify-center shrink-0 ${badgeClass}`}
                                        >
                                            <CategoryIcon className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <h5 className="text-[13.5px] font-extrabold text-slate-900 dark:text-white tracking-tight truncate leading-tight">
                                                    {p.policy_name}
                                                </h5>
                                                <span
                                                    className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-bold uppercase tracking-wider leading-none ${badgeClass}`}
                                                >
                                                    {categoryLabel}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                                <span className="truncate">
                                                    {p.covered_asset || 'Factory / Business Coverage'}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span className="inline-flex items-center gap-1 min-w-0">
                                                    <InsurerLogoBadge companyName={term?.insurance_company} />
                                                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                                        {term?.insurance_company || 'Not Recorded'}
                                                    </span>
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <PolicyNumberCopyButton
                                                    policyNumber={term?.policy_number}
                                                    copiedId={copiedPolicyId}
                                                    onCopy={onCopyPolicyNumber}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="text-right shrink-0">
                                        <div className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
                                            ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                        </div>
                                        <div className="flex flex-wrap items-center justify-end gap-1 mt-1 text-[10.5px] font-semibold tabular-nums">
                                            {hasCover ? (
                                                <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                                    Cover ₹{term!.coverage_amount!.toLocaleString('en-IN')}
                                                </span>
                                            ) : null}
                                            {hasCover && hasYoY ? (
                                                <span className="text-slate-400" aria-hidden="true">
                                                    ·
                                                </span>
                                            ) : null}
                                            {hasYoY ? (
                                                <YoYComparisonDelta yoy={yoy} compact />
                                            ) : !hasCover ? (
                                                <span className="text-slate-400 dark:text-dark-muted">
                                                    Annual premium
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                                {/* Row 2: Slim Countdown Bar + Inline Actions */}
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div
                                        className={`flex-1 min-w-[190px] rounded-lg border px-2.5 py-1.5 space-y-1 transition-colors ${bannerTheme.bannerClass}`}
                                    >
                                        <div className="flex items-baseline justify-between gap-2 text-[11px] tabular-nums">
                                            <div className="inline-flex items-baseline gap-1 font-extrabold min-w-0">
                                                <span className="font-['Outfit',sans-serif] text-sm font-black leading-none tracking-tight">
                                                    {bannerTheme.numberText}
                                                </span>
                                                <span className="text-[10.5px] font-extrabold uppercase tracking-wide truncate">
                                                    {bannerTheme.unitText}
                                                </span>
                                            </div>
                                            <span className="text-[10.5px] font-semibold opacity-90 truncate">
                                                {statusInfo.status === 'EXPIRED'
                                                    ? `Expired ${formatReadableDate(term?.expiry_date)}`
                                                    : `Exp ${formatReadableDate(term?.expiry_date)}`}
                                            </span>
                                        </div>
                                        <div className="h-[5px] w-full rounded-full bg-slate-900/10 dark:bg-white/15 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-300 ${bannerTheme.fillClass}`}
                                                style={{ width: `${progressPct}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => onViewHistory(p)}
                                            aria-label={`View payment history for ${p.policy_name}`}
                                            className="w-[26px] h-7 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                            title="View all past policy terms"
                                        >
                                            <History className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onEditPolicy(p)}
                                            aria-label={`Edit ${p.policy_name}`}
                                            className="w-[26px] h-7 text-slate-400 hover:text-primary dark:hover:text-blue-400 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                            title="Edit policy details"
                                        >
                                            <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onDeletePolicy(p._id)}
                                            aria-label={`Delete ${p.policy_name}`}
                                            className="w-[26px] h-7 text-slate-400 hover:text-red-500 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-slate-50 dark:hover:bg-dark-hover flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
                                            title="Delete policy"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onRenewPolicy(p)}
                                            aria-label={`${bannerTheme.ctaText} for ${p.policy_name}`}
                                            className={`h-7 px-2.5 rounded-lg text-[11px] font-bold shadow-xs inline-flex items-center gap-1 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${bannerTheme.ctaClass}`}
                                            title="Log policy renewal"
                                        >
                                            <RefreshCw className="w-3 h-3" />
                                            {bannerTheme.ctaText}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
