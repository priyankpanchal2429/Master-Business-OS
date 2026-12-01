import mongoose, { Schema, Document } from 'mongoose';
import { QuotationCatalogItemType, QuotationGstRate } from './QuotationCatalogItem';

export type QuotationStatus = 'draft' | 'sent' | 'approved';

export interface IQuotationLineItem {
    catalog_item_id?: string;
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
    motor_need: string;
    capacity_cattle: string;
    capacity_poultry: string;
    grinder_nets_included: string;
    qty: number;
    unit_price: number;
    gst_rate: QuotationGstRate;
}

export interface IQuotation extends Document {
    quote_no: string;
    date: string;
    valid_until: string;
    customer_name: string;
    customer_phone: string;
    customer_location: string;
    items: IQuotationLineItem[];
    discount_amount: number;
    subtotal: number;
    gst_5_total: number;
    gst_18_total: number;
    total_gst: number;
    grand_total: number;
    notes: string;
    terms: string;
    status: QuotationStatus;
    createdAt: Date;
    updatedAt: Date;
}

const QuotationLineItemSchema = new Schema<IQuotationLineItem>(
    {
        catalog_item_id: { type: String, trim: true },
        item_type: {
            type: String,
            enum: ['machine', 'accessory'],
            required: true,
            default: 'machine',
        },
        machine_category: { type: String, trim: true, default: 'General' },
        name: { type: String, required: true, trim: true },
        model_number: { type: String, trim: true, default: '' },
        description: { type: String, trim: true, default: '' },
        motor_need: { type: String, trim: true, default: '' },
        capacity_cattle: { type: String, trim: true, default: '' },
        capacity_poultry: { type: String, trim: true, default: '' },
        grinder_nets_included: { type: String, trim: true, default: '' },
        qty: { type: Number, required: true, min: 1, default: 1 },
        unit_price: { type: Number, required: true, min: 0, default: 0 },
        gst_rate: { type: Number, enum: [5, 18], required: true, default: 18 },
    },
    { _id: false }
);

const QuotationSchema = new Schema<IQuotation>(
    {
        quote_no: {
            type: String,
            required: true,
            trim: true,
        },
        date: {
            type: String,
            required: true,
            trim: true,
        },
        valid_until: {
            type: String,
            trim: true,
            default: '',
        },
        customer_name: {
            type: String,
            required: true,
            trim: true,
        },
        customer_phone: {
            type: String,
            trim: true,
            default: '',
        },
        customer_location: {
            type: String,
            trim: true,
            default: '',
        },
        items: {
            type: [QuotationLineItemSchema],
            default: [],
        },
        discount_amount: {
            type: Number,
            min: 0,
            default: 0,
        },
        subtotal: {
            type: Number,
            min: 0,
            default: 0,
        },
        gst_5_total: {
            type: Number,
            min: 0,
            default: 0,
        },
        gst_18_total: {
            type: Number,
            min: 0,
            default: 0,
        },
        total_gst: {
            type: Number,
            min: 0,
            default: 0,
        },
        grand_total: {
            type: Number,
            min: 0,
            default: 0,
        },
        notes: {
            type: String,
            trim: true,
            default: '',
        },
        terms: {
            type: String,
            trim: true,
            default: '',
        },
        status: {
            type: String,
            enum: ['draft', 'sent', 'approved'],
            default: 'draft',
        },
    },
    {
        timestamps: true,
    }
);

QuotationSchema.index({ createdAt: -1 });
QuotationSchema.index({ quote_no: 1 });
QuotationSchema.index({ status: 1, createdAt: -1 });

export const Quotation = mongoose.model<IQuotation>('Quotation', QuotationSchema);
