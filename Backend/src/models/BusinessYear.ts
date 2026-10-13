import mongoose, { Schema, Document } from 'mongoose';

export type BusinessYearStatus = 'ACTIVE' | 'CLOSED' | 'UPCOMING';

export interface IBusinessYear extends Document {
    name: string;
    startDate: Date;
    endDate: Date | null;
    status: BusinessYearStatus;
    freezeStartDate?: Date | null;
    freezeEndDate?: Date | null;
    isCurrent: boolean;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const BusinessYearSchema: Schema = new Schema(
    {
        name: { type: String, required: true, unique: true, trim: true },
        startDate: { type: Date, required: true },
        endDate: { type: Date, default: null },
        status: {
            type: String,
            enum: ['ACTIVE', 'CLOSED', 'UPCOMING'],
            default: 'UPCOMING',
            required: true,
        },
        freezeStartDate: { type: Date, default: null },
        freezeEndDate: { type: Date, default: null },
        isCurrent: { type: Boolean, default: false },
        notes: { type: String, trim: true },
    },
    {
        timestamps: true,
    }
);

// Ensure only one year is marked as isCurrent: true
BusinessYearSchema.index({ isCurrent: 1 });

export default mongoose.model<IBusinessYear>('BusinessYear', BusinessYearSchema);
