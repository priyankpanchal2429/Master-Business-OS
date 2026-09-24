import mongoose, { Schema, Document } from 'mongoose';

export interface ICourierSlab {
    minKg: number;
    maxKg: number;
    rate: number;
}

export interface ICourierSetting extends Document {
    courierName: string;
    defaultOriginOffice: string;
    slabs: ICourierSlab[];
    extraPerKgRate: number;
    updatedAt: Date;
}

export interface ICourierPincode extends Document {
    pincode: string;
    serviceable: boolean;
    nearestOffice: string;
    city: string;
    state: string;
    createdAt: Date;
    updatedAt: Date;
}

const CourierSlabSchema = new Schema<ICourierSlab>({
    minKg: { type: Number, required: true },
    maxKg: { type: Number, required: true },
    rate: { type: Number, required: true },
}, { _id: false });

const CourierSettingSchema = new Schema<ICourierSetting>({
    courierName: { type: String, default: 'Shree Tirupati Courier' },
    defaultOriginOffice: { type: String, default: 'Bardoli' },
    slabs: { type: [CourierSlabSchema], default: [] },
    extraPerKgRate: { type: Number, default: 50 },
}, { timestamps: true });

const CourierPincodeSchema = new Schema<ICourierPincode>({
    pincode: { type: String, required: true, unique: true, index: true, trim: true },
    serviceable: { type: Boolean, default: true },
    nearestOffice: { type: String, default: 'Bardoli' },
    city: { type: String, default: '' },
    state: { type: String, default: 'Gujarat' },
}, { timestamps: true });

export const CourierSetting = mongoose.model<ICourierSetting>('CourierSetting', CourierSettingSchema);
export const CourierPincode = mongoose.model<ICourierPincode>('CourierPincode', CourierPincodeSchema);
