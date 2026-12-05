import React from 'react';
import { Icons } from '../../components/Icons';

interface DashboardHeroHeaderProps {
    firstName?: string;
    today: Date;
}

interface GreetingContent {
    headline: string;
    message: string;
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
 * Returns a time-of-day greeting headline and warm contextual message.
 */
function resolveTimeGreetingContent(hour: number): GreetingContent {
    if (hour < 12) {
        return {
            headline: 'Good Morning',
            message: 'Fresh start to the day — wishing the team a smooth, productive shift.'
        };
    }
    if (hour < 17) {
        return {
            headline: 'Good Afternoon',
            message: 'Hope the day is running smoothly — keep up the steady momentum.'
        };
    }
    return {
        headline: 'Good Evening',
        message: 'Great work today — wrapping things up strong.'
    };
}

/**
 * Transparent editorial greeting header for the Dashboard with high-impact display typography.
 */
export const DashboardHeroHeader: React.FC<DashboardHeroHeaderProps> = ({
    firstName,
    today
}) => {
    const { headline, message } = resolveTimeGreetingContent(today.getHours());
    const displayName = resolveGreetingName(firstName);

    const formattedDate = today.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });

    return (
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-1 sm:px-2 pt-2 pb-7">
            <div className="min-w-0">
                <h1 className="font-['Plus_Jakarta_Sans','Outfit',sans-serif] text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
                    {headline}
                    {displayName ? `, ${displayName}` : ''}
                    <span className="text-[#1C47C5] dark:text-blue-400">.</span>
                </h1>

                <p className="mt-2 text-sm sm:text-base font-medium text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {message}
                </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-2xs text-xs font-bold text-slate-700 dark:text-slate-200 self-start sm:self-end shrink-0">
                <Icons.Calendar className="w-4 h-4 text-[#1C47C5] dark:text-blue-400 shrink-0" />
                <span className="tabular-nums">{formattedDate}</span>
            </div>
        </header>
    );
};
