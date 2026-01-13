import { addDays, startOfDay, isBefore, isAfter, isWithinInterval, parseISO, format } from 'date-fns';

// Reference Date: Jan 5, 2026 (Start of a period)
const REFERENCE_START_DATE = new Date('2026-01-05T00:00:00');
const PERIOD_LENGTH_DAYS = 14;

export interface PeriodWindow {
    start: Date;
    end: Date;
    label: 'Current' | 'Next' | 'Previous';
    id: string; // unique key based on date
}

export const getBiWeeklyPeriods = (baseDate: Date = new Date()): PeriodWindow[] => {
    const windows: PeriodWindow[] = [];
    const now = startOfDay(baseDate);

    // 1. Find the "Current" cycle start date
    // Calculate difference in days from reference
    const diffTime = now.getTime() - REFERENCE_START_DATE.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    const cyclesPassed = Math.floor(diffDays / PERIOD_LENGTH_DAYS);
    const currentCycleStart = addDays(REFERENCE_START_DATE, cyclesPassed * PERIOD_LENGTH_DAYS);

    // Generate Current
    windows.push({
        start: currentCycleStart,
        end: addDays(currentCycleStart, PERIOD_LENGTH_DAYS - 1),
        label: 'Current',
        id: 'current'
    });

    // Generate Next (1 period)
    const nextStart = addDays(currentCycleStart, PERIOD_LENGTH_DAYS);
    windows.push({
        start: nextStart,
        end: addDays(nextStart, PERIOD_LENGTH_DAYS - 1),
        label: 'Next',
        id: 'next'
    });

    // Generate Previous (e.g., last 3 periods for display)
    for (let i = 1; i <= 3; i++) {
        const prevStart = addDays(currentCycleStart, -1 * i * PERIOD_LENGTH_DAYS);
        windows.push({
            start: prevStart,
            end: addDays(prevStart, PERIOD_LENGTH_DAYS - 1),
            label: 'Previous',
            id: `prev-${i}`
        });
    }

    // Sort: Next -> Current -> Previous (descending logic for UI? Or Next top?)
    // User said: "Current... Next... Previous". 
    // Usually lists go Top-Down: Next (Future), Current (Now), Previous (Past).
    // Or Current first. 
    // Requirement: "Below the current period, display payroll grouped by: Current wait... 
    // "Current Period (Header)... Below... grouped by Current, Next, Previous"

    // Let's sort chronologically descending (Future -> Past) or just specific order requested.
    // Order: Current, Next, Previous.

    // We will return them and let UI sort.
    return windows;
};

export const formatDateRange = (start: Date, end: Date) => {
    return `${format(start, 'dd.MM.yy')} → ${format(end, 'dd.MM.yy')}`;
};
