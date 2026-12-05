import React, { useEffect, useState } from 'react';
import { WeatherAnimatedIcon } from './WeatherAnimatedIcon';
import { WeatherSnapshot, fetchLocalWeather, readCachedWeather } from './weather.service';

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
 * Transparent editorial greeting header with large display typography,
 * a stacked oversized day-numeral date block, and live animated weather underneath.
 */
export const DashboardHeroHeader: React.FC<DashboardHeroHeaderProps> = ({
    firstName,
    today
}) => {
    const { headline, message } = resolveTimeGreetingContent(today.getHours());
    const displayName = resolveGreetingName(firstName);
    const [weather, setWeather] = useState<WeatherSnapshot | null>(() => readCachedWeather());

    useEffect(() => {
        let mounted = true;
        fetchLocalWeather().then((snapshot) => {
            if (mounted && snapshot) {
                setWeather(snapshot);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const dayNumber = String(today.getDate()).padStart(2, '0');
    const weekdayLabel = today.toLocaleDateString('en-IN', { weekday: 'long' });
    const monthYearLabel = today.toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric'
    });

    return (
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-1 sm:px-2 pt-2 pb-7">
            <div className="min-w-0">
                <h1 className="font-['Plus_Jakarta_Sans','Outfit',sans-serif] text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.04] text-slate-900 dark:text-white">
                    {headline}
                    {displayName ? `, ${displayName}` : ''}
                    <span className="text-[#1C47C5] dark:text-blue-400">.</span>
                </h1>

                <p className="mt-2.5 text-base sm:text-lg font-medium text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    {message}
                </p>
            </div>

            {/* Unified Two-Tier Right Panel: Oversized Day Date on Top + Today's Weather Underneath */}
            <div className="self-start lg:self-auto shrink-0 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-2xs overflow-hidden min-w-[184px]">
                <div className="px-4 py-2.5 flex items-center gap-3">
                    <span className="font-['Outfit',sans-serif] text-4xl font-extrabold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">
                        {dayNumber}
                    </span>
                    <div className="h-8 w-px bg-slate-200 dark:bg-dark-border shrink-0" />
                    <div className="leading-tight">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#1C47C5] dark:text-blue-400">
                            {weekdayLabel}
                        </div>
                        <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                            {monthYearLabel}
                        </div>
                    </div>
                </div>

                {weather && (
                    <div
                        className="border-t border-slate-100 dark:border-dark-border bg-slate-50/75 dark:bg-dark-bg/65 px-4 py-2 flex items-center justify-between gap-3"
                        title={`${weather.conditionLabel} in ${weather.locationLabel}`}
                    >
                        <div className="flex items-center gap-2 min-w-0">
                            <WeatherAnimatedIcon
                                kind={weather.iconKind}
                                className="w-5 h-5 shrink-0"
                            />
                            <span className="font-['Outfit',sans-serif] text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                                {weather.temperatureC}°C
                            </span>
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                                {weather.conditionLabel}
                            </span>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                            Madhi
                        </span>
                    </div>
                )}
            </div>
        </header>
    );
};
