import mongoose, { Schema, Document } from 'mongoose';

export type BusinessPolicyCategory =
    | 'FIRE'
    | 'MACHINERY'
    | 'STOCK'
    | 'HEALTH'
    | 'MARINE'
    | 'LIABILITY'
    | 'OTHER';

export interface IInsurancePolicyTerm {
    _id?: mongoose.Types.ObjectId;
    policy_number: string;
    insurance_company: string;
    start_date: string;
    expiry_date: string;
    premium_paid: number;
    coverage_amount?: number;
    notes?: string;
    recorded_at: Date;
}

export interface IInsurancePolicy extends Document {
    policy_name: string;
    category: BusinessPolicyCategory;
    covered_asset?: string;
    current_policy?: IInsurancePolicyTerm | null;
    renewal_history: IInsurancePolicyTerm[];
    createdAt: Date;
    updatedAt: Date;
}

const PolicyTermSchema = new Schema({
    policy_number: { type: String, default: '', trim: true },
    insurance_company: { type: String, default: '', trim: true },
    start_date: { type: String, default: '' },
    expiry_date: { type: String, required: true },
    premium_paid: { type: Number, default: 0, min: 0 },
    coverage_amount: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    recorded_at: { type: Date, default: Date.now },
});

const InsurancePolicySchema: Schema = new Schema(
    {
        policy_name: {
            type: String,
            required: true,
            trim: true,
        },
        category: {
            type: String,
            enum: ['FIRE', 'MACHINERY', 'STOCK', 'HEALTH', 'MARINE', 'LIABILITY', 'OTHER'],
            default: 'OTHER',
        },
        covered_asset: {
            type: String,
            default: '',
            trim: true,
        },
        current_policy: { type: PolicyTermSchema, default: null },
        renewal_history: { type: [PolicyTermSchema], default: [] },
    },
    {
        timestamps: true,
    },
);

InsurancePolicySchema.index({ 'current_policy.expiry_date': 1 });

export default mongoose.model<IInsurancePolicy>('InsurancePolicy', InsurancePolicySchema);
