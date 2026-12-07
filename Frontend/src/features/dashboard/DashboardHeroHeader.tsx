import React, { useEffect, useState } from 'react';
import { WeatherAnimatedIcon } from './WeatherAnimatedIcon';
import { WeatherSnapshot, fetchLocalWeather, readCachedWeather } from './weather.service';

interface DashboardHeroHeaderProps {
    firstName?: string;
    today: Date;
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
 * Returns a concise time-of-day greeting headline.
 */
function resolveTimeGreetingHeadline(hour: number): string {
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
}

/**
 * Clean single-row dashboard hero header displaying the time-of-day greeting
 * on the left and a unified Date + Madhi live weather capsule on the right.
 */
export const DashboardHeroHeader: React.FC<DashboardHeroHeaderProps> = ({
    firstName,
    today
}) => {
    const headline = resolveTimeGreetingHeadline(today.getHours());
    const displayName = resolveGreetingName(firstName);
    const [weather, setWeather] = useState<WeatherSnapshot | null>(() => readCachedWeather());

    useEffect(() => {
        let mounted = true;
        const refreshWeather = () => {
            fetchLocalWeather().then((snapshot) => {
                if (mounted && snapshot) {
                    setWeather(snapshot);
                }
            });
        };

        refreshWeather();

        const intervalId = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                refreshWeather();
            }
        }, 5 * 60 * 1000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                refreshWeather();
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            mounted = false;
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    const dayNumber = String(today.getDate()).padStart(2, '0');
    const weekdayLabel = today.toLocaleDateString('en-IN', { weekday: 'long' });
    const monthYearLabel = today.toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric'
    });

    return (
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1 sm:px-2 pt-2 pb-6">
            <h1 className="font-['Plus_Jakarta_Sans','Outfit',sans-serif] text-3xl lg:text-[44px] xl:text-[50px] font-extrabold tracking-tight leading-none text-slate-900 dark:text-white min-w-0">
                {headline}
                {displayName ? `, ${displayName}` : ''}
                <span className="text-[#1C47C5] dark:text-blue-400">.</span>
            </h1>

            {/* Unified Horizontal Right Capsule: Date | Live Weather */}
            <div className="self-start sm:self-auto shrink-0 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-2xs px-4 py-2.5 flex items-center gap-4">
                <div className="flex items-center gap-2.5">
                    <span className="font-['Outfit',sans-serif] text-3xl sm:text-4xl font-extrabold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">
                        {dayNumber}
                    </span>
                    <div className="leading-tight">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#1C47C5] dark:text-blue-400">
                            {weekdayLabel}
                        </div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted mt-0.5 tabular-nums whitespace-nowrap">
                            {monthYearLabel}
                        </div>
                    </div>
                </div>

                {weather && (
                    <>
                        <div className="h-9 w-px bg-slate-200 dark:bg-dark-border shrink-0" />

                        <div
                            className="flex items-center gap-2.5 shrink-0"
                            title={`${weather.conditionLabel} in ${weather.locationLabel}`}
                        >
                            <WeatherAnimatedIcon
                                kind={weather.iconKind}
                                className="w-6 h-6 shrink-0"
                            />
                            <div className="leading-tight">
                                <div className="font-['Outfit',sans-serif] text-base font-extrabold leading-none text-slate-900 dark:text-white tabular-nums">
                                    {weather.temperatureC}°C
                                </div>
                                <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted mt-0.5 whitespace-nowrap">
                                    {weather.conditionLabel} · Madhi
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </header>
    );
};
