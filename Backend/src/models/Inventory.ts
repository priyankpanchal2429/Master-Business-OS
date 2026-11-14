import mongoose, { Schema, Document } from 'mongoose';

export interface IInventoryItem extends Document {
    sku: string;
    name: string;
    description?: string;
    current_stock: number;
    unit_price: number;
    reorder_level: number;
    image_url?: string;
    category?: string;
    vendor_id?: mongoose.Types.ObjectId;
    vendor_name?: string;
    hsn_code?: string;
    in_use?: string;
    size?: string;
    model_number?: string;
    gst_rate?: number;
    margin_rate?: number;
    deleted_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const InventoryItemSchema: Schema = new Schema({
    sku: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String },
    current_stock: { type: Number, default: 0 },
    unit_price: { type: Number, required: true },
    reorder_level: { type: Number, default: 5 },
    image_url: { type: String },
    category: { type: String },
    vendor_id: { type: Schema.Types.ObjectId, ref: 'Vendor' },
    vendor_name: { type: String },
    hsn_code: { type: String },
    in_use: { type: String },
    size: { type: String },
    model_number: { type: String },
    gst_rate: { type: Number, default: 18 },
    margin_rate: { type: Number, default: 20 },
    deleted_at: { type: Date, default: null }
}, {
    timestamps: true
});

// Fast active catalog item search
InventoryItemSchema.index({ deleted_at: 1, name: 1 });

export interface IInventoryTransaction extends Document {
    item_id: mongoose.Types.ObjectId;
    transaction_type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reference_id?: string;
    notes?: string;
    createdAt: Date;
}

const InventoryTransactionSchema: Schema = new Schema({
    item_id: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
    transaction_type: { type: String, enum: ['IN', 'OUT', 'ADJUSTMENT'], required: true },
    quantity: { type: Number, required: true },
    reference_id: { type: String },
    notes: { type: String }
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

// Fast stock movement ledger history by item
InventoryTransactionSchema.index({ item_id: 1, createdAt: -1 });

export const InventoryItem = mongoose.model<IInventoryItem>('InventoryItem', InventoryItemSchema);
export const InventoryTransaction = mongoose.model<IInventoryTransaction>('InventoryTransaction', InventoryTransactionSchema);
