import mongoose, { Schema, Document } from 'mongoose';
import { IEmployee } from './Employee';

export interface ITimesheetEntry {
    date: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    isTravel: boolean;
    travelStartTime?: string;
    travelEndTime?: string;
    otStartTime?: string;
    otEndTime?: string;
    normalHours: number;
    otHours: number;
    dailyEarnings: number;
}

export interface IAdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

export interface IPayrollPeriod extends Document {
    start_date: Date;
    end_date: Date;
    status: 'OPEN' | 'LOCKED' | 'PAID';
    createdAt: Date;
    updatedAt: Date;
}

const PayrollPeriodSchema: Schema = new Schema({
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    status: { type: String, enum: ['OPEN', 'LOCKED', 'PAID'], default: 'OPEN' }
}, {
    timestamps: true
});

// Unique date-range index prevents duplicate payroll periods for the same cycle
PayrollPeriodSchema.index({ start_date: 1, end_date: 1 }, { unique: true });

export interface IPayrollRecord extends Document {
    payroll_period_id: mongoose.Types.ObjectId;
    employee_id: mongoose.Types.ObjectId;
    base_salary: number;
    adjusted_base_salary: number;
    total_additions: number;
    total_deductions: number;
    deduction_this_period: number;
    loan_emi_amount: number;
    net_pay: number;
    accumulated_bonus: number;
    total_present_days_till_date: number;
    bonus_amount_till_date: number;
    // Carry Forward REMOVED
    manual_additions: number;
    manual_deductions: number;
    manual_reason: string;
    timesheet: ITimesheetEntry[];
    advance_entries: IAdvanceEntry[];
    status: 'DRAFT' | 'APPROVED' | 'PAID';
    createdAt: Date;
    updatedAt: Date;
}

export interface IPopulatedPayrollRecord extends Omit<IPayrollRecord, 'payroll_period_id' | 'employee_id'> {
    payroll_period_id: IPayrollPeriod;
    employee_id: IEmployee;
}

const PayrollRecordSchema: Schema = new Schema({
    payroll_period_id: { type: Schema.Types.ObjectId, ref: 'PayrollPeriod', required: true },
    employee_id: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    base_salary: { type: Number, required: true, min: [0, 'Base salary cannot be negative'] },
    adjusted_base_salary: { type: Number, default: 0, min: [0, 'Adjusted base salary cannot be negative'] },
    total_additions: { type: Number, default: 0, min: [0, 'Total additions cannot be negative'] },
    total_deductions: { type: Number, default: 0, min: [0, 'Total deductions cannot be negative'] },
    deduction_this_period: { type: Number, default: 0, min: [0, 'Deduction this period cannot be negative'] },
    loan_emi_amount: { type: Number, default: 0, min: [0, 'Loan EMI amount cannot be negative'] },
    accumulated_bonus: { type: Number, default: 0 },
    // Cumulative Bonus Fields
    total_present_days_till_date: { type: Number, default: 0, min: [0, 'Present days cannot be negative'] },
    bonus_amount_till_date: { type: Number, default: 0, min: [0, 'Bonus amount cannot be negative'] },

    // Carry Forward REMOVED

    manual_additions: { type: Number, default: 0 },
    manual_deductions: { type: Number, default: 0 },
    manual_reason: { type: String, default: '' },
    net_pay: { type: Number, required: true },
    timesheet: [{
        date: String,
        startTime: String,
        endTime: String,
        breakMinutes: Number,
        isTravel: Boolean,
        travelStartTime: String,
        travelEndTime: String,
        otStartTime: String,
        otEndTime: String,
        normalHours: Number,
        otHours: Number,
        dailyEarnings: Number
    }],
    advance_entries: [{
        id: String,
        amount: Number,
        reason: String,
        date: String
    }],
    status: { type: String, enum: ['DRAFT', 'APPROVED', 'PAID'], default: 'DRAFT' }
}, {
    timestamps: true
});

// Compound unique index ensuring an employee can never have duplicate payslips in the same period
PayrollRecordSchema.index({ payroll_period_id: 1, employee_id: 1 }, { unique: true });

// Index for fast payslip history lookup by employee
PayrollRecordSchema.index({ employee_id: 1, createdAt: -1 });

export const PayrollPeriod = mongoose.model<IPayrollPeriod>('PayrollPeriod', PayrollPeriodSchema);
export const PayrollRecord = mongoose.model<IPayrollRecord>('PayrollRecord', PayrollRecordSchema);
