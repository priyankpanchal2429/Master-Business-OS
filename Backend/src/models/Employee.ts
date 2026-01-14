import mongoose, { Schema, Document } from 'mongoose';

export interface IEmployee extends Document {
    user_id: mongoose.Types.ObjectId;
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
    // New Fields
    profile_picture?: string;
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

    // Loan Fields
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    loan_active?: boolean;
    loan_start_date?: Date;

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

    // New Fields
    profile_picture: { type: String },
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

    // Loan Fields
    loan_total_amount: { type: Number, default: 0 },
    loan_balance_amount: { type: Number, default: 0 },
    loan_weekly_deduction: { type: Number, default: 0 },
    loan_active: { type: Boolean, default: false },
    loan_start_date: { type: Date },

    deleted_at: { type: Date, default: null }
}, {
    timestamps: true
});

export default mongoose.model<IEmployee>('Employee', EmployeeSchema);
