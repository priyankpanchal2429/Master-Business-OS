import mongoose, { Schema, Document } from 'mongoose';

// ---------------------------------------------------------
// 1. LOAN MODEL (Disbursements)
// Tracks the actual money given to the employee.
// ---------------------------------------------------------

export interface ILoan extends Document {
    employeeId: mongoose.Types.ObjectId;
    amount: number;
    date: Date;
    reason?: string;
    status: 'ACTIVE' | 'CLOSED';
    createdAt: Date;
    updatedAt: Date;
}

const LoanSchema: Schema = new Schema({
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    amount: { type: Number, required: true },
    date: { type: Date, required: true },
    reason: { type: String },
    status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' }
}, {
    timestamps: true
});

// Compound index for fast employee loans history and date-range queries
LoanSchema.index({ employeeId: 1, date: 1 });

export const Loan = mongoose.model<ILoan>('Loan', LoanSchema);

// ---------------------------------------------------------
// 2. LOAN LEDGER MODEL (Period Record)
// Tracks the state of the loan for a specific bi-weekly period.
// ---------------------------------------------------------

export interface ILoanLedger extends Document {
    employeeId: mongoose.Types.ObjectId;
    // We link to the Period via start/end dates for flexibility, 
    // or we could link to a PayrollPeriod ID if one exists. 
    // Given the prompt implies periods are determined by date, keeping dates is safe.
    periodStartDate: Date;
    periodEndDate: Date;

    openingBalance: number;     // Carried from prev + New Loans
    newLoanTotal: number;       // Helper: How much was added in this period
    deductionAmount: number;    // Manual Input
    closingBalance: number;     // opening - deduction

    isFinalized: boolean;       // Locks the record
    createdAt: Date;
    updatedAt: Date;
}

const LoanLedgerSchema: Schema = new Schema({
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    periodStartDate: { type: Date, required: true },
    periodEndDate: { type: Date, required: true },

    openingBalance: { type: Number, required: true, default: 0 },
    newLoanTotal: { type: Number, required: true, default: 0 },
    deductionAmount: { type: Number, required: true, default: 0 },
    closingBalance: { type: Number, required: true, default: 0 },

    isFinalized: { type: Boolean, default: false }
}, {
    timestamps: true
});

// Compound index to ensure one ledger per employee per period
LoanLedgerSchema.index({ employeeId: 1, periodStartDate: 1, periodEndDate: 1 }, { unique: true });

// Index for fast previous period closing balance resolution
LoanLedgerSchema.index({ employeeId: 1, periodEndDate: -1 });

export const LoanLedger = mongoose.model<ILoanLedger>('LoanLedger', LoanLedgerSchema);
