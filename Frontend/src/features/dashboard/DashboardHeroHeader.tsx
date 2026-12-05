import React, { useEffect, useState } from 'react';
import { Icons } from '../../components/Icons';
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
 * larger "Sat, 05 Dec 2026" date chip, and animated live local weather.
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

    const formattedDate = today.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });

    return (
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 px-1 sm:px-2 pt-2 pb-7">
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

            {/* Larger Date Chip + Animated Live Weather */}
            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end shrink-0">
                {weather && (
                    <div
                        className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-2xs"
                        title={`${weather.conditionLabel} in ${weather.locationLabel}`}
                    >
                        <WeatherAnimatedIcon kind={weather.iconKind} className="w-6 h-6 shrink-0" />
                        <div className="flex items-baseline gap-1.5 leading-none">
                            <span className="font-['Outfit',sans-serif] text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                                {weather.temperatureC}°C
                            </span>
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                {weather.conditionLabel}
                            </span>
                        </div>
                    </div>
                )}

                <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-2xs text-sm font-bold text-slate-800 dark:text-slate-100">
                    <Icons.Calendar className="w-4 h-4 text-[#1C47C5] dark:text-blue-400 shrink-0" />
                    <span className="tabular-nums">{formattedDate}</span>
                </div>
            </div>
        </header>
    );
};
