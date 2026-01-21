import mongoose, { Schema, Document } from 'mongoose';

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

export interface IPayrollRecord extends Document {
    payroll_period_id: mongoose.Types.ObjectId;
    employee_id: mongoose.Types.ObjectId;
    base_salary: number;
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    timesheet: {
        date: string;
        startTime: string;
        endTime: string;
        breakMinutes: number;
        isTravel: boolean;
        normalHours: number;
        otHours: number;
        dailyEarnings: number;
    }[];
    advance_entries: {
        id: string;
        amount: number;
        reason: string;
        date: string;
    }[];
    status: 'DRAFT' | 'APPROVED' | 'PAID';
    processed_loan_deduction: number;
    opening_loan_balance: number;
    closing_loan_balance: number;
    createdAt: Date;
    updatedAt: Date;
}

const PayrollRecordSchema: Schema = new Schema({
    payroll_period_id: { type: Schema.Types.ObjectId, ref: 'PayrollPeriod', required: true },
    employee_id: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    base_salary: { type: Number, required: true },
    total_additions: { type: Number, default: 0 },
    total_deductions: { type: Number, default: 0 },
    net_pay: { type: Number, required: true },
    timesheet: [{
        date: String,
        startTime: String,
        endTime: String,
        breakMinutes: Number,
        isTravel: Boolean,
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
    status: { type: String, enum: ['DRAFT', 'APPROVED', 'PAID'], default: 'DRAFT' },
    processed_loan_deduction: { type: Number, default: 0 },
    opening_loan_balance: { type: Number, default: 0 },
    closing_loan_balance: { type: Number, default: 0 }
}, {
    timestamps: true
});

export const PayrollPeriod = mongoose.model<IPayrollPeriod>('PayrollPeriod', PayrollPeriodSchema);
export const PayrollRecord = mongoose.model<IPayrollRecord>('PayrollRecord', PayrollRecordSchema);
