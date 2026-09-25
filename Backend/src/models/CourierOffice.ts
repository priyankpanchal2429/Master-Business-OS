import mongoose, { Schema, Document } from 'mongoose';

export interface IRegionalOffice {
    name: string;
    address: string;
    pincode?: string;
    phone?: string;
    email?: string;
}

export interface ICourierOffice extends Document {
    officeName: string;
    officePincode: string;
    agencyName?: string;
    address: string;
    phone?: string;
    mobile?: string;
    email?: string;
    city: string;
    district?: string;
    state: string;
    zone: string;
    coveredPincodes: string[];
    deliveryAreas?: string[];
    regionalOffice?: IRegionalOffice;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const RegionalOfficeSchema = new Schema<IRegionalOffice>({
    name: { type: String, default: '' },
    address: { type: String, default: '' },
    pincode: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
}, { _id: false });

const CourierOfficeSchema = new Schema<ICourierOffice>({
    officeName: {
        type: String,
        required: true,
        unique: true,
        index: true,
        trim: true,
    },
    officePincode: {
        type: String,
        required: true,
        index: true,
        trim: true,
    },
    agencyName: {
        type: String,
        trim: true,
        default: '',
    },
    address: {
        type: String,
        required: true,
        trim: true,
    },
    phone: {
        type: String,
        trim: true,
        default: '',
    },
    mobile: {
        type: String,
        trim: true,
        default: '',
    },
    email: {
        type: String,
        trim: true,
        default: '',
    },
    city: {
        type: String,
        required: true,
        trim: true,
        index: true,
    },
    district: {
        type: String,
        trim: true,
        default: '',
    },
    state: {
        type: String,
        default: 'Gujarat',
        trim: true,
    },
    zone: {
        type: String,
        enum: ['Gujarat', 'Saurashtra', 'Kutch', 'Rest of India'],
        default: 'Gujarat',
        index: true,
    },
    coveredPincodes: {
        type: [String],
        default: [],
        index: true,
    },
    deliveryAreas: {
        type: [String],
        default: [],
    },
    regionalOffice: {
        type: RegionalOfficeSchema,
        default: () => ({}),
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, { timestamps: true });

// Text index for fast multi-field searching
CourierOfficeSchema.index({
    officeName: 'text',
    agencyName: 'text',
    address: 'text',
    city: 'text',
    officePincode: 'text',
});

export const CourierOffice = mongoose.model<ICourierOffice>('CourierOffice', CourierOfficeSchema);
