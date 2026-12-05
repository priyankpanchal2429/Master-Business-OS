import { getHolidayEntriesForDate } from '../payroll/holiday-utils';
import type {
    CalendarGridCell,
    DayHolidayInfo,
    FactoryHoliday,
    OrderCountdownInfo,
    OrderWithCountdown,
    ProductionCalendarSummary,
    ProductionOrder
} from './productionCalendar.types';

/**
 * Formats a Date object into local YYYY-MM-DD without UTC timezone drift.
 */
export function toLocalIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local midnight Date instance.
 */
export function parseLocalIsoDate(dateStr: string): Date {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
}

/**
 * Returns a new YYYY-MM-DD string shifted by deltaDays local calendar days.
 */
export function addDaysIso(dateStr: string, deltaDays: number): string {
    const date = parseLocalIsoDate(dateStr);
    date.setDate(date.getDate() + deltaDays);
    return toLocalIsoDate(date);
}

/**
 * Formats YYYY-MM-DD into compact Indian DD MMM YYYY (e.g. "14 Apr 2026").
 */
export function formatDisplayDate(dateStr: string): string {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
    const date = parseLocalIsoDate(dateStr);
    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

/**
 * Formats YYYY-MM-DD into compact DD MMM (e.g. "14 Apr").
 */
export function formatShortDate(dateStr: string): string {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
    const date = parseLocalIsoDate(dateStr);
    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short'
    });
}

/**
 * Indexes custom MongoDB factory holidays by YYYY-MM-DD date for O(1) lookup.
 */
export function buildCustomHolidayMap(holidays: FactoryHoliday[]): Map<string, FactoryHoliday> {
    const map = new Map<string, FactoryHoliday>();
    for (const holiday of holidays) {
        if (holiday?.date) {
            map.set(holiday.date, holiday);
        }
    }
    return map;
}

/**
 * Resolves Sundays, Indian national holidays, Gujarat public holidays, and custom factory holidays for a date.
 */
export function resolveDayHolidays(
    dateStr: string,
    customHolidayMap: Map<string, FactoryHoliday>
): DayHolidayInfo {
    const localDate = parseLocalIsoDate(dateStr);
    const isSunday = localDate.getDay() === 0;
    const statutoryHolidays = getHolidayEntriesForDate(dateStr);
    const nationalHoliday = statutoryHolidays.find((h) => h.category === 'national') || null;
    const gujaratHoliday = statutoryHolidays.find((h) => h.category === 'gujarat') || null;
    const customHoliday = customHolidayMap.get(dateStr) || null;

    const labels: string[] = [];
    for (const entry of statutoryHolidays) {
        if (!labels.includes(entry.name)) {
            labels.push(entry.name);
        }
    }
    if (customHoliday && !labels.includes(customHoliday.name)) {
        labels.push(customHoliday.name);
    }

    const isHoliday = statutoryHolidays.length > 0 || customHoliday !== null;

    return {
        dateStr,
        isSunday,
        statutoryHolidays,
        nationalHoliday,
        gujaratHoliday,
        customHoliday,
        isHoliday,
        isNonWorking: isSunday || isHoliday,
        labels
    };
}

/**
 * Counts working days strictly after `startExclusiveStr` up to and including `endInclusiveStr`,
 * excluding Sundays and all National/Gujarat/Custom factory holidays.
 */
function countWorkingDaysExclusiveStart(
    startExclusiveStr: string,
    endInclusiveStr: string,
    customHolidayMap: Map<string, FactoryHoliday>
): number {
    if (endInclusiveStr <= startExclusiveStr) return 0;

    let count = 0;
    const cursor = parseLocalIsoDate(startExclusiveStr);
    cursor.setDate(cursor.getDate() + 1);
    const endDate = parseLocalIsoDate(endInclusiveStr);

    while (cursor <= endDate) {
        const cursorStr = toLocalIsoDate(cursor);
        if (!resolveDayHolidays(cursorStr, customHolidayMap).isNonWorking) {
            count += 1;
        }
        cursor.setDate(cursor.getDate() + 1);
    }

    return count;
}

/**
 * Calculates signed working days remaining until expected_completion_date:
 * - > 0: working days remaining (skips Sundays & holidays)
 * -   0: due today
 * - < 0: overdue working days (at least -1 for any past due date)
 */
export function calculateWorkingDaysRemaining(
    todayStr: string,
    expectedDateStr: string,
    customHolidayMap: Map<string, FactoryHoliday>
): number {
    if (expectedDateStr === todayStr) {
        return 0;
    }

    if (expectedDateStr > todayStr) {
        return countWorkingDaysExclusiveStart(todayStr, expectedDateStr, customHolidayMap);
    }

    const missedWorkingDays = countWorkingDaysExclusiveStart(
        expectedDateStr,
        todayStr,
        customHolidayMap
    );
    return -Math.max(1, missedWorkingDays);
}

/**
 * Produces padded 2-digit countdown (`03`, `02`, `01`) and urgency metadata for an order.
 */
export function getOrderCountdown(
    order: ProductionOrder,
    todayStr: string,
    customHolidayMap: Map<string, FactoryHoliday>
): OrderCountdownInfo {
    if (order.status === 'COMPLETED') {
        return {
            workingDaysRemaining: 0,
            paddedCountdown: 'DONE',
            urgency: 'COMPLETED',
            badgeLabel: 'Completed'
        };
    }

    const remaining = calculateWorkingDaysRemaining(
        todayStr,
        order.expected_completion_date,
        customHolidayMap
    );

    if (remaining < 0) {
        const overduePadded = String(Math.abs(remaining)).padStart(2, '0');
        return {
            workingDaysRemaining: remaining,
            paddedCountdown: overduePadded,
            urgency: 'OVERDUE',
            badgeLabel: `${overduePadded}d Overdue`
        };
    }

    if (remaining === 0) {
        return {
            workingDaysRemaining: 0,
            paddedCountdown: '00',
            urgency: 'DUE_TODAY',
            badgeLabel: 'Due Today'
        };
    }

    const padded = String(remaining).padStart(2, '0');
    return {
        workingDaysRemaining: remaining,
        paddedCountdown: padded,
        urgency: remaining <= 3 ? 'APPROACHING' : 'SCHEDULED',
        badgeLabel: `${padded}d Left`
    };
}

/**
 * Checks whether a production order's active schedule span covers `dateStr`.
 */
export function orderCoversDate(order: ProductionOrder, dateStr: string): boolean {
    return order.start_date <= dateStr && dateStr <= order.expected_completion_date;
}

/**
 * Counts working days (inclusive of both start and end dates) across an order's full schedule.
 */
export function countOrderScheduledWorkingDays(
    order: ProductionOrder,
    customHolidayMap: Map<string, FactoryHoliday>
): number {
    if (order.expected_completion_date < order.start_date) return 0;
    let count = 0;
    const cursor = parseLocalIsoDate(order.start_date);
    const endDate = parseLocalIsoDate(order.expected_completion_date);

    while (cursor <= endDate) {
        if (!resolveDayHolidays(toLocalIsoDate(cursor), customHolidayMap).isNonWorking) {
            count += 1;
        }
        cursor.setDate(cursor.getDate() + 1);
    }
    return count;
}

/**
 * Computes summary counters, overdue alerts, approaching reminders, and sorted upcoming deadlines.
 */
export function computeProductionCalendarSummary(
    orders: ProductionOrder[],
    todayStr: string,
    customHolidayMap: Map<string, FactoryHoliday>
): ProductionCalendarSummary {
    const weekWindowEndStr = addDaysIso(todayStr, 6);

    const activeWithCountdown: OrderWithCountdown[] = [];
    let completedCount = 0;

    for (const order of orders) {
        if (order.status === 'COMPLETED') {
            completedCount += 1;
            continue;
        }
        activeWithCountdown.push({
            order,
            countdown: getOrderCountdown(order, todayStr, customHolidayMap)
        });
    }

    // Sort active orders chronologically by expected_completion_date, then start_date
    activeWithCountdown.sort((a, b) => {
        const dueCmp = a.order.expected_completion_date.localeCompare(b.order.expected_completion_date);
        if (dueCmp !== 0) return dueCmp;
        return a.order.start_date.localeCompare(b.order.start_date);
    });

    const overdueOrders = activeWithCountdown.filter((item) => item.countdown.urgency === 'OVERDUE');
    const dueTodayCount = activeWithCountdown.filter(
        (item) => item.countdown.urgency === 'DUE_TODAY'
    ).length;
    const approachingOrders = activeWithCountdown.filter(
        (item) =>
            item.countdown.urgency === 'DUE_TODAY' || item.countdown.urgency === 'APPROACHING'
    );
    const dueThisWeekCount = activeWithCountdown.filter(
        ({ order }) =>
            order.expected_completion_date >= todayStr &&
            order.expected_completion_date <= weekWindowEndStr
    ).length;

    return {
        dueThisWeekCount,
        overdueCount: overdueOrders.length,
        completedCount,
        activeCount: activeWithCountdown.length,
        dueTodayCount,
        approachingOrders,
        overdueOrders,
        upcomingDeadlines: activeWithCountdown
    };
}

/**
 * Builds a complete Sunday-to-Saturday month grid (35 or 42 cells) for the given year & 0-indexed month.
 */
export function buildMonthGridCells(year: number, monthIndex: number): CalendarGridCell[] {
    const firstOfMonth = new Date(year, monthIndex, 1);
    const startWeekday = firstOfMonth.getDay(); // 0 = Sun
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

    const gridStart = new Date(year, monthIndex, 1 - startWeekday);
    const cells: CalendarGridCell[] = [];

    for (let i = 0; i < totalCells; i += 1) {
        const cellDate = new Date(
            gridStart.getFullYear(),
            gridStart.getMonth(),
            gridStart.getDate() + i
        );
        cells.push({
            dateStr: toLocalIsoDate(cellDate),
            dayNumber: cellDate.getDate(),
            inCurrentMonth: cellDate.getMonth() === monthIndex,
            isSunday: cellDate.getDay() === 0
        });
    }

    return cells;
}
