import mongoose, { Schema, Document } from 'mongoose';

export interface IInsuranceRenewal {
    _id?: mongoose.Types.ObjectId;
    policy_number: string;
    insurance_company: string;
    policy_type: 'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP';
    start_date: string;
    expiry_date: string;
    premium_paid: number;
    idv_value?: number;
    ncb_percentage?: number;
    notes?: string;
    recorded_at: Date;
}

export interface IVehicle extends Document {
    registration_number: string;
    nickname: string;
    vehicle_type: 'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER';
    puc_expiry_date?: string;
    fitness_expiry_date?: string;
    current_insurance?: IInsuranceRenewal;
    renewal_history: IInsuranceRenewal[];
    createdAt: Date;
    updatedAt: Date;
}

const InsuranceRenewalSchema = new Schema({
    policy_number: { type: String, default: '', trim: true },
    insurance_company: { type: String, default: '', trim: true },
    policy_type: { 
        type: String, 
        enum: ['COMPREHENSIVE', 'THIRD_PARTY', 'ZERO_DEP'], 
        default: 'COMPREHENSIVE' 
    },
    start_date: { type: String, default: '' },
    expiry_date: { type: String, required: true },
    premium_paid: { type: Number, default: 0, min: 0 },
    idv_value: { type: Number, default: 0 },
    ncb_percentage: { type: Number, default: 0, min: 0, max: 100 },
    notes: { type: String, default: '' },
    recorded_at: { type: Date, default: Date.now }
});

const VehicleSchema: Schema = new Schema({
    registration_number: { 
        type: String, 
        required: true, 
        unique: true, 
        uppercase: true, 
        trim: true
    },
    nickname: { type: String, required: true, trim: true },
    vehicle_type: { 
        type: String, 
        enum: ['CAR', 'TEMPO', 'BIKE', 'FORKLIFT', 'OTHER'], 
        default: 'CAR' 
    },
    puc_expiry_date: { type: String, default: '' },
    fitness_expiry_date: { type: String, default: '' },
    current_insurance: { type: InsuranceRenewalSchema, default: null },
    renewal_history: { type: [InsuranceRenewalSchema], default: [] }
}, {
    timestamps: true
});

VehicleSchema.index({ 'current_insurance.expiry_date': 1 });

export default mongoose.model<IVehicle>('Vehicle', VehicleSchema);
