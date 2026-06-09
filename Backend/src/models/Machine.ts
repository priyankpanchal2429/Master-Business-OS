import mongoose, { Schema, Document } from 'mongoose';

export interface IMachine extends Document {
    name: string;
    description?: string;
    sort_order: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const MachineSchema: Schema = new Schema({
    name: { type: String, required: true, unique: true },
    description: { type: String },
    sort_order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true }
}, {
    timestamps: true
});

export const Machine = mongoose.model<IMachine>('Machine', MachineSchema);
