import React, { useState } from 'react';
import {
    AlertTriangle,
    ArrowDownRight,
    CheckCircle2,
    PlusCircle,
    RotateCcw,
    Zap,
} from 'lucide-react';
import type { ElectricityComplianceAlert, IElectricityMeter } from './electricity.service';

interface ElectricityHeroAlertBannerProps {
    alerts: ElectricityComplianceAlert[];
    variant?: 'hero' | 'section';
    onMarkPaid: (meter: IElectricityMeter) => Promise<void> | void;
    onMarkUnpaid: (meter: IElectricityMeter) => Promise<void> | void;
    onLogNewBill: (meter: IElectricityMeter) => void;
    onJumpToSection?: () => void;
}

/**
 * Prominent electricity bill alert banner reused beneath the Dashboard "Good Morning" hero
 * header (variant="hero") and inside the Electricity Bills widget pane (variant="section").
 */
export const ElectricityHeroAlertBanner: React.FC<ElectricityHeroAlertBannerProps> = ({
    alerts,
    variant = 'hero',
    onMarkPaid,
    onMarkUnpaid,
    onLogNewBill,
    onJumpToSection,
}) => {
    const [busyKey, setBusyKey] = useState<string | null>(null);

    if (alerts.length === 0) return null;

    const hasCritical = alerts.some((a) => a.severity === 'CRITICAL');
    const isHero = variant === 'hero';

    const runAction = async (key: string, fn: () => Promise<void> | void) => {
        setBusyKey(key);
        try {
            await fn();
        } finally {
            setBusyKey(null);
        }
    };

    const containerTheme = hasCritical
        ? 'border-red-500/50 bg-red-50 dark:bg-red-950/35 text-red-950 dark:text-red-100 shadow-sm shadow-red-500/10'
        : 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 shadow-sm shadow-amber-500/10';

    const iconWrapTheme = hasCritical
        ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
        : 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30';

    return (
        <section
            role="alert"
            aria-label="Electricity Bill Alerts"
            className={`rounded-2xl border-2 transition-all ${containerTheme} ${
                isHero ? 'mb-6 p-4 sm:p-5' : 'mb-3 p-3'
            }`}
        >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className={`rounded-xl flex items-center justify-center shrink-0 ${iconWrapTheme} ${
                            isHero ? 'w-11 h-11' : 'w-8 h-8'
                        }`}
                    >
                        {hasCritical ? (
                            <AlertTriangle className={isHero ? 'w-6 h-6 animate-pulse' : 'w-4 h-4 animate-pulse'} />
                        ) : (
                            <Zap className={isHero ? 'w-6 h-6' : 'w-4 h-4'} />
                        )}
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2
                                className={`font-black tracking-tight ${
                                    isHero ? 'text-base sm:text-xl' : 'text-sm'
                                }`}
                            >
                                {hasCritical
                                    ? `Electricity Bill Alert (${alerts.length} ${alerts.length === 1 ? 'Meter' : 'Meters'})`
                                    : `Upcoming Electricity Bill (${alerts.length})`}
                            </h2>
                            <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    hasCritical
                                        ? 'bg-red-600 text-white'
                                        : 'bg-amber-500 text-slate-950'
                                }`}
                            >
                                {hasCritical ? 'Action Required' : 'Due Soon'}
                            </span>
                        </div>
                        {isHero && (
                            <p className="text-xs sm:text-sm font-medium opacity-85 mt-0.5">
                                Resolve unpaid or past-cycle electricity bills directly below to avoid late charges.
                            </p>
                        )}
                    </div>
                </div>

                {isHero && onJumpToSection && (
                    <button
                        type="button"
                        onClick={onJumpToSection}
                        className="px-3 py-1.5 rounded-xl border border-current/25 bg-white/80 dark:bg-dark-card/80 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-dark-card transition-colors shrink-0"
                    >
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        View Electricity Section
                    </button>
                )}
            </div>

            <div className="space-y-2">
                {alerts.map((alert) => {
                    const isCritical = alert.severity === 'CRITICAL';
                    const payKey = `${alert.id}-pay`;
                    const unpayKey = `${alert.id}-unpay`;

                    return (
                        <div
                            key={alert.id}
                            className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white/90 dark:bg-dark-card/90 ${
                                isCritical
                                    ? 'border-red-300/80 dark:border-red-800/60'
                                    : 'border-amber-300/80 dark:border-amber-800/60'
                            }`}
                        >
                            <div className="flex items-start gap-2.5 min-w-0">
                                <Zap
                                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                                        isCritical ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                                    }`}
                                />
                                <div className="min-w-0">
                                    <p
                                        className={`font-bold leading-snug ${
                                            isHero ? 'text-sm' : 'text-xs'
                                        } text-slate-900 dark:text-white`}
                                    >
                                        {alert.message}
                                    </p>
                                    <p className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                        Consumer #{alert.meter.consumer_number}
                                        {alert.meter.current_bill?.due_date
                                            ? ` · Last due: ${alert.meter.current_bill.due_date}`
                                            : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {alert.kind === 'UNPAID_BILL' ? (
                                    <button
                                        type="button"
                                        disabled={busyKey === payKey}
                                        onClick={() => void runAction(payKey, () => onMarkPaid(alert.meter))}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                                            isCritical
                                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                        }`}
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        {busyKey === payKey ? 'Saving...' : 'Mark Paid'}
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            disabled={busyKey === unpayKey}
                                            onClick={() =>
                                                void runAction(unpayKey, () => onMarkUnpaid(alert.meter))
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 text-xs font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                            title="If this bill is still unpaid, revert its Paid status"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            {busyKey === unpayKey ? '...' : 'Mark Unpaid'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onLogNewBill(alert.meter)}
                                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1 transition-colors"
                                        >
                                            <PlusCircle className="w-3.5 h-3.5" />
                                            Log New Bill
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};
