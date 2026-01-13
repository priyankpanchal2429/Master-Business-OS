import mongoose, { Schema, Document } from 'mongoose';

export interface IEmployee extends Document {
    user_id: mongoose.Types.ObjectId;
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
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
    base_salary: { type: Number, required: true },
    deleted_at: { type: Date, default: null }
}, {
    timestamps: true
});

export default mongoose.model<IEmployee>('Employee', EmployeeSchema);
