import React, { useState } from 'react';
import {
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    PlusCircle,
    X,
    Zap,
} from 'lucide-react';
import { cx } from '@/utils/cx';
import {
    getElectricityCountdownMeta,
    type ElectricityComplianceAlert,
    type IElectricityMeter,
} from './electricity.service';

interface ElectricityHeroAlertBannerProps {
    alerts: ElectricityComplianceAlert[];
    variant?: 'hero' | 'section';
    onMarkPaid: (meter: IElectricityMeter) => Promise<void> | void;
    onLogNewBill: (meter: IElectricityMeter) => void;
    onJumpToSection?: () => void;
    onDismiss?: () => void;
}

const formatShortReadableDate = (isoDate?: string): string => {
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

function getHeroCountdownParts(alert: ElectricityComplianceAlert): {
    primary: string;
    secondary: string;
    isUrgentSolid: boolean;
} {
    const meta = getElectricityCountdownMeta(alert.meter.current_bill);
    if (meta.isOverdue) {
        return { primary: meta.numberText, secondary: 'LATE', isUrgentSolid: true };
    }
    if (meta.isDueToday) {
        return { primary: 'DUE', secondary: 'TODAY', isUrgentSolid: true };
    }
    return { primary: meta.numberText, secondary: 'LEFT', isUrgentSolid: false };
}

function buildAlertSummaryLabel(alerts: ElectricityComplianceAlert[]): string {
    let overdue = 0;
    let dueSoon = 0;
    for (const alert of alerts) {
        if (alert.daysLeft < 0) overdue += 1;
        else dueSoon += 1;
    }
    const parts: string[] = [];
    if (overdue > 0) parts.push(`${overdue} Overdue`);
    if (dueSoon > 0) parts.push(`${dueSoon} Due Soon`);
    return parts.join(' · ') || `${alerts.length} Active`;
}

/**
 * Electricity bill alert banner:
 * - `variant="hero"`: Order-Deadlines-style red/rose Dashboard banner under the greeting (dismissible for 1 hr).
 * - `variant="section"`: Compact inline reminder strip inside Electricity & Utility Bills panel.
 */
export const ElectricityHeroAlertBanner: React.FC<ElectricityHeroAlertBannerProps> = ({
    alerts,
    variant = 'hero',
    onMarkPaid,
    onLogNewBill,
    onJumpToSection,
    onDismiss,
}) => {
    const [busyKey, setBusyKey] = useState<string | null>(null);

    if (alerts.length === 0) return null;

    const runAction = async (key: string, fn: () => Promise<void> | void) => {
        setBusyKey(key);
        try {
            await fn();
        } finally {
            setBusyKey(null);
        }
    };

    if (variant === 'section') {
        const hasCritical = alerts.some((a) => a.severity === 'CRITICAL');
        return (
            <section
                role="alert"
                aria-label="Electricity Bill Alerts"
                className={cx(
                    'mb-3 rounded-xl border p-3 transition-colors',
                    hasCritical
                        ? 'border-red-500/50 bg-red-50 dark:bg-red-950/35 text-red-950 dark:text-red-100'
                        : 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100',
                )}
            >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                        {hasCritical ? (
                            <AlertTriangle className="size-4 text-red-600 dark:text-red-400 shrink-0" />
                        ) : (
                            <Zap className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                        <span className="text-xs font-extrabold">
                            Electricity Bill Alerts ({alerts.length})
                        </span>
                    </div>
                </div>
                <div className="space-y-1.5">
                    {alerts.map((alert) => {
                        const payKey = `${alert.id}-pay`;
                        return (
                            <div
                                key={alert.id}
                                className="rounded-lg border border-red-200/80 dark:border-red-800/60 bg-white/90 dark:bg-dark-card/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                            >
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                        {alert.meter.meter_name} · ₹
                                        {(alert.meter.current_bill?.amount || 0).toLocaleString('en-IN')}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-dark-muted truncate">
                                        #{alert.meter.consumer_number}
                                        {alert.meter.current_bill?.due_date
                                            ? ` · Due ${formatShortReadableDate(alert.meter.current_bill.due_date)}`
                                            : ''}
                                    </p>
                                </div>
                                {alert.kind === 'UNPAID_BILL' ? (
                                    <button
                                        type="button"
                                        disabled={busyKey === payKey}
                                        onClick={() => void runAction(payKey, () => onMarkPaid(alert.meter))}
                                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="w-3 h-3" />
                                        {busyKey === payKey ? 'Saving...' : 'Mark Paid'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onLogNewBill(alert.meter)}
                                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1"
                                    >
                                        <PlusCircle className="w-3 h-3" />
                                        Log Bill
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>
        );
    }

    const isSingle = alerts.length === 1;
    const single = alerts[0];
    const singleParts = getHeroCountdownParts(single);
    const singleAmount = single.meter.current_bill?.amount || 0;
    const singleMeta = getElectricityCountdownMeta(single.meter.current_bill);
    const singlePayKey = `${single.id}-pay`;

    const heroControls = (
        <div className="flex items-center gap-2 shrink-0">
            {onJumpToSection && (
                <button
                    type="button"
                    onClick={onJumpToSection}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-800/80 bg-white/95 dark:bg-dark-card/90 hover:bg-red-50 dark:hover:bg-dark-hover px-3 text-xs font-bold text-red-800 dark:text-red-200 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                    <Zap className="size-3.5" aria-hidden />
                    <span>Bills Section</span>
                    <ArrowUpRight className="size-3.5" aria-hidden />
                </button>
            )}
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Close electricity alerts banner for 1 hour"
                    title="Close for 1 hour"
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-red-200 dark:border-red-800/80 bg-white/95 dark:bg-dark-card/90 hover:bg-red-50 dark:hover:bg-dark-hover text-red-700 dark:text-red-200 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                    <X className="size-4" aria-hidden />
                </button>
            )}
        </div>
    );

    return (
        <section
            role="alert"
            aria-label="Top Electricity Bill Alerts"
            className="mb-6 rounded-2xl border border-red-300/85 dark:border-red-800/75 bg-gradient-to-br from-red-50 via-rose-50/80 to-white dark:from-red-950/70 dark:via-red-950/40 dark:to-dark-card p-4 sm:p-5 shadow-sm shadow-red-500/10 transition-colors"
        >
            {isSingle ? (
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-red-600 text-white shadow-sm shadow-red-600/30 flex flex-col items-center justify-center shrink-0">
                            <span
                                className={cx(
                                    'font-black leading-none font-mono tabular-nums tracking-tight',
                                    singleMeta.isDueToday
                                        ? 'text-lg sm:text-xl'
                                        : 'text-2xl sm:text-[28px]',
                                )}
                            >
                                {singleParts.primary}
                            </span>
                            <span className="text-[10px] font-extrabold leading-none uppercase tracking-wider opacity-95 mt-0.5">
                                {singleParts.secondary}
                            </span>
                        </div>

                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-red-700 dark:text-red-300">
                                    <Zap className="size-3.5 shrink-0" aria-hidden />
                                    Electricity Alert
                                </span>
                                <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white tabular-nums">
                                    1 Meter
                                </span>
                                {singleMeta.dueDateIso && (
                                    <span className="text-xs font-semibold text-red-700/85 dark:text-red-300/85 tabular-nums">
                                        {singleMeta.duePrefix} {formatShortReadableDate(singleMeta.dueDateIso)}
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-wrap items-baseline gap-2.5">
                                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                                    {single.meter.meter_name}
                                </h2>
                                <span className="text-base sm:text-lg font-black text-red-700 dark:text-red-300 tabular-nums">
                                    ₹{singleAmount.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <p className="text-xs text-slate-600 dark:text-red-100/75 truncate">
                                {single.meter.provider} · Consumer #{single.meter.consumer_number} · Closes for 1 hour if dismissed
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {single.kind === 'UNPAID_BILL' ? (
                            <button
                                type="button"
                                disabled={busyKey === singlePayKey}
                                onClick={() => void runAction(singlePayKey, () => onMarkPaid(single.meter))}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 px-4 text-xs font-bold text-white shadow-xs transition-colors disabled:opacity-50"
                            >
                                <CheckCircle2 className="size-3.5" aria-hidden />
                                <span>{busyKey === singlePayKey ? 'Saving...' : 'Mark Paid'}</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onLogNewBill(single.meter)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-4 text-xs font-bold text-white shadow-xs transition-colors"
                            >
                                <PlusCircle className="size-3.5" aria-hidden />
                                <span>Log New Bill</span>
                            </button>
                        )}
                        {heroControls}
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-red-600 text-white shadow-sm shadow-red-600/25 flex items-center justify-center shrink-0">
                                <Zap className="size-5" aria-hidden />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                                            Electricity Bill Alerts ({alerts.length})
                                        </h2>
                                        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white tabular-nums">
                                            {buildAlertSummaryLabel(alerts)}
                                        </span>
                                    </div>
                                    <div className="hidden sm:block">{heroControls}</div>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-red-100/75">
                                    Meters with 10 days or less remaining or overdue · Closes for 1 hour if dismissed
                                </p>
                                <div className="pt-1 sm:hidden">{heroControls}</div>
                            </div>
                        </div>
                    </div>

                    <div
                        className={cx(
                            'grid grid-cols-1 gap-3',
                            alerts.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3',
                        )}
                    >
                        {alerts.map((alert) => {
                            const parts = getHeroCountdownParts(alert);
                            const meta = getElectricityCountdownMeta(alert.meter.current_bill);
                            const amount = alert.meter.current_bill?.amount || 0;
                            const payKey = `${alert.id}-pay`;

                            return (
                                <div
                                    key={alert.id}
                                    className="rounded-xl border border-red-200/90 dark:border-red-900/70 bg-white/95 dark:bg-dark-card/90 p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span
                                            className={cx(
                                                'inline-flex items-baseline gap-1 rounded-lg px-2.5 py-1 font-mono tabular-nums',
                                                parts.isUrgentSolid
                                                    ? 'bg-red-600 text-white'
                                                    : 'bg-red-100 border border-red-200 text-red-700 dark:bg-red-950/80 dark:border-red-800 dark:text-red-300',
                                            )}
                                        >
                                            <span className="text-base font-black leading-none">
                                                {parts.primary}
                                            </span>
                                            <span className="text-[10px] font-extrabold uppercase tracking-wide">
                                                {parts.secondary}
                                            </span>
                                        </span>
                                        {meta.dueDateIso && (
                                            <span className="text-xs font-semibold text-red-700/85 dark:text-red-300/85 tabular-nums">
                                                {meta.duePrefix} {formatShortReadableDate(meta.dueDateIso)}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                            {alert.meter.meter_name}
                                        </span>
                                        <span className="text-base font-black text-slate-900 dark:text-white tabular-nums shrink-0">
                                            ₹{amount.toLocaleString('en-IN')}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-dark-border text-[11px]">
                                        <span className="text-slate-500 dark:text-dark-muted font-medium truncate">
                                            {alert.meter.provider} · #{alert.meter.consumer_number}
                                        </span>
                                        {alert.kind === 'UNPAID_BILL' ? (
                                            <button
                                                type="button"
                                                disabled={busyKey === payKey}
                                                onClick={() => void runAction(payKey, () => onMarkPaid(alert.meter))}
                                                className="h-7 px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                                            >
                                                <CheckCircle2 className="size-3" aria-hidden />
                                                <span>{busyKey === payKey ? '...' : 'Mark Paid'}</span>
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => onLogNewBill(alert.meter)}
                                                className="h-7 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                                            >
                                                <PlusCircle className="size-3" aria-hidden />
                                                <span>Log Bill</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
};
