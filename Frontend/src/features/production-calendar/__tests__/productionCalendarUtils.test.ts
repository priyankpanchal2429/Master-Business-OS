import { describe, it, expect } from 'vitest';
import {
    buildCustomHolidayMap,
    buildMonthGridCells,
    buildOrderColorMap,
    calculateWorkingDaysRemaining,
    computeProductionCalendarSummary,
    getOrderColorTheme,
    getOrderCountdown,
    ORDER_COLOR_PALETTE,
    resolveDayHolidays,
    resolveHolidayVisualStyle
} from '../productionCalendarUtils';
import type { FactoryHoliday, ProductionOrder } from '../productionCalendar.types';

const makeOrder = (overrides: Partial<ProductionOrder> = {}): ProductionOrder => ({
    _id: 'ord-1',
    customer_name: 'Patel Agro',
    phone_number: '9825012345',
    location: 'Rajkot',
    start_date: '2026-04-06',
    expected_completion_date: '2026-04-15',
    notes: '5HP SS Pulverizer',
    status: 'ACTIVE',
    completed_at: null,
    ...overrides
});

describe('productionCalendarUtils', () => {
    it('identifies Indian National, Gujarat Public, Sunday, and Custom factory holidays', () => {
        const customMap = buildCustomHolidayMap([
            {
                _id: 'hol-1',
                date: '2026-04-10',
                name: 'Annual Furnace Cleaning'
            } as FactoryHoliday
        ]);

        // Gujarat public holiday: Gujarat Foundation Day (2026-05-01)
        const gujaratDay = resolveDayHolidays('2026-05-01', customMap);
        expect(gujaratDay.isHoliday).toBe(true);
        expect(gujaratDay.gujaratHoliday?.category).toBe('gujarat');
        expect(gujaratDay.gujaratHoliday?.name).toBe('Gujarat Foundation Day');
        expect(gujaratDay.isNonWorking).toBe(true);

        // Indian national holiday + Gujarat holiday on same day: Independence Day + Parsi New Year (2026-08-15)
        const nationalDay = resolveDayHolidays('2026-08-15', customMap);
        expect(nationalDay.isHoliday).toBe(true);
        expect(nationalDay.nationalHoliday?.category).toBe('national');
        expect(nationalDay.gujaratHoliday?.category).toBe('gujarat');

        // Custom factory holiday
        const customDay = resolveDayHolidays('2026-04-10', customMap);
        expect(customDay.customHoliday?.name).toBe('Annual Furnace Cleaning');
        expect(customDay.isNonWorking).toBe(true);

        // Sunday check (2026-04-12 is Sunday)
        const sunday = resolveDayHolidays('2026-04-12', customMap);
        expect(sunday.isSunday).toBe(true);
        expect(sunday.isNonWorking).toBe(true);
    });

    it('calculates working days remaining skipping Sundays, Gujarat holidays, and custom holidays', () => {
        const customMap = buildCustomHolidayMap([
            { _id: 'h1', date: '2026-04-13', name: 'Factory Floor Maintenance' }
        ]);

        // From Sat 2026-04-11 to Wed 2026-04-15:
        // Sun 2026-04-12 (Sunday - skip)
        // Mon 2026-04-13 (Custom holiday - skip)
        // Tue 2026-04-14 (Gujarat holiday: Ambedkar Jayanti - skip)
        // Wed 2026-04-15 (Working - +1)
        const remaining = calculateWorkingDaysRemaining('2026-04-11', '2026-04-15', customMap);
        expect(remaining).toBe(1);

        const dueTodayOrder = makeOrder({ expected_completion_date: '2026-04-11' });
        expect(getOrderCountdown(dueTodayOrder, '2026-04-11', customMap)).toEqual({
            workingDaysRemaining: 0,
            paddedCountdown: '00',
            urgency: 'DUE_TODAY',
            badgeLabel: 'Due Today'
        });

        const threeDayOrder = makeOrder({ expected_completion_date: '2026-04-17' });
        const countdown = getOrderCountdown(threeDayOrder, '2026-04-11', customMap);
        expect(countdown.paddedCountdown).toBe('03'); // Apr 15, 16, 17
        expect(countdown.urgency).toBe('APPROACHING');
    });

    it('formats padded 2-digit countdowns and detects overdue orders properly', () => {
        const customMap = buildCustomHolidayMap([]);

        // Overdue from 2026-04-09 viewed on 2026-04-11 -> Apr 10 (Fri) + Apr 11 (Sat) = 2 working days overdue
        const overdueOrder = makeOrder({ expected_completion_date: '2026-04-09' });
        const countdown = getOrderCountdown(overdueOrder, '2026-04-11', customMap);
        expect(countdown.urgency).toBe('OVERDUE');
        expect(countdown.workingDaysRemaining).toBe(-2);
        expect(countdown.paddedCountdown).toBe('02');
        expect(countdown.badgeLabel).toBe('02d Overdue');
    });

    it('computes Due This Week, Overdue Orders, Completed Orders summaries and sorted deadlines', () => {
        const customMap = buildCustomHolidayMap([]);
        const orders: ProductionOrder[] = [
            makeOrder({
                _id: 'overdue',
                customer_name: 'Late Customer',
                expected_completion_date: '2026-04-04'
            }),
            makeOrder({
                _id: 'due-soon',
                customer_name: 'Urgent Customer',
                expected_completion_date: '2026-04-09'
            }),
            makeOrder({
                _id: 'future',
                customer_name: 'Next Month Customer',
                expected_completion_date: '2026-04-28'
            }),
            makeOrder({
                _id: 'done',
                customer_name: 'Finished Customer',
                expected_completion_date: '2026-04-02',
                status: 'COMPLETED'
            })
        ];

        const summary = computeProductionCalendarSummary(orders, '2026-04-06', customMap);
        expect(summary.overdueCount).toBe(1);
        expect(summary.dueThisWeekCount).toBe(1); // 2026-04-09 within 2026-04-06..2026-04-12
        expect(summary.completedCount).toBe(1);
        expect(summary.activeCount).toBe(3);
        expect(summary.upcomingDeadlines.map((d) => d.order._id)).toEqual([
            'overdue',
            'due-soon',
            'future'
        ]);
    });

    it('builds complete Sunday-to-Saturday month grid cells', () => {
        // April 2026 starts on Wednesday (30 days -> 3 + 30 = 33 <= 35 cells)
        const cells = buildMonthGridCells(2026, 3);
        expect(cells).toHaveLength(35);
        expect(cells[0].isSunday).toBe(true);
        expect(cells[cells.length - 1].isSunday).toBe(false);
        expect(cells.some((c) => c.dateStr === '2026-04-01' && c.inCurrentMonth)).toBe(true);
    });

    it('resolves festival-specific icons and colors for National, Gujarat, and Custom holidays', () => {
        expect(resolveHolidayVisualStyle('Christmas').iconKey).toBe('christmas_tree');
        expect(resolveHolidayVisualStyle('Makar Sankranti (Uttarayan)').iconKey).toBe('kite');
        expect(resolveHolidayVisualStyle('Diwali').iconKey).toBe('diya_lamp');
        expect(resolveHolidayVisualStyle('Republic Day').iconKey).toBe('tricolor_emblem');
        expect(resolveHolidayVisualStyle('Factory Shutdown', true).iconKey).toBe('factory');
    });

    it('assigns distinct deterministic colors per order and safely wraps when exceeding palette size', () => {
        const orders = Array.from({ length: ORDER_COLOR_PALETTE.length + 2 }, (_, idx) =>
            makeOrder({
                _id: `ord-${String(idx + 1).padStart(2, '0')}`,
                start_date: `2026-04-${String((idx % 20) + 1).padStart(2, '0')}`,
                expected_completion_date: '2026-04-28'
            })
        );

        const colorMap = buildOrderColorMap(orders);
        const firstBatchKeys = orders
            .slice(0, ORDER_COLOR_PALETTE.length)
            .map((o) => getOrderColorTheme(colorMap, o._id).key);

        // Every concurrent order within palette size gets a unique color key
        expect(new Set(firstBatchKeys).size).toBe(ORDER_COLOR_PALETTE.length);

        // Missing ID returns safe default theme
        expect(getOrderColorTheme(colorMap, 'missing-id')).toEqual(ORDER_COLOR_PALETTE[0]);
    });
});
