import { addDays, startOfDay, getISOWeek, format } from 'date-fns';

// Reference Date: Jan 5, 2026 (Start of a period)
const REFERENCE_START_DATE = new Date('2026-01-05T00:00:00');
const PERIOD_LENGTH_DAYS = 14;

export interface PeriodWindow {
    start: Date;
    end: Date;
    label: string; // "Week X-Y"
    id: string; // unique key based on date
    index: number; // offset from current
}

// Get a specific period by index offset (0 = current, -1 = prev, 1 = next)
export const getPeriodByIndex = (offset: number): PeriodWindow => {
    const now = startOfDay(new Date());

    // Calculate current cycle start
    const diffTime = now.getTime() - REFERENCE_START_DATE.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const cyclesPassed = Math.floor(diffDays / PERIOD_LENGTH_DAYS);

    // Target Cycle
    const targetCycleIndex = cyclesPassed + offset;
    const start = addDays(REFERENCE_START_DATE, targetCycleIndex * PERIOD_LENGTH_DAYS);
    const end = addDays(start, PERIOD_LENGTH_DAYS - 1);

    // Week Numbers
    const startWeek = getISOWeek(start);
    const endWeek = getISOWeek(end);

    return {
        start,
        end,
        label: `Week ${startWeek}–${endWeek}`,
        id: `period-${targetCycleIndex}`,
        index: offset
    };
};

export const getBiWeeklyPeriods = (): PeriodWindow[] => {
    // Generate Current, Next, and last 3 Previous for compatibility
    return [
        getPeriodByIndex(0),
        getPeriodByIndex(1),
        getPeriodByIndex(-1),
        getPeriodByIndex(-2),
        getPeriodByIndex(-3)
    ];
};

export const formatDateRange = (start: Date, end: Date) => {
    return `${format(start, 'dd.MM.yy')} → ${format(end, 'dd.MM.yy')}`;
};
