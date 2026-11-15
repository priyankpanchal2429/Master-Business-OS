import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DailyCashService, formatDateKey } from '../dailyCash.service';
import DailyCash, { calculateDenominationsTotal } from '../../../models/DailyCash';
import { BadRequestError, NotFoundError } from '../../../errors/AppError';

describe('DailyCashService - Domain Integrity & Immutability Tests', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe('formatDateKey Helper', () => {
        it('formats a date to exact YYYY-MM-DD ISO string', () => {
            const date = new Date(2026, 10, 15); // Nov 15, 2026
            const key = formatDateKey(date);
            expect(key).toBe('2026-11-15');
        });
    });

    describe('calculateDenominationsTotal', () => {
        it('returns 0 for undefined or empty denominations', () => {
            expect(calculateDenominationsTotal(undefined)).toBe(0);
            expect(calculateDenominationsTotal({})).toBe(0);
        });

        it('correctly calculates total for notes and coins', () => {
            const denoms = {
                notes: {
                    '500': 4,  // 2000
                    '200': 5,  // 1000
                    '100': 10, // 1000
                    '50': 2,   // 100
                    '20': 0,
                    '10': 0,
                },
                coins: {
                    '20': 2,  // 40
                    '10': 5,  // 50
                    '5': 2,   // 10
                    '2': 0,
                    '1': 0,
                }
            };
            // 2000 + 1000 + 1000 + 100 + 40 + 50 + 10 = 4200
            expect(calculateDenominationsTotal(denoms as any)).toBe(4200);
        });
    });

    describe('Immutability & Guardrail Tests', () => {
        it('throws BadRequestError when adding a transaction without title', async () => {
            await expect(
                DailyCashService.addTransaction('user-1', {
                    title: '',
                    amount: 500,
                })
            ).rejects.toThrowError(BadRequestError);
        });

        it('throws BadRequestError when adding a transaction with zero or negative amount', async () => {
            await expect(
                DailyCashService.addTransaction('user-1', {
                    title: 'Tea & Refreshment',
                    amount: 0,
                })
            ).rejects.toThrowError(BadRequestError);

            await expect(
                DailyCashService.addTransaction('user-1', {
                    title: 'Tea & Refreshment',
                    amount: -100,
                })
            ).rejects.toThrowError(BadRequestError);
        });

        it('strictly blocks adding transactions to a closed register (isClosed === true)', async () => {
            vi.spyOn(DailyCash, 'findOne').mockResolvedValue({
                date: '2026-11-15',
                isClosed: true,
                transactions: [],
                save: vi.fn(),
            } as any);

            await expect(
                DailyCashService.addTransaction('user-1', {
                    date: '2026-11-15',
                    title: 'Factory Hardware',
                    amount: 350,
                })
            ).rejects.toThrowError(BadRequestError);

            await expect(
                DailyCashService.addTransaction('user-1', {
                    date: '2026-11-15',
                    title: 'Factory Hardware',
                    amount: 350,
                })
            ).rejects.toThrowError(/Cannot add transactions to a closed cash register/);
        });

        it('strictly blocks updating transactions on a closed register', async () => {
            vi.spyOn(DailyCash, 'findOne').mockResolvedValue({
                date: '2026-11-15',
                isClosed: true,
                transactions: [{ _id: 'tx-1', amount: 100, title: 'Old Title' }],
                save: vi.fn(),
            } as any);

            await expect(
                DailyCashService.updateTransaction('tx-1', {
                    date: '2026-11-15',
                    amount: 150,
                })
            ).rejects.toThrowError(BadRequestError);
        });

        it('strictly blocks deleting transactions from a closed register', async () => {
            vi.spyOn(DailyCash, 'findOne').mockResolvedValue({
                date: '2026-11-15',
                isClosed: true,
                transactions: [{ _id: 'tx-1', amount: 100, title: 'Old Title' }],
                save: vi.fn(),
            } as any);

            await expect(
                DailyCashService.deleteTransaction('tx-1', '2026-11-15')
            ).rejects.toThrowError(BadRequestError);
        });

        it('throws NotFoundError when querying register for non-existent date', async () => {
            vi.spyOn(DailyCash, 'findOne').mockReturnValue({
                lean: vi.fn().mockResolvedValue(null)
            } as any);

            await expect(
                DailyCashService.getRegisterByDate('2026-01-01')
            ).rejects.toThrowError(NotFoundError);
        });

        it('throws BadRequestError when querying register with invalid date format', async () => {
            await expect(
                DailyCashService.getRegisterByDate('invalid-date-format')
            ).rejects.toThrowError(BadRequestError);
        });
    });
});
