import mongoose, { Document, Schema } from 'mongoose';

export type ProductionOrderStatus = 'ACTIVE' | 'COMPLETED';

export interface IProductionOrder extends Document {
    customer_name: string;
    phone_number: string;
    location: string;
    start_date: string; // YYYY-MM-DD
    expected_completion_date: string; // YYYY-MM-DD
    notes: string;
    status: ProductionOrderStatus;
    completed_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const ProductionOrderSchema: Schema = new Schema(
    {
        customer_name: { type: String, required: true, trim: true },
        phone_number: { type: String, default: '', trim: true },
        location: { type: String, default: '', trim: true },
        start_date: { type: String, required: true, trim: true },
        expected_completion_date: { type: String, required: true, trim: true },
        notes: { type: String, default: '', trim: true },
        status: {
            type: String,
            enum: ['ACTIVE', 'COMPLETED'],
            default: 'ACTIVE'
        },
        completed_at: { type: Date, default: null }
    },
    { timestamps: true }
);

ProductionOrderSchema.index({ expected_completion_date: 1, status: 1 });
ProductionOrderSchema.index({ start_date: 1, expected_completion_date: 1 });

export const ProductionOrder = mongoose.model<IProductionOrder>('ProductionOrder', ProductionOrderSchema);
