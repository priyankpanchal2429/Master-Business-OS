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

    describe('Morning Grace & Early Departure Rules (08:15 AM - 06:00 PM Shift Only)', () => {
        const emp815 = {
            per_day_salary: 1050, // 1050 / 8.75h = 120/hr (2/min)
            shift_start_time: '08:15',
            shift_end_time: '18:00',
            break_time: 60
        };
        const hourlyRate = PayrollCalculator.getHourlyRate(emp815); // 120

        const makeDay = (
            startTime: string,
            endTime: string,
            breakMinutes = 60,
            otStartTime = '',
            otEndTime = ''
        ): ITimesheetEntry => ({
            date: '2026-12-08',
            startTime,
            endTime,
            breakMinutes,
            isTravel: false,
            travelStartTime: '',
            travelEndTime: '',
            otStartTime,
            otEndTime,
            normalHours: 0,
            otHours: 0,
            dailyEarnings: 0
        });

        it('computes full 8.75h shift cleanly for 08:15 - 18:00 (24h and 12h formats)', () => {
            expect(hourlyRate).toBe(120);
            const full = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:15', '18:00'), hourlyRate);
            expect(full.normalHours).toBe(8.75);
            expect(full.earnings).toBe(1050);

            const emp12h = { ...emp815, shift_start_time: '8:15am', shift_end_time: '6:00pm' };
            const full12h = PayrollCalculator.calculateDailyEarnings(emp12h, makeDay('08:25', '18:00'), hourlyRate);
            expect(full12h.normalHours).toBe(8.75);
            expect(full12h.earnings).toBe(1050);
        });

        it('clamps early arrival before 8:15 AM to 8:15 AM so no extra regular pay is generated', () => {
            const early = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:00', '18:00'), hourlyRate);
            expect(early.normalHours).toBe(8.75);
            expect(early.otHours).toBe(0);
            expect(early.earnings).toBe(1050);
        });

        it('applies zero deduction for arrivals within 10-minute grace up to and including 8:25 AM', () => {
            const at820 = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:20', '18:00'), hourlyRate);
            expect(at820.normalHours).toBe(8.75);
            expect(at820.earnings).toBe(1050);

            const at825 = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:25', '18:00'), hourlyRate);
            expect(at825.normalHours).toBe(8.75);
            expect(at825.earnings).toBe(1050);
        });

        it('deducts only minutes beyond 8:25 AM when arriving after 8:25 AM', () => {
            const at826 = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:26', '18:00'), hourlyRate);
            expect(at826.normalHours).toBe(8.73);
            expect(at826.earnings).toBe(1048); // 1 min deducted @ 2/min

            const at830 = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:30', '18:00'), hourlyRate);
            expect(at830.normalHours).toBe(8.67);
            expect(at830.earnings).toBe(1040); // 5 min deducted @ 2/min
        });

        it('calculates early departure before 6:00 PM independently without morning grace cancellation', () => {
            // 8:24 arrival (0m late due to grace) + 17:45 departure (15m early) => 15m deducted
            const gracePlusEarlyOut = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:24', '17:45'), hourlyRate);
            expect(gracePlusEarlyOut.normalHours).toBe(8.5);
            expect(gracePlusEarlyOut.earnings).toBe(1020);

            // 8:00 early arrival (clamped to 8:15) + 17:45 departure (15m early) => 15m deducted
            const earlyInPlusEarlyOut = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:00', '17:45'), hourlyRate);
            expect(earlyInPlusEarlyOut.normalHours).toBe(8.5);
            expect(earlyInPlusEarlyOut.earnings).toBe(1020);

            // 8:30 arrival (5m late beyond 8:25) + 17:45 departure (15m early) => 20m deducted
            const latePlusEarlyOut = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:30', '17:45'), hourlyRate);
            expect(latePlusEarlyOut.normalHours).toBe(8.42);
            expect(latePlusEarlyOut.earnings).toBe(1010);
        });

        it('preserves dinner-break auto-OT, explicit OT, and guards zero/post-shift edges', () => {
            const withAutoOT = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:22', '21:30'), hourlyRate);
            expect(withAutoOT.normalHours).toBe(8.75);
            expect(withAutoOT.otHours).toBe(2.5); // 18:00-20:00 (2h) + 21:00-21:30 (0.5h)

            const withExplicitOT = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:22', '18:00', 60, '18:00', '20:00'), hourlyRate);
            expect(withExplicitOT.normalHours).toBe(8.75);
            expect(withExplicitOT.otHours).toBe(2);

            const zeroSpan = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('08:20', '08:20', 0), hourlyRate);
            expect(zeroSpan.normalHours).toBe(0);
            expect(zeroSpan.earnings).toBe(0);

            // Post-6pm punch must yield 0 regular hours and compute OT from raw 18:05
            const postShiftOnly = PayrollCalculator.calculateDailyEarnings(emp815, makeDay('18:05', '21:30', 0), hourlyRate);
            expect(postShiftOnly.normalHours).toBe(0);
            expect(postShiftOnly.otHours).toBe(2.42); // 1h55m + 0h30m = 2h25m
        });

        it('does NOT affect employees on other shift schedules', () => {
            const emp900 = { shift_start_time: '09:00', shift_end_time: '18:00', break_time: 60 };
            const lateAt905 = PayrollCalculator.calculateDailyEarnings(emp900, makeDay('09:05', '18:00'), 100);
            expect(lateAt905.normalHours).toBe(7.92);

            const earlyAt845 = PayrollCalculator.calculateDailyEarnings(emp900, makeDay('08:45', '18:00'), 100);
            expect(earlyAt845.normalHours).toBe(8.25);

            const empDiffEnd = { shift_start_time: '08:15', shift_end_time: '17:00', break_time: 60 };
            const diffEndAt820 = PayrollCalculator.calculateDailyEarnings(empDiffEnd, makeDay('08:20', '17:00'), 100);
            expect(diffEndAt820.normalHours).toBe(7.67); // 7h40m unadjusted
        });
    });
});
