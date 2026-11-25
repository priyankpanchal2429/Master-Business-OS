import mongoose, { Schema, Document } from 'mongoose';

export interface IBillRecord {
    _id?: mongoose.Types.ObjectId;
    bill_month: string; // YYYY-MM or human label e.g. "2026-11"
    due_date: string;   // YYYY-MM-DD
    amount: number;
    units_kwh?: number;
    status: 'UNPAID' | 'PAID';
    paid_at?: Date;
    notes?: string;
    recorded_at: Date;
}

export interface IElectricityMeter extends Document {
    meter_name: string;
    provider: string;
    consumer_number: string;
    connection_type: 'INDUSTRIAL' | 'COMMERCIAL' | 'RESIDENTIAL';
    current_bill?: IBillRecord;
    bill_history: IBillRecord[];
    createdAt: Date;
    updatedAt: Date;
}

const BillRecordSchema = new Schema({
    bill_month: { type: String, default: '', trim: true },
    due_date: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    units_kwh: { type: Number, default: 0, min: 0 },
    status: {
        type: String,
        enum: ['UNPAID', 'PAID'],
        default: 'UNPAID'
    },
    paid_at: { type: Date },
    notes: { type: String, default: '' },
    recorded_at: { type: Date, default: Date.now }
});

const ElectricityMeterSchema: Schema = new Schema(
    {
        meter_name: { type: String, required: true, trim: true },
        provider: { type: String, required: true, trim: true },
        consumer_number: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            index: true
        },
        connection_type: {
            type: String,
            enum: ['INDUSTRIAL', 'COMMERCIAL', 'RESIDENTIAL'],
            default: 'INDUSTRIAL'
        },
        current_bill: { type: BillRecordSchema, default: null },
        bill_history: { type: [BillRecordSchema], default: [] }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IElectricityMeter>('ElectricityMeter', ElectricityMeterSchema);
