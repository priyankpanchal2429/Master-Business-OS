import mongoose, { Schema, Document } from 'mongoose';

export interface ICourierSlab {
    minKg: number;
    maxKg: number;
    rate: number;
}

export interface ICourierZoneRates {
    gujarat: number;
    saurashtra: number;
    kutch: number;
    mumbai: number;
    restOfIndia: number;
}

export interface ICourierSetting extends Document {
    courierName: string;
    defaultOriginOffice: string;
    zoneRates: ICourierZoneRates;
    slabs: ICourierSlab[];
    extraPerKgRate: number;
    gstPercent: number;
    updatedAt: Date;
}

export interface ICourierPincode extends Document {
    pincode: string;
    serviceable: boolean;
    nearestOffice: string;
    officePincode?: string;
    officeId?: mongoose.Types.ObjectId;
    city: string;
    state: string;
    zone: string;
    createdAt: Date;
    updatedAt: Date;
}

const CourierSlabSchema = new Schema<ICourierSlab>({
    minKg: { type: Number, required: true },
    maxKg: { type: Number, required: true },
    rate: { type: Number, required: true },
}, { _id: false });

const CourierZoneRatesSchema = new Schema<ICourierZoneRates>({
    gujarat: { type: Number, default: 80 },
    saurashtra: { type: Number, default: 80 },
    kutch: { type: Number, default: 80 },
    mumbai: { type: Number, default: 130 },
    restOfIndia: { type: Number, default: 180 },
}, { _id: false });

const CourierSettingSchema = new Schema<ICourierSetting>({
    courierName: { type: String, default: 'Shree Tirupati Courier' },
    defaultOriginOffice: { type: String, default: 'Bardoli' },
    zoneRates: {
        type: CourierZoneRatesSchema,
        default: () => ({
            gujarat: 80,
            saurashtra: 80,
            kutch: 80,
            mumbai: 130,
            restOfIndia: 180,
        }),
    },
    slabs: { type: [CourierSlabSchema], default: [] },
    extraPerKgRate: { type: Number, default: 50 },
    gstPercent: { type: Number, default: 18 },
}, { timestamps: true });

const CourierPincodeSchema = new Schema<ICourierPincode>({
    pincode: { type: String, required: true, unique: true, index: true, trim: true },
    serviceable: { type: Boolean, default: true },
    nearestOffice: { type: String, default: 'Bardoli' },
    officePincode: { type: String, default: '', index: true },
    officeId: { type: Schema.Types.ObjectId, ref: 'CourierOffice' },
    city: { type: String, default: '' },
    state: { type: String, default: 'Gujarat' },
    zone: { type: String, default: 'Gujarat' },
}, { timestamps: true });

export const CourierSetting = mongoose.model<ICourierSetting>('CourierSetting', CourierSettingSchema);
export const CourierPincode = mongoose.model<ICourierPincode>('CourierPincode', CourierPincodeSchema);
