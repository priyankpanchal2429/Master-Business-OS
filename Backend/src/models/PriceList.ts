import mongoose, { Schema, Document } from 'mongoose';

export interface IQuotationRowItem {
    item_id?: string;
    name: string;
    size: string;
    model_number: string;
    qty: number;
    purchasePrice: number;
    unit_price: number;
    gst_rate: number;
    margin_rate: number;
}

export interface IMachineSection {
    id: string;
    machineType: string;
    modelNumber: string;
    items: IQuotationRowItem[];
}

export interface IPriceList extends Document {
    price_list_no: string;
    customer_name: string;
    location?: string;
    date: string;
    sections: IMachineSection[];
    createdAt?: Date;
    updatedAt?: Date;
}

const QuotationRowItemSchema = new Schema({
    item_id: { type: String },
    name: { type: String, required: true },
    size: { type: String },
    model_number: { type: String },
    qty: { type: Number, required: true, default: 1 },
    purchasePrice: { type: Number, required: true, default: 0 },
    unit_price: { type: Number, required: true, default: 0 },
    gst_rate: { type: Number, required: true, default: 18 },
    margin_rate: { type: Number, required: true, default: 20 }
}, { _id: false });

const MachineSectionSchema = new Schema({
    id: { type: String },
    machineType: { type: String, required: true },
    modelNumber: { type: String },
    items: [QuotationRowItemSchema]
}, { _id: false });

const PriceListSchema: Schema = new Schema({
    price_list_no: { type: String, required: true, trim: true },
    customer_name: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    date: { type: String, required: true },
    sections: [MachineSectionSchema]
}, {
    timestamps: true
});

PriceListSchema.index({ createdAt: -1 });
PriceListSchema.index({ price_list_no: 1 });

export const PriceList = mongoose.model<IPriceList>('PriceList', PriceListSchema);
