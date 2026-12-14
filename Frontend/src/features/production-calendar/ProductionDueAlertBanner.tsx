import React from 'react';
import { ArrowDownRight, Bell, X } from 'lucide-react';
import { cx } from '@/utils/cx';
import { formatShortDate } from './productionCalendarUtils';
import type {
    OrderCountdownInfo,
    OrderWithCountdown,
    ProductionOrder,
} from './productionCalendar.types';

const DUE_ALERT_PILL_CLASS =
    'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';

function formatCountdownPillLabel(countdown: OrderCountdownInfo): string {
    if (countdown.urgency === 'OVERDUE') {
        return `${countdown.paddedCountdown}d late`;
    }
    if (countdown.urgency === 'DUE_TODAY') {
        return 'Due Today';
    }
    return `${countdown.paddedCountdown}d`;
}

interface ProductionDueAlertBannerProps {
    items: OrderWithCountdown[];
    variant?: 'hero' | 'section';
    onSelectOrder: (order: ProductionOrder) => void;
    onJumpToCalendar?: () => void;
    onDismiss?: () => void;
}

/**
 * Shared Production Order Due Alerts strip rendered beneath the Dashboard greeting header
 * (dismissible for 1 hour) and inline inside ProductionCalendarWidget.
 */
export const ProductionDueAlertBanner: React.FC<ProductionDueAlertBannerProps> = ({
    items,
    variant = 'hero',
    onSelectOrder,
    onJumpToCalendar,
    onDismiss,
}) => {
    if (items.length === 0) return null;

    const isHero = variant === 'hero';

    const containerClass =
        'border-red-500/50 bg-red-50/95 dark:bg-red-950/35 text-red-950 dark:text-red-100';
    const titleColorClass = 'text-red-700 dark:text-red-300';
    const badgeClass = 'bg-red-600 text-white';

    return (
        <section
            role="alert"
            aria-label={isHero ? 'Top Production Due Alerts' : 'Production Calendar Due Alerts'}
            className={cx(
                'border transition-colors',
                containerClass,
                isHero ? 'mb-5 rounded-2xl px-4 py-3 shadow-xs' : 'mb-3 rounded-xl px-3 py-1.5',
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <span
                        className={cx(
                            'inline-flex items-center gap-1.5 text-xs font-bold shrink-0',
                            titleColorClass,
                        )}
                    >
                        <Bell className="size-3.5 shrink-0" aria-hidden />
                        <span>Due Alerts:</span>
                        {isHero && (
                            <span
                                className={cx(
                                    'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums',
                                    badgeClass,
                                )}
                            >
                                {items.length}
                            </span>
                        )}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {items.map(({ order, countdown }) => (
                            <button
                                key={order._id}
                                type="button"
                                onClick={() => onSelectOrder(order)}
                                className={cx(
                                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-transform hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500',
                                    DUE_ALERT_PILL_CLASS,
                                )}
                                title={`Open ${order.customer_name} (due ${formatShortDate(order.expected_completion_date)})`}
                            >
                                <span className="font-mono font-bold tabular-nums">
                                    {formatCountdownPillLabel(countdown)}
                                </span>
                                <span className="text-slate-400 dark:text-slate-500">·</span>
                                <span
                                    className={cx(
                                        'truncate',
                                        isHero ? 'max-w-[200px] sm:max-w-[260px]' : 'max-w-[150px]',
                                    )}
                                >
                                    {order.customer_name}
                                </span>
                                {isHero && (
                                    <span className="hidden md:inline text-[11px] font-medium opacity-75 tabular-nums">
                                        ({formatShortDate(order.expected_completion_date)})
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {isHero && (onJumpToCalendar || onDismiss) && (
                    <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                        {onJumpToCalendar && (
                            <button
                                type="button"
                                onClick={onJumpToCalendar}
                                className="inline-flex items-center gap-1 rounded-xl border border-current/20 bg-white/80 dark:bg-dark-card/80 px-2.5 py-1.5 text-xs font-bold hover:bg-white dark:hover:bg-dark-card transition-colors"
                            >
                                <ArrowDownRight className="size-3.5" aria-hidden />
                                <span>Calendar</span>
                            </button>
                        )}
                        {onDismiss && (
                            <button
                                type="button"
                                onClick={onDismiss}
                                aria-label="Close due alerts banner for 1 hour"
                                title="Close for 1 hour"
                                className="inline-flex size-7 items-center justify-center rounded-xl border border-current/20 bg-white/80 dark:bg-dark-card/80 hover:bg-white dark:hover:bg-dark-card transition-colors"
                            >
                                <X className="size-3.5" aria-hidden />
                            </button>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
};
