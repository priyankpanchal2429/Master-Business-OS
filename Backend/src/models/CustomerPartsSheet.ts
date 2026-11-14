import mongoose, { Schema, Document } from 'mongoose';

export interface ISelectedPart {
    part_id: mongoose.Types.ObjectId;
    part_name: string;
    quantity: number;
    manual_size?: string;
    notes?: string;
    machine_id?: mongoose.Types.ObjectId;
    machine_name?: string;
    model_id?: mongoose.Types.ObjectId;
    model_name?: string;
}

export interface ICustomerPartsSheet extends Document {
    customer_name: string;
    contact_person: string;
    phone_number: string;
    location_name: string;
    machine_id?: mongoose.Types.ObjectId;
    model_id?: mongoose.Types.ObjectId;
    parts: ISelectedPart[];
    createdAt: Date;
    updatedAt: Date;
}

const SelectedPartSchema = new Schema({
    part_id: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
    part_name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    manual_size: { type: String },
    notes: { type: String },
    machine_id: { type: Schema.Types.ObjectId, ref: 'Machine' },
    machine_name: { type: String },
    model_id: { type: Schema.Types.ObjectId, ref: 'MachineModel' },
    model_name: { type: String }
}, { _id: false });

const CustomerPartsSheetSchema: Schema = new Schema({
    customer_name: { type: String, required: true, trim: true },
    contact_person: { type: String, trim: true },
    phone_number: { type: String, trim: true },
    location_name: { type: String, trim: true },
    machine_id: { type: Schema.Types.ObjectId, ref: 'Machine' },
    model_id: { type: Schema.Types.ObjectId, ref: 'MachineModel' },
    parts: [SelectedPartSchema]
}, {
    timestamps: true
});

// Fast customer parts sheet lookup
CustomerPartsSheetSchema.index({ customer_name: 1, createdAt: -1 });

export const CustomerPartsSheet = mongoose.model<ICustomerPartsSheet>('CustomerPartsSheet', CustomerPartsSheetSchema);
