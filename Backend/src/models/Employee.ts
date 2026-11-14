import mongoose, { Schema, Document } from 'mongoose';

export interface ISalaryHistoryEntry {
    amount: number;
    currency: string;
    effective_date: Date;
    end_date?: Date;
    created_at: Date;
}

export interface IEmployee extends Document {
    user_id: mongoose.Types.ObjectId;
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
    currency: string;
    salary_frequency: string;
    sequence?: number;

    // Loan Fields
    loan_active?: boolean;
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    // Carry Forward Balance REMOVED
    // New Fields
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    emergency_contact?: {
        name: string;
        phone: string;
    };
    shift_start_time?: string;
    shift_end_time?: string;

    per_day_salary?: number;
    date_of_birth?: Date;
    break_time?: number; // Minutes

    salary_history?: ISalaryHistoryEntry[];

    // Resignation Fields
    resign_date?: Date;
    last_working_day?: Date;
    resignation_reason?: string;
    status: 'ACTIVE' | 'RESIGNED' | 'TERMINATED' | 'ON_HOLD';
    archive_locked?: boolean;

    deleted_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const EmployeeSchema: Schema = new Schema({
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    first_name: { type: String, required: true },
    last_name: { type: String, required: true },
    job_title: { type: String },
    department: { type: String },
    base_salary: { type: Number, required: true, default: 0 },
    currency: { type: String, default: 'INR' },
    salary_frequency: { type: String, enum: ['BI-WEEKLY', 'MONTHLY'], default: 'BI-WEEKLY' },

    // Loan Configuration
    loan_active: { type: Boolean, default: false },
    loan_total_amount: { type: Number, default: 0 },
    loan_balance_amount: { type: Number, default: 0 },
    loan_weekly_deduction: { type: Number, default: 0 },

    // Sequence for custom ordering
    sequence: { type: Number, default: 0 },

    // Carry Forward Balance REMOVED

    // New Fields
    profile_picture: { type: String },
    biometric_id: { type: String, index: true, sparse: true },
    mobile_number: { type: String },
    address: { type: String },
    emergency_contact: {
        name: { type: String },
        phone: { type: String }
    },
    shift_start_time: { type: String },
    shift_end_time: { type: String },

    per_day_salary: { type: Number },
    date_of_birth: { type: Date },
    break_time: { type: Number, default: 60 },

    // Salary History
    salary_history: [
        {
            amount: { type: Number, required: true },
            currency: { type: String, default: 'INR' },
            effective_date: { type: Date, required: true },
            end_date: { type: Date }, // Optional end date for temporary rates
            created_at: { type: Date, default: Date.now }
        }
    ],

    // Resignation Fields
    resign_date: { type: Date },
    last_working_day: { type: Date },
    resignation_reason: { type: String },
    status: {
        type: String,
        enum: ['ACTIVE', 'RESIGNED', 'TERMINATED', 'ON_HOLD'],
        default: 'ACTIVE',
        index: true
    },
    archive_locked: { type: Boolean, default: false },

    deleted_at: { type: Date, default: null }
}, {
    timestamps: true
});

// Compound index for active staff queries excluding soft-deleted employees
EmployeeSchema.index({ deleted_at: 1, status: 1 });

// Fast custom sorting by workplace display sequence and name
EmployeeSchema.index({ sequence: 1, first_name: 1 });

export default mongoose.model<IEmployee>('Employee', EmployeeSchema);
