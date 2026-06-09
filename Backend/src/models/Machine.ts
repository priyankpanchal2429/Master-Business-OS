import mongoose, { Schema, Document } from 'mongoose';

export interface IMachine extends Document {
    name: string;
    description?: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const MachineSchema: Schema = new Schema({
    name: { type: String, required: true, unique: true },
    description: { type: String },
    isActive: { type: Boolean, default: true }
}, {
    timestamps: true
});

export const Machine = mongoose.model<IMachine>('Machine', MachineSchema);
