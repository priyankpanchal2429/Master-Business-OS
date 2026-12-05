import React from 'react';
import { Icons } from '../../components/Icons';

interface DashboardHeroHeaderProps {
    firstName?: string;
    today: Date;
    presentCount: number;
    totalEmployees: number;
    daysUntilPayday: number;
    nextHolidayName?: string;
    daysUntilHoliday?: number;
    isRefreshing?: boolean;
    onRefresh?: () => void;
}

/**
 * Resolves a human-friendly display name while avoiding generic or blank placeholders.
 */
function resolveGreetingName(firstName?: string): string | null {
    const trimmed = (firstName || '').trim();
    if (!trimmed || trimmed.toLowerCase() === 'user') return null;
    return trimmed;
}

/**
 * Returns a time-of-day greeting for the local clock hour.
 */
function resolveTimeGreeting(hour: number): string {
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
}

/**
 * Compact operations command header for the main Dashboard, adhering to UI/UX Pro Max
 * Data-Dense App Shell hierarchy, crisp >= 4.5:1 light/dark contrast, and consistent card framing.
 */
export const DashboardHeroHeader: React.FC<DashboardHeroHeaderProps> = ({
    firstName,
    today,
    presentCount,
    totalEmployees,
    daysUntilPayday,
    nextHolidayName,
    daysUntilHoliday,
    isRefreshing = false,
    onRefresh
}) => {
    const greeting = resolveTimeGreeting(today.getHours());
    const displayName = resolveGreetingName(firstName);

    const paydaySummary =
        daysUntilPayday === 0
            ? 'Payday is today'
            : daysUntilPayday === 1
            ? 'Payday tomorrow'
            : `Payday in ${daysUntilPayday} days`;

    const holidaySummary =
        nextHolidayName && typeof daysUntilHoliday === 'number' && daysUntilHoliday <= 14
            ? daysUntilHoliday === 0
                ? `${nextHolidayName} today`
                : daysUntilHoliday === 1
                ? `${nextHolidayName} tomorrow`
                : `${nextHolidayName} in ${daysUntilHoliday}d`
            : null;

    const formattedDate = today.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });

    const attendanceRatio =
        totalEmployees > 0 ? Math.round((presentCount / totalEmployees) * 100) : null;
    const isStrongAttendance = attendanceRatio === null || attendanceRatio >= 75;

    return (
        <header className="relative overflow-hidden bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-border px-5 py-4 sm:px-6 sm:py-5 mb-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
            {/* Subtle ambient corner highlight */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-blue-500/[0.05] dark:bg-blue-400/[0.07] blur-2xl"
            />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 mb-1.5">
                        <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                        />
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                            Rajesh Engineering · Operations
                        </span>
                    </div>

                    <h1 className="font-['Outfit',sans-serif] text-2xl sm:text-[32px] leading-[1.15] tracking-tight text-slate-900 dark:text-white">
                        <span className="font-normal text-slate-600 dark:text-slate-300">
                            {greeting}
                        </span>
                        {displayName && (
                            <>
                                <span className="font-normal text-slate-400 dark:text-slate-500">
                                    ,{' '}
                                </span>
                                <span className="font-extrabold text-slate-900 dark:text-white">
                                    {displayName}
                                </span>
                            </>
                        )}
                    </h1>

                    <p className="mt-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {totalEmployees > 0 && (
                            <>
                                <span>
                                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                        {presentCount}/{totalEmployees}
                                    </span>{' '}
                                    crew present today
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                    ·
                                </span>
                            </>
                        )}
                        <span>{paydaySummary}</span>
                        {holidaySummary && (
                            <>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                    ·
                                </span>
                                <span className="text-[#1C47C5] dark:text-blue-400 font-semibold">
                                    {holidaySummary}
                                </span>
                            </>
                        )}
                    </p>
                </div>

                {/* Live Operational Status Cluster */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {totalEmployees > 0 && (
                        <div
                            className={`inline-flex items-center gap-2 px-3 py-2 rounded-2xl border text-xs font-bold ${
                                isStrongAttendance
                                    ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                                    : 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                            }`}
                        >
                            <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full ${
                                    isStrongAttendance ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                            />
                            <span className="tabular-nums">
                                {presentCount}/{totalEmployees} Present
                            </span>
                        </div>
                    )}

                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-xs font-bold text-slate-700 dark:text-slate-200">
                        <Icons.Calendar className="w-4 h-4 text-[#1C47C5] dark:text-blue-400 shrink-0" />
                        <span className="tabular-nums">{formattedDate}</span>
                    </div>

                    {onRefresh && (
                        <button
                            type="button"
                            onClick={onRefresh}
                            disabled={isRefreshing}
                            title="Refresh dashboard stats"
                            aria-label="Refresh dashboard stats"
                            className="w-9 h-9 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C47C5] disabled:opacity-50"
                        >
                            <Icons.RefreshCw
                                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#1C47C5] dark:text-blue-400' : ''}`}
                            />
                        </button>
                    )}
                </div>
            </div>
        </header>
    );
};
