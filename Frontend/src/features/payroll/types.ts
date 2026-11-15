import { DailyWorkRecord } from './salary-utils';

export interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    email?: string;
    role: string;
    status: string;
    department: string;
    profile_picture?: string;
    mobile_number?: string;
    per_day_salary?: number;
    base_salary?: number;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    loan_active?: boolean;
    loan_weekly_deduction?: number;
    loan_balance_amount?: number;
    loan_total_amount?: number;
    sequence?: number;
}

export interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

export interface PayrollPeriodInfo {
    start: Date;
    end: Date;
    payDate: Date;
    label: string;
    startStr: string;
    endStr: string;
    payDateStr: string;
}

export interface PayrollEmployeeData {
    records: DailyWorkRecord[];
    advanceEntries: AdvanceEntry[];
    loanEmiAmount?: number;
    loanOpeningBalance?: number;
    manualAdditions?: number;
    manualDeductions?: number;
    manualReason?: string;
    accumulatedBonus?: number;
    pastBonusStats?: { days: number; paid: number };
    total_present_days_till_date?: number;
    bonus_amount_till_date?: number;
}

export interface CalculatedEmployeeTotals {
    grossPay: number;
    totalBasicPay: number;
    totalOTPay: number;
    totalOTHours: number;
    advanceDeduction: number;
    loanDeduction: number;
    manualAdditions: number;
    manualDeductions: number;
    netPay: number;
    presentDays: number;
}

export interface PayslipRecord {
    id: string;
    employee_id: string;
    first_name: string;
    last_name: string;
    email?: string;
    job_title?: string;
    department?: string;
    employee_status?: string;
    period_start: string;
    period_end: string;
    base_salary: number;
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    status: 'PAID' | 'DRAFT' | 'APPROVED';
    payment_date?: string;
    profile_picture?: string;
    mobile_number?: string;
}

