import { describe, expect, it } from 'vitest';
import { SalaryHistoryHelper } from '../salaryHistory.helper';
import { PayrollCalculator } from '../../payroll/services/payroll.calculator';

describe('SalaryHistoryHelper', () => {
    it('preserves previous pay for all past weeks when raising salary with no prior history', () => {
        const updatedHistory = SalaryHistoryHelper.resolveSalaryHistoryOnUpdate({
            previousPerDaySalary: 500,
            previousBaseSalary: 13000,
            previousHistory: [],
            currency: 'INR',
            nextPerDaySalary: 650,
            nextBaseSalary: 16900,
            effectiveDateInput: '2026-12-07',
            earliestAnchorDate: new Date('2026-10-05T00:00:00.000Z'),
        });

        expect(updatedHistory).toBeDefined();
        expect(updatedHistory).toHaveLength(2);

        const employeeAfterUpdate = {
            per_day_salary: 650,
            base_salary: 16900,
            salary_history: updatedHistory,
        };

        // Past weeks retain the prior ₹500 rate
        expect(PayrollCalculator.getEffectiveSalary(employeeAfterUpdate, '2026-10-05')).toBe(500);
        expect(PayrollCalculator.getEffectiveSalary(employeeAfterUpdate, '2026-11-30')).toBe(500);
        // Current and future weeks apply the new ₹650 rate
        expect(PayrollCalculator.getEffectiveSalary(employeeAfterUpdate, '2026-12-07')).toBe(650);
        expect(PayrollCalculator.getEffectiveSalary(employeeAfterUpdate, '2026-12-14')).toBe(650);
    });

    it('appends pay raise after explicit history rather than letting explicit history wipe it out', () => {
        const existingEntry = {
            amount: 500,
            currency: 'INR',
            effective_date: new Date('2026-09-01T00:00:00.000Z'),
            created_at: new Date('2026-09-01T00:00:00.000Z'),
        };

        const updatedHistory = SalaryHistoryHelper.resolveSalaryHistoryOnUpdate({
            previousPerDaySalary: 500,
            previousBaseSalary: 13000,
            previousHistory: [existingEntry],
            currency: 'INR',
            nextPerDaySalary: 600,
            nextBaseSalary: 15600,
            effectiveDateInput: '2026-12-07',
            explicitHistory: [existingEntry],
        });

        expect(updatedHistory).toHaveLength(2);
        expect(
            PayrollCalculator.getEffectiveSalary(
                { per_day_salary: 600, salary_history: updatedHistory },
                '2026-11-30'
            )
        ).toBe(500);
        expect(
            PayrollCalculator.getEffectiveSalary(
                { per_day_salary: 600, salary_history: updatedHistory },
                '2026-12-07'
            )
        ).toBe(600);
    });

    it('does not create history revisions when per_day_salary is unchanged', () => {
        const result = SalaryHistoryHelper.resolveSalaryHistoryOnUpdate({
            previousPerDaySalary: 500,
            previousBaseSalary: 0,
            previousHistory: [],
            nextPerDaySalary: 500,
            nextBaseSalary: 13000,
            effectiveDateInput: '2026-12-07',
        });

        expect(result).toBeUndefined();
    });

    it('updates open-ended same-day entries in place instead of creating duplicates', () => {
        const firstPass = SalaryHistoryHelper.resolveSalaryHistoryOnUpdate({
            previousPerDaySalary: 500,
            previousHistory: [],
            nextPerDaySalary: 600,
            effectiveDateInput: '2026-12-07',
            earliestAnchorDate: new Date('2026-10-05T00:00:00.000Z'),
        });

        const secondPass = SalaryHistoryHelper.resolveSalaryHistoryOnUpdate({
            previousPerDaySalary: 600,
            previousHistory: firstPass,
            nextPerDaySalary: 625,
            effectiveDateInput: '2026-12-07',
        });

        expect(secondPass).toHaveLength(2);
        const employee = { per_day_salary: 625, salary_history: secondPass };
        expect(PayrollCalculator.getEffectiveSalary(employee, '2026-11-30')).toBe(500);
        expect(PayrollCalculator.getEffectiveSalary(employee, '2026-12-07')).toBe(625);
    });

    it('seeds initial history anchored to Monday of the hire week', () => {
        const initial = SalaryHistoryHelper.buildInitialSalaryHistory({
            perDaySalary: 700,
            baseSalary: 18200,
            effectiveDate: '2026-12-09', // Wednesday
        });

        expect(initial).toHaveLength(1);
        expect(initial[0].effective_date.toISOString()).toBe('2026-12-07T00:00:00.000Z');
        expect(initial[0].amount).toBe(700);
    });
});
