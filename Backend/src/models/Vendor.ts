import mongoose, { Schema, Document } from 'mongoose';

export interface IVendor extends Document {
    name: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    tax_id?: string;
    gstin?: string;
    pan_number?: string;
    createdAt: Date;
    updatedAt: Date;
}

const VendorSchema: Schema = new Schema({
    name: { type: String, required: true },
    contact_person: { type: String },
    phone: { type: String },
    email: { type: String },
    address: { type: String },
    tax_id: { type: String },
    gstin: { type: String },
    pan_number: { type: String }
}, {
    timestamps: true
});

VendorSchema.index({ name: 1 });

export default mongoose.model<IVendor>('Vendor', VendorSchema);
