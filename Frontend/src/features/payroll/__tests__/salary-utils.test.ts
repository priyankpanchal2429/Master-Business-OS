import { describe, it, expect } from 'vitest';
import {
    getBonusStrategyForDate,
    calculatePeriodBonus,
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

        it('resolves SALARY_PERCENTAGE on or after 2026-11-16', () => {
            const strategy1 = getBonusStrategyForDate('2026-11-16');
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

        it('matches backend 2.89% salary calculation in 2026–2027', () => {
            // ₹15,000 * 2.89% = 433.5 -> 434
            expect(calculatePeriodBonus('2026-11-16', 14, 15000)).toBe(434);

            // ₹10,000 * 2.89% = 289
            expect(calculatePeriodBonus('2026-12-01', 12, 10000)).toBe(289);

            // ₹21,345 * 2.89% = 616.87 -> 617
            expect(calculatePeriodBonus('2027-02-15', 14, 21345)).toBe(617);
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
});
