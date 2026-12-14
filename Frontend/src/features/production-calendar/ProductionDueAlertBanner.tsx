import React from 'react';
import { ArrowRight, ArrowUpRight, BellRing, X } from 'lucide-react';
import { cx } from '@/utils/cx';
import { formatDisplayDate, formatShortDate } from './productionCalendarUtils';
import type {
    OrderCountdownInfo,
    OrderWithCountdown,
    ProductionOrder,
} from './productionCalendar.types';

const SECTION_PILL_CLASS =
    'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';

function getCountdownParts(countdown: OrderCountdownInfo): { primary: string; secondary: string } {
    if (countdown.urgency === 'OVERDUE') {
        return { primary: countdown.paddedCountdown, secondary: 'LATE' };
    }
    if (countdown.urgency === 'DUE_TODAY') {
        return { primary: 'DUE', secondary: 'TODAY' };
    }
    return { primary: countdown.paddedCountdown, secondary: 'LEFT' };
}

function getUrgencyBadgeLabel(countdown: OrderCountdownInfo): string {
    const { primary, secondary } = getCountdownParts(countdown);
    return `${primary} ${secondary}`;
}

function formatOrderSubline(order: ProductionOrder, fallback: string): string {
    const details = [order.location?.trim(), order.notes?.trim()].filter(Boolean);
    return details.length > 0 ? details.join(' · ') : fallback;
}

function buildUrgencySummaryLabel(items: OrderWithCountdown[]): string {
    let overdue = 0;
    let dueToday = 0;
    let upcoming = 0;

    for (const { countdown } of items) {
        if (countdown.urgency === 'OVERDUE') overdue += 1;
        else if (countdown.urgency === 'DUE_TODAY') dueToday += 1;
        else upcoming += 1;
    }

    const parts: string[] = [];
    if (overdue > 0) parts.push(`${overdue} Overdue`);
    if (dueToday > 0) parts.push(`${dueToday} Due Today`);
    if (upcoming > 0) parts.push(`${upcoming} Due Soon`);
    return parts.join(' · ') || `${items.length} Active`;
}

interface HeroControlsProps {
    onJumpToCalendar?: () => void;
    onDismiss?: () => void;
}

const HeroControls: React.FC<HeroControlsProps> = ({ onJumpToCalendar, onDismiss }) => {
    if (!onJumpToCalendar && !onDismiss) return null;

    return (
        <div className="flex items-center gap-2 shrink-0">
            {onJumpToCalendar && (
                <button
                    type="button"
                    onClick={onJumpToCalendar}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-800/80 bg-white/95 dark:bg-dark-card/90 hover:bg-red-50 dark:hover:bg-dark-hover px-3 text-xs font-bold text-red-800 dark:text-red-200 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                    <ArrowUpRight className="size-3.5" aria-hidden />
                    <span>Calendar</span>
                </button>
            )}
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Close due alerts banner for 1 hour"
                    title="Close for 1 hour"
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-red-200 dark:border-red-800/80 bg-white/95 dark:bg-dark-card/90 hover:bg-red-50 dark:hover:bg-dark-hover text-red-700 dark:text-red-200 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                    <X className="size-4" aria-hidden />
                </button>
            )}
        </div>
    );
};

interface ProductionDueAlertBannerProps {
    items: OrderWithCountdown[];
    variant?: 'hero' | 'section';
    onSelectOrder: (order: ProductionOrder) => void;
    onJumpToCalendar?: () => void;
    onDismiss?: () => void;
}

/**
 * Shared Production Order Due Alerts banner:
 * - `variant="hero"`: Prominent adaptive Dashboard alert banner under the greeting (dismissible for 1 hr).
 * - `variant="section"`: Compact inline reminder strip inside ProductionCalendarWidget.
 */
export const ProductionDueAlertBanner: React.FC<ProductionDueAlertBannerProps> = ({
    items,
    variant = 'hero',
    onSelectOrder,
    onJumpToCalendar,
    onDismiss,
}) => {
    if (items.length === 0) return null;

    if (variant === 'section') {
        return (
            <section
                role="alert"
                aria-label="Production Calendar Due Alerts"
                className="mb-3 rounded-xl border border-red-500/50 bg-red-50/95 dark:bg-red-950/35 px-3 py-1.5 text-red-950 dark:text-red-100 transition-colors"
            >
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300 shrink-0">
                        <BellRing className="size-3.5 shrink-0" aria-hidden />
                        <span>Due Alerts:</span>
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {items.map(({ order, countdown }) => (
                            <button
                                key={order._id}
                                type="button"
                                onClick={() => onSelectOrder(order)}
                                className={cx(
                                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-transform hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500',
                                    SECTION_PILL_CLASS,
                                )}
                                title={`Open ${order.customer_name} (due ${formatShortDate(order.expected_completion_date)})`}
                            >
                                <span className="font-mono font-bold tabular-nums">
                                    {getUrgencyBadgeLabel(countdown)}
                                </span>
                                <span className="text-slate-400 dark:text-slate-500">·</span>
                                <span className="max-w-[160px] truncate">{order.customer_name}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </section>
        );
    }

    const isSingle = items.length === 1;
    const singleItem = items[0];
    const singleParts = getCountdownParts(singleItem.countdown);

    return (
        <section
            role="alert"
            aria-label="Top Production Due Alerts"
            className="mb-6 rounded-2xl border border-red-300/85 dark:border-red-800/75 bg-gradient-to-br from-red-50 via-rose-50/80 to-white dark:from-red-950/70 dark:via-red-950/40 dark:to-dark-card p-4 sm:p-5 shadow-sm shadow-red-500/10 transition-colors"
        >
            {isSingle ? (
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-red-600 text-white shadow-sm shadow-red-600/30 flex flex-col items-center justify-center shrink-0">
                            <span
                                className={cx(
                                    'font-black leading-none font-mono tabular-nums tracking-tight',
                                    singleItem.countdown.urgency === 'DUE_TODAY'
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
                                    <BellRing className="size-3.5 shrink-0" aria-hidden />
                                    Due Alert
                                </span>
                                <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white tabular-nums">
                                    1 Active
                                </span>
                                <span className="text-xs font-semibold text-red-700/85 dark:text-red-300/85 tabular-nums">
                                    Due {formatDisplayDate(singleItem.order.expected_completion_date)}
                                </span>
                            </div>

                            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                                {singleItem.order.customer_name}
                            </h2>

                            <p className="text-xs text-slate-600 dark:text-red-100/75 truncate">
                                {formatOrderSubline(
                                    singleItem.order,
                                    'Production order requires attention · Closes for 1 hour if dismissed',
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => onSelectOrder(singleItem.order)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 px-4 text-xs font-bold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                        >
                            <span>Open Order</span>
                            <ArrowRight className="size-3.5" aria-hidden />
                        </button>
                        <HeroControls onJumpToCalendar={onJumpToCalendar} onDismiss={onDismiss} />
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-red-600 text-white shadow-sm shadow-red-600/25 flex items-center justify-center shrink-0">
                                <BellRing className="size-5" aria-hidden />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                                            Due Alerts ({items.length})
                                        </h2>
                                        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white tabular-nums">
                                            {buildUrgencySummaryLabel(items)}
                                        </span>
                                    </div>
                                    <div className="hidden sm:block">
                                        <HeroControls
                                            onJumpToCalendar={onJumpToCalendar}
                                            onDismiss={onDismiss}
                                        />
                                    </div>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-red-100/75">
                                    Click any order card to inspect details in Production Calendar · Closes for 1 hour if dismissed
                                </p>
                                <div className="pt-1 sm:hidden">
                                    <HeroControls
                                        onJumpToCalendar={onJumpToCalendar}
                                        onDismiss={onDismiss}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div
                        className={cx(
                            'grid grid-cols-1 gap-3',
                            items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3',
                        )}
                    >
                        {items.map(({ order, countdown }) => {
                            const isUrgentSolid =
                                countdown.urgency === 'OVERDUE' || countdown.urgency === 'DUE_TODAY';

                            return (
                                <button
                                    key={order._id}
                                    type="button"
                                    onClick={() => onSelectOrder(order)}
                                    className="group text-left rounded-xl border border-red-200/90 dark:border-red-900/70 bg-white/95 dark:bg-dark-card/90 hover:border-red-400 dark:hover:border-red-500 hover:shadow-md p-3.5 transition-all flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        {(() => {
                                            const parts = getCountdownParts(countdown);
                                            return (
                                                <span
                                                    className={cx(
                                                        'inline-flex items-baseline gap-0.5 rounded-lg px-2.5 py-1 font-mono tabular-nums',
                                                        isUrgentSolid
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
                                            );
                                        })()}
                                        <span className="text-xs font-semibold text-red-700/85 dark:text-red-300/85 tabular-nums">
                                            Due {formatShortDate(order.expected_completion_date)}
                                        </span>
                                    </div>

                                    <div className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-red-700 dark:group-hover:text-red-300 transition-colors truncate">
                                        {order.customer_name}
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-dark-border text-[11px]">
                                        <span className="text-slate-500 dark:text-dark-muted font-medium truncate">
                                            {formatOrderSubline(order, 'Production deadline active')}
                                        </span>
                                        <span className="inline-flex items-center gap-1 font-bold text-red-700 dark:text-red-300 shrink-0 group-hover:translate-x-0.5 transition-transform">
                                            <span>Open</span>
                                            <ArrowRight className="size-3" aria-hidden />
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
};
