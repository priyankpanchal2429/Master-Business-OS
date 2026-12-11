import { ISalaryHistoryEntry } from '../../models/Employee';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface InitialSalaryHistoryParams {
    perDaySalary?: number;
    baseSalary?: number;
    currency?: string;
    effectiveDate?: Date | string;
}

export interface ResolveSalaryHistoryParams {
    previousPerDaySalary?: number;
    previousBaseSalary?: number;
    previousHistory?: ISalaryHistoryEntry[];
    currency?: string;
    nextPerDaySalary?: number;
    nextBaseSalary?: number;
    effectiveDateInput?: Date | string;
    explicitHistory?: ISalaryHistoryEntry[];
    earliestAnchorDate?: Date;
}

/**
 * Pure domain helper for managing employee salary history revisions without
 * retroactively overwriting past payroll weeks.
 */
export class SalaryHistoryHelper {
    /**
     * Normalizes a date or YYYY-MM-DD / ISO string to UTC midnight so date comparisons
     * against payroll period start dates are invariant to time-of-day.
     */
    public static normalizeToUtcDay(input?: Date | string): Date {
        if (typeof input === 'string') {
            const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
            if (isoMatch) {
                const year = Number(isoMatch[1]);
                const month = Number(isoMatch[2]) - 1;
                const day = Number(isoMatch[3]);
                return new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
            }
            const parsed = new Date(input);
            if (!Number.isNaN(parsed.getTime())) {
                return new Date(
                    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0)
                );
            }
        } else if (input instanceof Date && !Number.isNaN(input.getTime())) {
            return new Date(
                Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate(), 0, 0, 0, 0)
            );
        }

        const now = new Date();
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    }

    /**
     * Returns the UTC Monday start of the ISO week containing the supplied date,
     * ensuring mid-week hires resolve cleanly for their first Mon-Sun payroll period.
     */
    public static getUtcWeekStart(input?: Date | string): Date {
        const utcDay = this.normalizeToUtcDay(input);
        const dayOfWeek = utcDay.getUTCDay(); // 0=Sun, 1=Mon, ...
        const daysSinceMonday = (dayOfWeek + 6) % 7;
        return new Date(utcDay.getTime() - daysSinceMonday * MS_PER_DAY);
    }

    /**
     * Creates the initial salary history entry when hiring an employee.
     */
    public static buildInitialSalaryHistory(params: InitialSalaryHistoryParams): ISalaryHistoryEntry[] {
        const initialAmount =
            params.perDaySalary && params.perDaySalary > 0
                ? params.perDaySalary
                : params.baseSalary && params.baseSalary > 0
                  ? params.baseSalary
                  : 0;

        if (initialAmount <= 0) {
            return [];
        }

        return [
            {
                amount: initialAmount,
                currency: params.currency || 'INR',
                effective_date: this.getUtcWeekStart(params.effectiveDate),
                created_at: new Date(),
            },
        ];
    }

    /**
     * Determines whether an update changes the employee's active pay rate.
     */
    public static didPayRateChange(params: {
        previousPerDaySalary?: number;
        previousBaseSalary?: number;
        nextPerDaySalary?: number;
        nextBaseSalary?: number;
    }): boolean {
        const prevPerDay = params.previousPerDaySalary ?? 0;
        const prevBase = params.previousBaseSalary ?? 0;

        if (params.nextPerDaySalary !== undefined) {
            return params.nextPerDaySalary !== prevPerDay;
        }
        if (params.nextBaseSalary !== undefined) {
            return params.nextBaseSalary !== prevBase;
        }
        return false;
    }

    /**
     * Produces the updated salary_history array when explicit edits or pay rate changes occur.
     * Returns undefined if neither explicit history nor pay rate changed.
     */
    public static resolveSalaryHistoryOnUpdate(
        params: ResolveSalaryHistoryParams
    ): ISalaryHistoryEntry[] | undefined {
        const hasExplicitHistory = Array.isArray(params.explicitHistory);
        const payChanged = this.didPayRateChange(params);

        if (!hasExplicitHistory && !payChanged) {
            return undefined;
        }

        const baseHistory: ISalaryHistoryEntry[] = (
            hasExplicitHistory ? params.explicitHistory! : params.previousHistory || []
        ).map((entry) => ({
            amount: entry.amount,
            currency: entry.currency || params.currency || 'INR',
            effective_date: entry.effective_date,
            ...(entry.end_date ? { end_date: entry.end_date } : {}),
            created_at: entry.created_at || new Date(),
        }));

        if (!payChanged) {
            return baseHistory;
        }

        const prevPerDay = params.previousPerDaySalary ?? 0;
        const prevBase = params.previousBaseSalary ?? 0;
        const oldAmount = prevPerDay > 0 ? prevPerDay : prevBase;

        const newAmount =
            params.nextPerDaySalary !== undefined && params.nextPerDaySalary > 0
                ? params.nextPerDaySalary
                : params.nextBaseSalary || 0;

        const effectiveDate = this.normalizeToUtcDay(params.effectiveDateInput);
        const effectiveMs = effectiveDate.getTime();
        const currency = params.currency || 'INR';

        // Preserve previous rate as a baseline entry if nothing in history covers prior weeks,
        // otherwise PayrollCalculator.getEffectiveSalary falls back to the new emp.per_day_salary.
        const hasPriorBaseline = baseHistory.some((entry) => {
            if (entry.end_date || !entry.effective_date) return false;
            return this.normalizeToUtcDay(entry.effective_date).getTime() < effectiveMs;
        });

        if (!hasPriorBaseline && oldAmount > 0 && newAmount !== oldAmount) {
            const dayBeforeEffective = new Date(effectiveMs - MS_PER_DAY);
            const anchorDay = params.earliestAnchorDate
                ? this.normalizeToUtcDay(params.earliestAnchorDate)
                : dayBeforeEffective;
            const baselineDate =
                anchorDay.getTime() < dayBeforeEffective.getTime() ? anchorDay : dayBeforeEffective;

            baseHistory.push({
                amount: oldAmount,
                currency,
                effective_date: baselineDate,
                created_at: new Date(),
            });
        }

        const newEntry: ISalaryHistoryEntry = {
            amount: newAmount,
            currency,
            effective_date: effectiveDate,
            created_at: new Date(),
        };

        // Replace an existing open-ended revision on the exact same effective UTC day cleanly.
        const sameDayIndex = baseHistory.findIndex(
            (entry) =>
                !entry.end_date &&
                entry.effective_date &&
                this.normalizeToUtcDay(entry.effective_date).getTime() === effectiveMs
        );

        if (sameDayIndex >= 0) {
            baseHistory[sameDayIndex] = newEntry;
        } else {
            baseHistory.push(newEntry);
        }

        return baseHistory;
    }
}
