import { describe, it, expect } from 'vitest';
import {
    getBonusStrategyForDate,
    calculatePeriodBonus,
    calculateSplitBonus,
    calculateAutoOTWithDinnerBreak,
    calculateDailyStats,
    calculateMorningGraceMinutes,
    isDayPresent,
    formatDecimalAsTime,
    formatTimeEquation,
    DAILY_BONUS_RATE,
    BONUS_PERCENTAGE_RATE,
} from '../salary-utils';

describe('salary-utils - Mathematical Precision & Strategy Tests', () => {
    describe('Frontend Bonus Strategy Resolution', () => {
        it('resolves DAILY_RATE for legacy 2025–2026 operating year', () => {
            const strategy = getBonusStrategyForDate('2026-05-01');
            expect(strategy.type).toBe('DAILY_RATE');
            expect(strategy.rate).toBe(DAILY_BONUS_RATE);
        });

        it('resolves DAILY_RATE when dateStr is omitted', () => {
            const strategy = getBonusStrategyForDate(undefined);
            expect(strategy.type).toBe('DAILY_RATE');
            expect(strategy.rate).toBe(35);
        });

        it('resolves SALARY_PERCENTAGE on or after 2026-11-09', () => {
            const strategy1 = getBonusStrategyForDate('2026-11-09');
            expect(strategy1.type).toBe('SALARY_PERCENTAGE');
            expect(strategy1.rate).toBe(BONUS_PERCENTAGE_RATE);

            const strategy2 = getBonusStrategyForDate('2027-01-15');
            expect(strategy2.type).toBe('SALARY_PERCENTAGE');
            expect(strategy2.rate).toBe(0.0289);
        });
    });

    describe('calculatePeriodBonus Calculation Precision', () => {
        it('matches backend ₹35/day daily rate calculation in 2025–2026', () => {
            expect(calculatePeriodBonus('2026-06-01', 12, 18000)).toBe(420);
            expect(calculatePeriodBonus('2026-06-01', 14, 0)).toBe(490);
            expect(calculatePeriodBonus('2026-06-01', 0, 25000)).toBe(0);
        });

        it('matches backend 2.89% salary calculation in 2026–2027 without integer rounding', () => {
            // ₹15,000 * 2.89% = 433.5
            expect(calculatePeriodBonus('2026-11-16', 14, 15000)).toBe(433.5);

            // ₹10,000 * 2.89% = 289
            expect(calculatePeriodBonus('2026-12-01', 12, 10000)).toBe(289);

            // ₹21,345 * 2.89% = 616.8705 -> 616.87
            expect(calculatePeriodBonus('2027-02-15', 14, 21345)).toBe(616.87);
        });

        it('handles zero or missing salary gracefully in SALARY_PERCENTAGE mode', () => {
            expect(calculatePeriodBonus('2026-11-16', 14, 0)).toBe(0);
            expect(calculatePeriodBonus('2026-11-16', 14, undefined)).toBe(0);
        });
    });

    describe('isDayPresent Validation', () => {
        it('identifies presence when regular startTime exists', () => {
            expect(isDayPresent({ startTime: '08:30' })).toBe(true);
        });

        it('identifies presence when travelStartTime exists', () => {
            expect(isDayPresent({ travelStartTime: '07:00' })).toBe(true);
        });

        it('identifies presence when otStartTime exists', () => {
            expect(isDayPresent({ otStartTime: '18:00' })).toBe(true);
        });

        it('returns false for absent / blank days', () => {
            expect(isDayPresent({ startTime: '  ', travelStartTime: '', otStartTime: undefined })).toBe(false);
            expect(isDayPresent(null)).toBe(false);
            expect(isDayPresent(undefined)).toBe(false);
        });
    });

    describe('Time Formatting Helpers', () => {
        it('formats decimal hours to industrial standard H.MM time string', () => {
            // 8.75 hours = 8 hours and 45 minutes -> "8.45"
            expect(formatDecimalAsTime(8.75)).toBe('8.45');
            // 8.5 hours = 8 hours and 30 minutes -> "8.30"
            expect(formatDecimalAsTime(8.5)).toBe('8.30');
            // 8.0 hours -> "8.00"
            expect(formatDecimalAsTime(8)).toBe('8.00');
        });

        it('generates transparent breakdown equations in formatTimeEquation', () => {
            const eq = formatTimeEquation('08:15', '18:00', 60, 8.75, 1);
            expect(eq).toContain('8:15 am');
            expect(eq).toContain('6:00 pm');
            expect(eq).toContain('60m break');
            expect(eq).toContain('+ 1.00 OT');
        });

        it('returns "-" when start or end time is missing', () => {
            expect(formatTimeEquation(undefined, '18:00', 60, 8, 0)).toBe('-');
            expect(formatTimeEquation('08:00', undefined, 60, 8, 0)).toBe('-');
        });
    });

    describe('calculateSplitBonus Boundary-Crossing Tests', () => {
        it('calculates pure legacy period (all days before Nov 09) at ₹35/day', () => {
            const records = [
                { date: '2026-11-06', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 600 },
                { date: '2026-11-07', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 600 },
                { date: '2026-11-08', startTime: '', normalHours: 0, otHours: 0, dailyEarnings: 0 }, // absent
            ];
            const result = calculateSplitBonus(records);
            expect(result.oldDays).toBe(2);
            expect(result.newDays).toBe(0);
            expect(result.bonusAmount).toBe(2 * 35); // 70
            expect(result.strategyType).toBe('DAILY_RATE');
        });

        it('calculates pure new period (all days on/after Nov 09) at 2.89% of earnings without integer rounding', () => {
            const records = [
                { date: '2026-11-09', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 1000 },
                { date: '2026-11-10', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 1000 },
            ];
            const result = calculateSplitBonus(records);
            expect(result.oldDays).toBe(0);
            expect(result.newDays).toBe(2);
            // 2000 * 0.0289 = 57.8 (28.9 + 28.9)
            expect(result.bonusAmount).toBe(57.8);
            expect(result.strategyType).toBe('SALARY_PERCENTAGE');
        });

        it('splits straddling periods (e.g. crossing 08/Nov to 09/Nov) preserving decimals', () => {
            const records = [
                // Day before Nov 09 -> ₹35
                { date: '2026-11-08', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 600 },
                // Day on Nov 09 -> 2.89% of 600 = 17.34
                { date: '2026-11-09', startTime: '09:00', normalHours: 8, otHours: 0, dailyEarnings: 600 },
            ];
            const result = calculateSplitBonus(records);
            expect(result.oldDays).toBe(1);
            expect(result.newDays).toBe(1);
            // 35 + (600 * 0.0289 = 17.34) = 52.34
            expect(result.bonusAmount).toBe(52.34);
            expect(result.strategyType).toBe('SPLIT');
        });

        it('handles empty / zero-work records without errors', () => {
            const records = [
                { date: '2026-11-09', normalHours: 0, otHours: 0, dailyEarnings: 0 },
            ];
            const result = calculateSplitBonus(records);
            expect(result.oldDays).toBe(0);
            expect(result.newDays).toBe(0);
            expect(result.bonusAmount).toBe(0);
            // Reaches into new operating year, so strategy is SALARY_PERCENTAGE
            expect(result.strategyType).toBe('SALARY_PERCENTAGE');
        });
    });

    describe('Overtime & 8:00-9:00 PM Dinner Break Rule', () => {
        const rate = 100;

        it('counts zero OT when regular shift ends at 18:00', () => {
            const stats = calculateDailyStats('2026-11-24', '09:00', '18:00', 60, false, rate, '18:00');
            expect(stats.normalHours).toBe(8);
            expect(stats.otHours).toBe(0);
            expect(stats.dailyEarnings).toBe(800);
        });

        it('counts 2h auto-OT when working until 20:00 (no dinner overlap)', () => {
            const stats = calculateDailyStats('2026-11-24', '09:00', '20:00', 60, false, rate, '18:00');
            expect(stats.normalHours).toBe(8);
            expect(stats.otHours).toBe(2);
            expect(stats.dailyEarnings).toBe(1100);
        });

        it('deducts overlap inside 20:00-21:00 dinner break for auto-OT', () => {
            const halfDinner = calculateDailyStats('2026-11-24', '09:00', '20:30', 60, false, rate, '18:00');
            expect(halfDinner.otHours).toBe(2);

            const fullDinnerOnly = calculateDailyStats('2026-11-24', '09:00', '21:00', 60, false, rate, '18:00');
            expect(fullDinnerOnly.otHours).toBe(2);

            const tillMidnight = calculateDailyStats('2026-11-24', '09:00', '00:00', 60, false, rate, '18:00');
            expect(tillMidnight.normalHours).toBe(8);
            expect(tillMidnight.otHours).toBe(5);
            expect(tillMidnight.dailyEarnings).toBe(1550);

            expect(calculateAutoOTWithDinnerBreak(21, 24)).toBe(3);
        });

        it('does not deduct 8:00-9:00 PM dinner break when explicit Overtime box is used', () => {
            const explicitOT = calculateDailyStats(
                '2026-11-24',
                '09:00',
                '18:00',
                60,
                false,
                rate,
                '18:00',
                '',
                '',
                '18:00',
                '00:00'
            );
            expect(explicitOT.normalHours).toBe(8);
            expect(explicitOT.otHours).toBe(6);
            expect(explicitOT.dailyEarnings).toBe(1700);
        });
    });

    describe('Morning Grace & Early Departure Rules (08:15 AM - 06:00 PM Shift Only)', () => {
        const rate = 120; // 2/min for clean verification

        it('clamps <= 8:15 AM arrivals and forgives 8:16 - 8:25 AM arrivals', () => {
            const early = calculateDailyStats('2026-12-08', '08:00', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(early.normalHours).toBe(8.75);
            expect(early.dailyEarnings).toBe(1050);

            const exact = calculateDailyStats('2026-12-08', '08:15', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(exact.normalHours).toBe(8.75);
            expect(exact.dailyEarnings).toBe(1050);

            const grace825 = calculateDailyStats('2026-12-08', '08:25', '18:00', 60, false, rate, '6:00pm', '', '', '', '', '8:15am');
            expect(grace825.normalHours).toBe(8.75);
            expect(grace825.dailyEarnings).toBe(1050);
        });

        it('deducts only minutes beyond 8:25 AM after grace expires', () => {
            const at826 = calculateDailyStats('2026-12-08', '08:26', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(at826.normalHours).toBe(8.73);
            expect(at826.dailyEarnings).toBe(1048);

            const at830 = calculateDailyStats('2026-12-08', '08:30', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(at830.normalHours).toBe(8.67);
            expect(at830.dailyEarnings).toBe(1040);
        });

        it('keeps early departure deductions separate from morning grace and early check-in', () => {
            const graceEarlyOut = calculateDailyStats('2026-12-08', '08:24', '17:45', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(graceEarlyOut.normalHours).toBe(8.5);
            expect(graceEarlyOut.dailyEarnings).toBe(1020);

            const earlyInEarlyOut = calculateDailyStats('2026-12-08', '08:00', '17:45', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(earlyInEarlyOut.normalHours).toBe(8.5);
            expect(earlyInEarlyOut.dailyEarnings).toBe(1020);

            const lateEarlyOut = calculateDailyStats('2026-12-08', '08:30', '17:45', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(lateEarlyOut.normalHours).toBe(8.42);
            expect(lateEarlyOut.dailyEarnings).toBe(1010);
        });

        it('preserves auto-OT dinner break and ignores post-6pm or non-8:15 shifts', () => {
            const withOT = calculateDailyStats('2026-12-08', '08:22', '21:30', 60, false, rate, '18:00', '', '', '', '', '08:15');
            expect(withOT.normalHours).toBe(8.75);
            expect(withOT.otHours).toBe(2.5);

            const postShiftOnly = calculateDailyStats('2026-12-08', '18:05', '21:30', 0, false, rate, '18:00', '', '', '', '', '08:15');
            expect(postShiftOnly.normalHours).toBe(0);
            expect(postShiftOnly.otHours).toBe(2.42);

            const zeroSpan = calculateDailyStats('2026-12-08', '08:20', '08:20', 0, false, rate, '18:00', '', '', '', '', '08:15');
            expect(zeroSpan.normalHours).toBe(0);
            expect(zeroSpan.dailyEarnings).toBe(0);

            const shift900 = calculateDailyStats('2026-12-08', '09:05', '18:00', 60, false, 100, '18:00', '', '', '', '', '09:00');
            expect(shift900.normalHours).toBe(7.92);
        });

        it('returns graceMinutes strictly inside the 8:16 - 8:25 AM buffer window (Option B)', () => {
            expect(calculateMorningGraceMinutes('08:00', '08:15', '18:00')).toBe(0);
            expect(calculateMorningGraceMinutes('08:15', '08:15', '18:00')).toBe(0);
            expect(calculateMorningGraceMinutes('08:16', '08:15', '18:00')).toBe(1);
            expect(calculateMorningGraceMinutes('08:20', '08:15', '18:00')).toBe(5);
            expect(calculateMorningGraceMinutes('08:25', '8:15am', '6:00pm')).toBe(10);
            expect(calculateMorningGraceMinutes('08:26', '08:15', '18:00')).toBe(0);
            expect(calculateMorningGraceMinutes('08:30', '08:15', '18:00')).toBe(0);
            expect(calculateMorningGraceMinutes('18:05', '08:15', '18:00')).toBe(0);
            expect(calculateMorningGraceMinutes('09:05', '09:00', '18:00')).toBe(0);

            expect(
                calculateDailyStats('2026-12-08', '08:20', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15').graceMinutes
            ).toBe(5);
            expect(
                calculateDailyStats('2026-12-08', '08:30', '18:00', 60, false, rate, '18:00', '', '', '', '', '08:15').graceMinutes
            ).toBe(0);
            expect(
                calculateDailyStats('2026-12-08', '08:20', '08:20', 0, false, rate, '18:00', '', '', '', '', '08:15').graceMinutes
            ).toBe(0);
        });
    });
});
