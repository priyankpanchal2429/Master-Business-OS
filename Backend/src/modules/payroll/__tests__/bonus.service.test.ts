import { describe, it, expect } from 'vitest';
import { BonusService, BONUS_STRATEGIES, BonusStrategy } from '../bonus.service';

describe('BonusService - Enterprise Strategy & Calculation Tests', () => {
    describe('Strategy Resolution by Date', () => {
        it('resolves 2025–2026 DAILY_RATE strategy for dates prior to Nov 16, 2026', () => {
            const strategy1 = BonusService.getStrategyForDate('2025-11-01');
            expect(strategy1.yearName).toBe('2025–2026');
            expect(strategy1.type).toBe('DAILY_RATE');
            expect(strategy1.dailyRate).toBe(35);

            const strategy2 = BonusService.getStrategyForDate('2026-06-15');
            expect(strategy2.yearName).toBe('2025–2026');
            expect(strategy2.type).toBe('DAILY_RATE');
        });

        it('resolves DAILY_RATE for the final millisecond of 2025–2026 freeze (2026-11-15T23:59:59.999Z)', () => {
            const freezeEdge = new Date('2026-11-15T23:59:59.999Z');
            const strategy = BonusService.getStrategyForDate(freezeEdge);
            expect(strategy.yearName).toBe('2025–2026');
            expect(strategy.type).toBe('DAILY_RATE');
        });

        it('resolves 2026–2027 SALARY_PERCENTAGE strategy on exactly 2026-11-16T00:00:00.000Z', () => {
            const cutoverDate = new Date('2026-11-16T00:00:00.000Z');
            const strategy = BonusService.getStrategyForDate(cutoverDate);
            expect(strategy.yearName).toBe('2026–2027');
            expect(strategy.type).toBe('SALARY_PERCENTAGE');
            expect(strategy.percentage).toBe(0.0289);
        });

        it('resolves 2026–2027 strategy for dates well into 2027', () => {
            const futureDate = new Date('2027-03-01T00:00:00.000Z');
            const strategy = BonusService.getStrategyForDate(futureDate);
            expect(strategy.yearName).toBe('2026–2027');
            expect(strategy.type).toBe('SALARY_PERCENTAGE');
        });

        it('handles date strings in YYYY-MM-DD format accurately without timezone skew', () => {
            const s1 = BonusService.getStrategyForDate('2026-11-15');
            expect(s1.type).toBe('DAILY_RATE');

            const s2 = BonusService.getStrategyForDate('2026-11-16');
            expect(s2.type).toBe('SALARY_PERCENTAGE');
        });

        it('gracefully handles invalid date input by falling back to base strategy', () => {
            const strategy = BonusService.getStrategyForDate('not-a-valid-date');
            expect(strategy).toBeDefined();
            expect(strategy.yearName).toBe('2025–2026');
        });
    });

    describe('Period Bonus Mathematical Computation', () => {
        const dailyStrategy: BonusStrategy = {
            yearName: '2025–2026',
            startDate: new Date('2025-10-27T00:00:00.000Z'),
            endDate: new Date('2026-11-15T23:59:59.999Z'),
            type: 'DAILY_RATE',
            dailyRate: 35,
        };

        const pctStrategy: BonusStrategy = {
            yearName: '2026–2027',
            startDate: new Date('2026-11-16T00:00:00.000Z'),
            endDate: null,
            type: 'SALARY_PERCENTAGE',
            percentage: 0.0289,
        };

        it('calculates daily bonus at ₹35/day regardless of period salary', () => {
            expect(BonusService.calculatePeriodBonus(dailyStrategy, 12, 18000)).toBe(420);
            expect(BonusService.calculatePeriodBonus(dailyStrategy, 14, 0)).toBe(490);
            expect(BonusService.calculatePeriodBonus(dailyStrategy, 0, 25000)).toBe(0);
        });

        it('calculates 2026–2027 bonus as 2.89% of period base salary rounded to nearest rupee', () => {
            // ₹15,000 * 2.89% = 433.5 -> 434
            expect(BonusService.calculatePeriodBonus(pctStrategy, 14, 15000)).toBe(434);

            // ₹10,000 * 2.89% = 289 -> 289
            expect(BonusService.calculatePeriodBonus(pctStrategy, 12, 10000)).toBe(289);

            // ₹21,345 * 2.89% = 616.87 -> 617
            expect(BonusService.calculatePeriodBonus(pctStrategy, 14, 21345)).toBe(617);
        });

        it('handles zero or missing salary gracefully in SALARY_PERCENTAGE mode', () => {
            expect(BonusService.calculatePeriodBonus(pctStrategy, 14, 0)).toBe(0);
            expect(BonusService.calculatePeriodBonus(pctStrategy, 14, undefined as any)).toBe(0);
        });
    });

    describe('isInBonusWindow Strict Boundary Checks', () => {
        const strategy2025 = BONUS_STRATEGIES[0];
        const strategy2026 = BONUS_STRATEGIES[1];

        it('correctly evaluates boundary bounds for 2025–2026', () => {
            expect(BonusService.isInBonusWindow(strategy2025, new Date('2025-10-26T23:59:59.999Z'))).toBe(false);
            expect(BonusService.isInBonusWindow(strategy2025, new Date('2025-10-27T00:00:00.000Z'))).toBe(true);
            expect(BonusService.isInBonusWindow(strategy2025, new Date('2026-11-15T23:59:59.999Z'))).toBe(true);
            expect(BonusService.isInBonusWindow(strategy2025, new Date('2026-11-16T00:00:00.000Z'))).toBe(false);
        });

        it('correctly evaluates open-ended boundary bounds for 2026–2027', () => {
            expect(BonusService.isInBonusWindow(strategy2026, new Date('2026-11-15T23:59:59.999Z'))).toBe(false);
            expect(BonusService.isInBonusWindow(strategy2026, new Date('2026-11-16T00:00:00.000Z'))).toBe(true);
            expect(BonusService.isInBonusWindow(strategy2026, new Date('2027-08-01T00:00:00.000Z'))).toBe(true);
        });
    });
});
