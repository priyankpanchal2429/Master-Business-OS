import mongoose, { Document, Schema } from 'mongoose';

export interface IFactoryHoliday extends Document {
    date: string; // YYYY-MM-DD
    name: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const FactoryHolidaySchema: Schema = new Schema(
    {
        date: { type: String, required: true, unique: true, trim: true },
        name: { type: String, required: true, trim: true },
        notes: { type: String, default: '', trim: true }
    },
    { timestamps: true }
);

FactoryHolidaySchema.index({ date: 1 }, { unique: true });

export const FactoryHoliday = mongoose.model<IFactoryHoliday>('FactoryHoliday', FactoryHolidaySchema);
