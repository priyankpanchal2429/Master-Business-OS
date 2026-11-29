import mongoose, { Document, Schema } from 'mongoose';

export type FloorOrderStatus = 'PENDING' | 'ORDERED';

export interface IFloorOrder extends Document {
    inventory_item_id?: mongoose.Types.ObjectId | null;
    item_name: string;
    sku: string;
    model_number: string;
    size: string;
    vendor_name: string;
    quantity: number;
    notes: string;
    status: FloorOrderStatus;
    requested_by: string;
    ordered_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const FloorOrderSchema = new Schema<IFloorOrder>(
    {
        inventory_item_id: {
            type: Schema.Types.ObjectId,
            ref: 'InventoryItem',
            default: null
        },
        item_name: {
            type: String,
            required: [true, 'Item name is required'],
            trim: true
        },
        sku: {
            type: String,
            trim: true,
            default: ''
        },
        model_number: {
            type: String,
            trim: true,
            default: ''
        },
        size: {
            type: String,
            trim: true,
            default: ''
        },
        vendor_name: {
            type: String,
            trim: true,
            default: 'Unassigned Vendor'
        },
        quantity: {
            type: Number,
            required: [true, 'Quantity is required'],
            min: [1, 'Quantity must be at least 1']
        },
        notes: {
            type: String,
            trim: true,
            default: ''
        },
        status: {
            type: String,
            enum: ['PENDING', 'ORDERED'],
            default: 'PENDING'
        },
        requested_by: {
            type: String,
            trim: true,
            default: 'Workshop Manager'
        },
        ordered_at: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

FloorOrderSchema.index({ status: 1, vendor_name: 1, createdAt: -1 });

export default mongoose.model<IFloorOrder>('FloorOrder', FloorOrderSchema);
