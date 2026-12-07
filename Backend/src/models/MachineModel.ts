import mongoose, { Schema, Document } from 'mongoose';

export interface IMachinePart {
    part_id: mongoose.Types.ObjectId;
    quantity_required: number;
    manual_price?: number;
    manual_size?: string;
    notes?: string;
}

export interface IMachineModel extends Document {
    machine_id: mongoose.Types.ObjectId;
    model_number: string;
    description?: string;
    parts: IMachinePart[];
    sort_order: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const MachinePartSchema = new Schema({
    part_id: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
    quantity_required: { type: Number, required: true, min: 0.01 },
    manual_price: { type: Number },
    manual_size: { type: String },
    notes: { type: String }
}, { _id: false });

const MachineModelSchema: Schema = new Schema({
    machine_id: { type: Schema.Types.ObjectId, ref: 'Machine', required: true },
    model_number: { type: String, required: true },
    description: { type: String },
    parts: [MachinePartSchema],
    sort_order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true }
}, {
    timestamps: true
});

// Ensure a model_number is unique under the same machine
MachineModelSchema.index({ machine_id: 1, model_number: 1 }, { unique: true });
MachineModelSchema.index({ machine_id: 1, isActive: 1, sort_order: 1, model_number: 1 });

export const MachineModel = mongoose.model<IMachineModel>('MachineModel', MachineModelSchema);
