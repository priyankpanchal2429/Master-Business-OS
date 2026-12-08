import { IEmployee, ISalaryHistoryEntry } from '../../../models/Employee';
import { IAdvanceEntry, ITimesheetEntry } from '../../../models/Payroll';

export interface IDailyEarningsResult {
    normalHours: number;
    otHours: number;
    earnings: number;
}

export interface IRecordTotalsInput {
    timesheet?: ITimesheetEntry[];
    advance_entries?: IAdvanceEntry[];
    loan_emi_amount?: number;
    manual_additions?: number;
    manual_deductions?: number;
}

export interface IRecordTotalsResult {
    hourlyRate: number;
    processedTimesheet: ITimesheetEntry[];
    totalBasicPay: number;
    totalOTPay: number;
    advanceTotal: number;
    loanEmiAmount: number;
    adjustedBasicPay: number;
    totalAdditions: number;
    totalDeductions: number;
    netPay: number;
}

export type EmployeeSalaryProfile = IEmployee | (Partial<IEmployee> & {
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    per_day_salary?: number;
    base_salary?: number;
    salary_history?: Partial<ISalaryHistoryEntry>[];
});

/**
 * Pure Mathematical Calculation Engine for Payroll
 * Contains ZERO database calls and zero side effects.
 * 100% deterministic and unit-testable.
 */
export class PayrollCalculator {
    /**
     * Resolves the effective salary for an employee as of a specific date,
     * taking into account date ranges and descending effective dates from salary history.
     */
    public static getEffectiveSalary(
        emp: EmployeeSalaryProfile,
        periodStartDate: Date | string
    ): number {
        const pDate = new Date(periodStartDate);

        // Safety: If no history, use current
        if (!emp.salary_history || emp.salary_history.length === 0) {
            return emp.per_day_salary || emp.base_salary || 0;
        }

        // 1. Check for Specific Date Range Match (High Priority)
        const rangeMatch = emp.salary_history.find((rec: Partial<ISalaryHistoryEntry>) => {
            if (!rec.effective_date || !rec.end_date) return false;
            const start = new Date(rec.effective_date);
            const end = new Date(rec.end_date);
            return pDate >= start && pDate <= end;
        });

        if (rangeMatch && rangeMatch.amount !== undefined) {
            return rangeMatch.amount;
        }

        // 2. Standard Logic (Descending Effective Date)
        const sorted = [...emp.salary_history].sort((a: Partial<ISalaryHistoryEntry>, b: Partial<ISalaryHistoryEntry>) =>
            new Date(b.effective_date || 0).getTime() - new Date(a.effective_date || 0).getTime()
        );

        const match = sorted.find((rec: Partial<ISalaryHistoryEntry>) => {
            if (!rec.effective_date) return false;
            const startDate = new Date(rec.effective_date);
            if (rec.end_date && pDate > new Date(rec.end_date)) return false;
            return startDate <= pDate;
        });

        if (match && match.amount !== undefined) {
            return match.amount;
        }

        return emp.per_day_salary || emp.base_salary || 0;
    }

    /**
     * Converts a time string (e.g., "09:00", "9:30am", "6:00pm", "18:00") into a decimal hour number.
     */
    public static timeToDecimal(time: string): number {
        if (!time) return 0;
        const clean = time.toLowerCase().trim();
        const [hStr, mStr] = clean.split(':');

        let offset = 0;
        let cleanM = mStr || '';
        let cleanH = hStr || '0';

        if (cleanM && cleanM.includes('pm')) {
            offset = 12;
            cleanM = cleanM.replace('pm', '');
        } else if (cleanM && cleanM.includes('am')) {
            cleanM = cleanM.replace('am', '');
        } else if (cleanH.includes('pm')) {
            offset = 12;
            cleanH = cleanH.replace('pm', '');
        } else if (cleanH.includes('am')) {
            cleanH = cleanH.replace('am', '');
        }

        let h = Number(cleanH);
        const m = Number(cleanM) || 0;

        if (offset === 12 && h < 12) h += 12;
        if (clean.includes('am') && h === 12) h = 0;

        return h + m / 60;
    }

    /**
     * Converts a decimal hour representation into an HH:MM string.
     */
    public static decimalToTime(decimal: number): string {
        if (decimal <= 0 || isNaN(decimal)) return '00:00';
        const hours = Math.floor(decimal);
        const minutes = Math.round((decimal - hours) * 60);
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }

    /**
     * Calculates the hourly wage based on employee shift definitions and effective salary.
     */
    public static getHourlyRate(
        emp: EmployeeSalaryProfile,
        periodStartDate?: Date | string
    ): number {
        let hoursPerDay = 8; // Standard 8hr fallback

        if (emp.shift_start_time && emp.shift_end_time) {
            const start = this.timeToDecimal(emp.shift_start_time);
            let end = this.timeToDecimal(emp.shift_end_time);
            if (end < start) end += 24; // Cross midnight

            const grossDuration = end - start;
            const breakHours = (emp.break_time || 60) / 60;
            hoursPerDay = Math.max(0, grossDuration - breakHours);
        }

        if (hoursPerDay === 0) return 0;

        const effectiveSalary = periodStartDate
            ? this.getEffectiveSalary(emp, periodStartDate)
            : (emp.per_day_salary || emp.base_salary || 0);

        if ((emp.per_day_salary || 0) > 0) {
            return effectiveSalary / hoursPerDay;
        }

        // Standard fixed monthly salary (26 working days)
        return (effectiveSalary / 26) / hoursPerDay;
    }

    /**
     * Calculates daily regular hours, overtime hours, and total earnings for a single timesheet record.
     */
    private static readonly DINNER_BREAK_START_HOUR = 20; // 8:00 PM
    private static readonly DINNER_BREAK_END_HOUR = 21; // 9:00 PM
    private static readonly GRACE_ELIGIBLE_SHIFT_START_MINUTES = 8 * 60 + 15; // 8:15 AM
    private static readonly GRACE_ELIGIBLE_SHIFT_END_MINUTES = 18 * 60; // 6:00 PM
    private static readonly MORNING_GRACE_MINUTES = 10; // Until 8:25 AM

    /**
     * Checks whether the employee's assigned shift matches the official 8:15 AM – 6:00 PM window
     * eligible for the 10-minute morning grace and arrival clamping rule.
     */
    public static isMorningGraceShift(shiftStartTime?: string, shiftEndTime?: string): boolean {
        if (!shiftStartTime || !shiftEndTime) return false;
        const shiftStartMin = Math.round(this.timeToDecimal(shiftStartTime) * 60);
        const shiftEndMin = Math.round(this.timeToDecimal(shiftEndTime) * 60);
        return (
            shiftStartMin === this.GRACE_ELIGIBLE_SHIFT_START_MINUTES &&
            shiftEndMin === this.GRACE_ELIGIBLE_SHIFT_END_MINUTES
        );
    }

    /**
     * Resolves payable regular start hour (decimal) for an employee shift.
     * Applies only to 8:15 AM – 6:00 PM shifts:
     * - Early check-ins (< 8:15 AM) clamp to 8:15 AM (no extra regular pay).
     * - Check-ins within grace (8:15 AM – 8:25 AM) snap to 8:15 AM (no deduction).
     * - Check-ins after 8:25 AM deduct only minutes beyond 8:25 AM (actualStart - 10 min).
     * - Check-ins at/after 6:00 PM remain unshifted so post-shift OT yields zero regular hours.
     */
    public static resolveEffectiveRegularStart(
        rawStartDec: number,
        shiftStartTime?: string,
        shiftEndTime?: string
    ): number {
        if (!this.isMorningGraceShift(shiftStartTime, shiftEndTime)) {
            return rawStartDec;
        }

        const startMin = Math.round(rawStartDec * 60);
        if (startMin >= this.GRACE_ELIGIBLE_SHIFT_END_MINUTES) {
            return rawStartDec;
        }

        const graceCutoffMin = this.GRACE_ELIGIBLE_SHIFT_START_MINUTES + this.MORNING_GRACE_MINUTES;
        if (startMin <= graceCutoffMin) {
            return this.GRACE_ELIGIBLE_SHIFT_START_MINUTES / 60;
        }

        return (startMin - this.MORNING_GRACE_MINUTES) / 60;
    }

    /**
     * Calculates net automatic overtime hours for a post-shift interval [startDec, endDec],
     * deducting overlap with the fixed 8:00 PM - 9:00 PM dinner break.
     */
    public static calculateAutoOTWithDinnerBreak(startDec: number, endDec: number): number {
        if (endDec <= startDec) return 0;
        const grossOT = endDec - startDec;
        const dinnerOverlap = Math.max(
            0,
            Math.min(endDec, this.DINNER_BREAK_END_HOUR) - Math.max(startDec, this.DINNER_BREAK_START_HOUR)
        );
        return Math.max(0, grossOT - dinnerOverlap);
    }

    public static calculateDailyEarnings(
        emp: EmployeeSalaryProfile,
        dayRecord: ITimesheetEntry,
        hourlyRate: number
    ): IDailyEarningsResult {
        const regularStart = dayRecord.startTime;
        const regularEnd = dayRecord.endTime;
        const travelStart = dayRecord.travelStartTime;
        const travelEnd = dayRecord.travelEndTime;
        const otStart = dayRecord.otStartTime;
        const otEnd = dayRecord.otEndTime;

        if (!regularStart && !travelStart && !otStart) {
            return { normalHours: 0, otHours: 0, earnings: 0 };
        }

        const breakMinutes = (dayRecord.breakMinutes !== undefined && dayRecord.breakMinutes !== null)
            ? dayRecord.breakMinutes
            : (emp.break_time || 60);
        const shiftStartStr = (emp as { shift_start_time?: string }).shift_start_time;
        const shiftEndStr = (emp as { shift_end_time?: string }).shift_end_time || '18:00';
        const shiftEndDec = this.timeToDecimal(shiftEndStr) || 18;

        // 1. Regular Hours (capped at shift end) + Auto-OT (post-shift minus 8:00-9:00 PM dinner break)
        let regularHours = 0;
        let autoOTHours = 0;
        if (regularStart && regularEnd) {
            const rStart = this.timeToDecimal(regularStart);
            let rEnd = this.timeToDecimal(regularEnd);
            if (rEnd < rStart) rEnd += 24;

            if (rEnd > rStart) {
                const effectiveRegStart = this.resolveEffectiveRegularStart(rStart, shiftStartStr, shiftEndStr);
                const effectiveRegEnd = Math.min(rEnd, shiftEndDec);
                const grossRegular = Math.max(0, effectiveRegEnd - effectiveRegStart);
                const breakHours = breakMinutes / 60;
                regularHours = Math.max(0, grossRegular - breakHours);

                // Post-shift auto-OT always uses raw punch start, never grace-adjusted start
                const effectiveOTStart = Math.max(rStart, shiftEndDec);
                autoOTHours = this.calculateAutoOTWithDinnerBreak(effectiveOTStart, rEnd);
            }
        }

        // 2. Travel Hours (1x Rate)
        let travelHours = 0;
        if (travelStart && travelEnd) {
            const tStart = this.timeToDecimal(travelStart);
            let tEnd = this.timeToDecimal(travelEnd);
            if (tEnd < tStart) tEnd += 24;
            travelHours = Math.max(0, tEnd - tStart);
        }

        // 3. Overtime Hours (1.5x Rate)
        // Explicit Overtime box (otStart..otEnd) bypasses the 8:00-9:00 PM dinner deduction;
        // Auto-OT (regular shift past shift_end_time) applies the 8:00-9:00 PM dinner deduction.
        let otHours = 0;
        if (otStart && otEnd) {
            const oStart = this.timeToDecimal(otStart);
            let oEnd = this.timeToDecimal(otEnd);
            if (oEnd < oStart) oEnd += 24;
            otHours = Math.max(0, oEnd - oStart);
        }
        otHours += autoOTHours;

        // 4. Totals
        const normalHours = regularHours + travelHours;
        const normalPay = normalHours * hourlyRate;
        const overtimePay = otHours * (hourlyRate * 1.5);

        return {
            normalHours: Number(normalHours.toFixed(2)),
            otHours: Number(otHours.toFixed(2)),
            earnings: Number((normalPay + overtimePay).toFixed(2))
        };
    }

    /**
     * Computes full period timesheet earnings, deductions, and net pay for a payroll record.
     * Single source of truth shared across timesheet saves, punch sync, and analytics.
     */
    public static calculateRecordTotals(
        emp: EmployeeSalaryProfile,
        record: IRecordTotalsInput,
        periodStartDate?: Date | string
    ): IRecordTotalsResult {
        const hourlyRate = this.getHourlyRate(emp, periodStartDate);
        let totalBasicPay = 0;
        let totalOTPay = 0;

        const processedTimesheet = (record.timesheet || []).map((day: ITimesheetEntry) => {
            const stats = this.calculateDailyEarnings(emp, day, hourlyRate);
            totalBasicPay += stats.normalHours * hourlyRate;
            totalOTPay += stats.otHours * (hourlyRate * 1.5);

            return {
                ...day,
                normalHours: stats.normalHours,
                otHours: stats.otHours,
                dailyEarnings: stats.earnings
            };
        });

        const advanceTotal = (record.advance_entries || []).reduce(
            (sum: number, entry: IAdvanceEntry) => sum + Math.max(0, Number(entry.amount) || 0),
            0
        );
        const loanEmiAmount = Math.max(0, Number(record.loan_emi_amount) || 0);
        const manualAdditions = Number(record.manual_additions) || 0;
        const manualDeductions = Number(record.manual_deductions) || 0;

        const adjustedBasicPay = Math.max(0, totalBasicPay - loanEmiAmount);
        const totalAdditions = manualAdditions;
        const totalDeductions = manualDeductions + advanceTotal;
        const netPay = Math.round((totalBasicPay + totalOTPay + totalAdditions) - (loanEmiAmount + totalDeductions));

        return {
            hourlyRate,
            processedTimesheet,
            totalBasicPay,
            totalOTPay,
            advanceTotal,
            loanEmiAmount,
            adjustedBasicPay,
            totalAdditions,
            totalDeductions,
            netPay
        };
    }
}
