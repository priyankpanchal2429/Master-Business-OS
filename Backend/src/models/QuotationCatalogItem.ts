import mongoose, { Schema, Document } from 'mongoose';

export type QuotationCatalogItemType = 'machine' | 'accessory';
export type QuotationGstRate = 5 | 18;

export interface IQuotationCatalogItem extends Document {
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
    unit_price: number;
    gst_rate: QuotationGstRate;
    sort_order: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const QuotationCatalogItemSchema = new Schema<IQuotationCatalogItem>(
    {
        item_type: {
            type: String,
            enum: ['machine', 'accessory'],
            required: true,
        },
        machine_category: {
            type: String,
            trim: true,
            default: 'General',
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        model_number: {
            type: String,
            trim: true,
            default: '',
        },
        description: {
            type: String,
            trim: true,
            default: '',
        },
        unit_price: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },
        gst_rate: {
            type: Number,
            enum: [5, 18],
            default: 18,
        },
        sort_order: {
            type: Number,
            default: 0,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

QuotationCatalogItemSchema.index({
    isActive: 1,
    item_type: 1,
    machine_category: 1,
    sort_order: 1,
    name: 1,
});

export const QuotationCatalogItem = mongoose.model<IQuotationCatalogItem>(
    'QuotationCatalogItem',
    QuotationCatalogItemSchema
);
