import { describe, it, expect } from 'vitest';
import { PayrollCalculator } from '../services/payroll.calculator';
import { ITimesheetEntry } from '../../../models/Payroll';

describe('PayrollCalculator (Pure Domain Math Engine)', () => {
    describe('timeToDecimal & decimalToTime', () => {
        it('correctly converts 24h formatted string to decimal', () => {
            expect(PayrollCalculator.timeToDecimal('08:30')).toBe(8.5);
            expect(PayrollCalculator.timeToDecimal('17:45')).toBe(17.75);
            expect(PayrollCalculator.timeToDecimal('00:00')).toBe(0);
        });

        it('correctly handles 12h AM/PM formatted strings', () => {
            expect(PayrollCalculator.timeToDecimal('8:30am')).toBe(8.5);
            expect(PayrollCalculator.timeToDecimal('8:30pm')).toBe(20.5);
            expect(PayrollCalculator.timeToDecimal('12:00am')).toBe(0);
            expect(PayrollCalculator.timeToDecimal('12:00pm')).toBe(12);
        });

        it('returns 0 for empty or invalid inputs', () => {
            expect(PayrollCalculator.timeToDecimal('')).toBe(0);
        });

        it('converts decimal hours back to HH:MM format', () => {
            expect(PayrollCalculator.decimalToTime(8.5)).toBe('08:30');
            expect(PayrollCalculator.decimalToTime(17.75)).toBe('17:45');
            expect(PayrollCalculator.decimalToTime(0)).toBe('00:00');
        });
    });

    describe('getEffectiveSalary', () => {
        it('falls back to current per_day_salary or base_salary if no history exists', () => {
            const empNoHistory = {
                per_day_salary: 500,
                base_salary: 13000,
                salary_history: []
            };
            expect(PayrollCalculator.getEffectiveSalary(empNoHistory, '2026-01-15')).toBe(500);

            const empFixedOnly = {
                per_day_salary: 0,
                base_salary: 13000,
                salary_history: []
            };
            expect(PayrollCalculator.getEffectiveSalary(empFixedOnly, '2026-01-15')).toBe(13000);
        });

        it('prioritizes inclusive date-range matches over standard effective date', () => {
            const empWithRange = {
                per_day_salary: 500,
                salary_history: [
                    {
                        effective_date: new Date('2026-01-01'),
                        end_date: new Date('2026-01-14'),
                        amount: 600,
                        reason: 'Temporary hike'
                    },
                    {
                        effective_date: new Date('2025-06-01'),
                        amount: 550,
                        reason: 'Standard base'
                    }
                ]
            };

            // Within range
            expect(PayrollCalculator.getEffectiveSalary(empWithRange, '2026-01-08')).toBe(600);
            // Outside range, matches latest standard
            expect(PayrollCalculator.getEffectiveSalary(empWithRange, '2026-01-15')).toBe(550);
        });

        it('correctly resolves salary by descending effective date ladder', () => {
            const empWithLadder = {
                per_day_salary: 400,
                salary_history: [
                    {
                        effective_date: new Date('2025-01-01'),
                        amount: 500,
                        reason: 'Initial joining'
                    },
                    {
                        effective_date: new Date('2025-07-01'),
                        amount: 600,
                        reason: 'Mid-year increment'
                    },
                    {
                        effective_date: new Date('2026-01-01'),
                        amount: 750,
                        reason: 'New year revision'
                    }
                ]
            };

            expect(PayrollCalculator.getEffectiveSalary(empWithLadder, '2024-12-31')).toBe(400); // Fallback
            expect(PayrollCalculator.getEffectiveSalary(empWithLadder, '2025-03-01')).toBe(500); // Level 1
            expect(PayrollCalculator.getEffectiveSalary(empWithLadder, '2025-08-15')).toBe(600); // Level 2
            expect(PayrollCalculator.getEffectiveSalary(empWithLadder, '2026-02-01')).toBe(750); // Level 3
        });
    });

    describe('getHourlyRate', () => {
        it('calculates hourly rate for per-day workers factoring in shift and break duration', () => {
            const emp = {
                per_day_salary: 800,
                shift_start_time: '09:00',
                shift_end_time: '18:00', // 9 gross hours
                break_time: 60 // 1 hour break -> 8 net hours
            };
            const rate = PayrollCalculator.getHourlyRate(emp);
            expect(rate).toBe(100); // 800 / 8 = 100
        });

        it('handles night shifts crossing midnight', () => {
            const empNightShift = {
                per_day_salary: 800,
                shift_start_time: '20:00',
                shift_end_time: '05:00', // 9 gross hours crossing midnight
                break_time: 60 // 8 net hours
            };
            const rate = PayrollCalculator.getHourlyRate(empNightShift);
            expect(rate).toBe(100);
        });

        it('calculates hourly rate for fixed monthly workers using 26 day divisor', () => {
            const empMonthly = {
                per_day_salary: 0,
                base_salary: 20800, // 20800 / 26 = 800/day
                shift_start_time: '09:00',
                shift_end_time: '18:00',
                break_time: 60 // 8 hours/day
            };
            const rate = PayrollCalculator.getHourlyRate(empMonthly);
            expect(rate).toBe(100); // (20800 / 26) / 8 = 100
        });
    });

    describe('calculateDailyEarnings', () => {
        const emp = { break_time: 60 };
        const hourlyRate = 100;

        it('returns zero earnings if no times are logged', () => {
            const emptyDay: ITimesheetEntry = {
                date: '2026-01-10',
                startTime: '',
                endTime: '',
                breakMinutes: 0,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '',
                otEndTime: '',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            };
            const result = PayrollCalculator.calculateDailyEarnings(emp, emptyDay, hourlyRate);
            expect(result).toEqual({ normalHours: 0, otHours: 0, earnings: 0 });
        });

        it('calculates standard regular shift minus break minutes', () => {
            const regularDay: ITimesheetEntry = {
                date: '2026-01-10',
                startTime: '09:00',
                endTime: '18:00',
                breakMinutes: 60,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '',
                otEndTime: '',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            };
            const result = PayrollCalculator.calculateDailyEarnings(emp, regularDay, hourlyRate);
            expect(result.normalHours).toBe(8);
            expect(result.otHours).toBe(0);
            expect(result.earnings).toBe(800);
        });

        it('calculates explicit overtime at 1.5x hourly rate', () => {
            const otDay: ITimesheetEntry = {
                date: '2026-01-10',
                startTime: '09:00',
                endTime: '18:00',
                breakMinutes: 60,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '18:00',
                otEndTime: '20:00', // 2 hours OT
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            };
            const result = PayrollCalculator.calculateDailyEarnings(emp, otDay, hourlyRate);
            expect(result.normalHours).toBe(8);
            expect(result.otHours).toBe(2);
            // Normal: 8 * 100 = 800, OT: 2 * (100 * 1.5) = 300 => 1100
            expect(result.earnings).toBe(1100);
        });

        it('deducts 8:00-9:00 PM dinner break from auto-OT after shift end time', () => {
            const makeDay = (endTime: string): ITimesheetEntry => ({
                date: '2026-11-24',
                startTime: '09:00',
                endTime,
                breakMinutes: 60,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '',
                otEndTime: '',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            });

            const till8pm = PayrollCalculator.calculateDailyEarnings(emp, makeDay('20:00'), hourlyRate);
            expect(till8pm.normalHours).toBe(8);
            expect(till8pm.otHours).toBe(2);
            expect(till8pm.earnings).toBe(1100);

            const till830pm = PayrollCalculator.calculateDailyEarnings(emp, makeDay('20:30'), hourlyRate);
            expect(till830pm.otHours).toBe(2);

            const till9pm = PayrollCalculator.calculateDailyEarnings(emp, makeDay('21:00'), hourlyRate);
            expect(till9pm.otHours).toBe(2);

            const tillMidnight = PayrollCalculator.calculateDailyEarnings(emp, makeDay('00:00'), hourlyRate);
            expect(tillMidnight.normalHours).toBe(8);
            expect(tillMidnight.otHours).toBe(5);
            expect(tillMidnight.earnings).toBe(1550);
        });

        it('does not deduct 8:00-9:00 PM dinner break when explicit Overtime box is used', () => {
            const explicitOTDay: ITimesheetEntry = {
                date: '2026-11-24',
                startTime: '09:00',
                endTime: '18:00',
                breakMinutes: 60,
                isTravel: false,
                travelStartTime: '',
                travelEndTime: '',
                otStartTime: '18:00',
                otEndTime: '00:00',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            };
            const result = PayrollCalculator.calculateDailyEarnings(emp, explicitOTDay, hourlyRate);
            expect(result.normalHours).toBe(8);
            expect(result.otHours).toBe(6);
            expect(result.earnings).toBe(1700);
        });

        it('calculates travel hours at 1x rate without break deduction', () => {
            const travelDay: ITimesheetEntry = {
                date: '2026-01-10',
                startTime: '',
                endTime: '',
                breakMinutes: 0,
                isTravel: true,
                travelStartTime: '08:00',
                travelEndTime: '12:00', // 4 hours travel
                otStartTime: '',
                otEndTime: '',
                normalHours: 0,
                otHours: 0,
                dailyEarnings: 0
            };
            const result = PayrollCalculator.calculateDailyEarnings(emp, travelDay, hourlyRate);
            expect(result.normalHours).toBe(4);
            expect(result.otHours).toBe(0);
            expect(result.earnings).toBe(400);
        });
    });

    describe('calculateRecordTotals', () => {
        const emp = {
            per_day_salary: 800,
            shift_start_time: '09:00',
            shift_end_time: '18:00',
            break_time: 60
        };

        it('recomputes daily hours, basic, OT, advances, loan EMI, manual adjustments, and net pay even from stale zeroed records', () => {
            const staleTimesheet: ITimesheetEntry[] = [
                {
                    date: '2026-11-24',
                    startTime: '09:00',
                    endTime: '18:00', // 8h normal @ 100 = 800
                    breakMinutes: 60,
                    isTravel: false,
                    travelStartTime: '',
                    travelEndTime: '',
                    otStartTime: '',
                    otEndTime: '',
                    normalHours: 0,
                    otHours: 0,
                    dailyEarnings: 0
                },
                {
                    date: '2026-11-25',
                    startTime: '09:00',
                    endTime: '20:00', // 8h normal + 2h OT @ 150 = 1100
                    breakMinutes: 60,
                    isTravel: false,
                    travelStartTime: '',
                    travelEndTime: '',
                    otStartTime: '',
                    otEndTime: '',
                    normalHours: 0,
                    otHours: 0,
                    dailyEarnings: 0
                }
            ];

            const totals = PayrollCalculator.calculateRecordTotals(
                emp,
                {
                    timesheet: staleTimesheet,
                    advance_entries: [
                        { id: 'adv-1', amount: 250, reason: 'Cash', date: '2026-11-24' },
                        { id: 'adv-2', amount: -50, reason: 'Invalid negative ignored', date: '2026-11-25' }
                    ],
                    loan_emi_amount: 300,
                    manual_additions: 150,
                    manual_deductions: 50
                },
                '2026-11-23'
            );

            expect(totals.hourlyRate).toBe(100);
            expect(totals.totalBasicPay).toBe(1600);
            expect(totals.totalOTPay).toBe(300);
            expect(totals.advanceTotal).toBe(250);
            expect(totals.loanEmiAmount).toBe(300);
            expect(totals.adjustedBasicPay).toBe(1300);
            expect(totals.totalAdditions).toBe(150);
            expect(totals.totalDeductions).toBe(300);
            // (1600 + 300 + 150) - (300 + 300) = 2050 - 600 = 1450
            expect(totals.netPay).toBe(1450);
            expect(totals.processedTimesheet[0].dailyEarnings).toBe(800);
            expect(totals.processedTimesheet[1].otHours).toBe(2);
            expect(totals.processedTimesheet[1].dailyEarnings).toBe(1100);
        });
    });
});
