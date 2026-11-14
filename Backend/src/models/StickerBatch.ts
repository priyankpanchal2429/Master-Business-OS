import mongoose, { Schema, Document } from 'mongoose';

export interface IStickerBatchRow {
    id: number;
    customerName?: string;
    location?: string;
    plantName?: string;
    partName?: string;
    modelNumber?: string;
    qty?: number;
    fontScale?: number;
    consignee?: string;
    poDcNumber?: string;
    boxNumber?: string;
    netWeight?: string;
    grossWeight?: string;
    fragile?: boolean;
    keepDry?: boolean;
    thisSideUp?: boolean;
    partNumber?: string;
    description?: string;
    quantity?: string;
    lotNumber?: string;
    boxReference?: string;
    qcStatus?: string;
    packedBy?: string;
}

export interface IStickerBatch extends Document {
    batchName: string;
    stickerType: 'part-label' | 'packing-item' | 'packing-box';
    customerOrConsignee?: string;
    layoutPreset: '1x1' | '1x2' | '2x2';
    globalSettings: {
        companyName: string;
        mfgDate: string;
    };
    rows: IStickerBatchRow[];
    createdAt: Date;
    updatedAt: Date;
}

const StickerBatchRowSchema = new Schema({
    id: { type: Number, required: true },
    customerName: { type: String },
    location: { type: String },
    plantName: { type: String },
    partName: { type: String },
    modelNumber: { type: String },
    qty: { type: Number, default: 1 },
    fontScale: { type: Number, default: 1.0 },
    consignee: { type: String },
    poDcNumber: { type: String },
    boxNumber: { type: String },
    netWeight: { type: String },
    grossWeight: { type: String },
    fragile: { type: Boolean, default: true },
    keepDry: { type: Boolean, default: true },
    thisSideUp: { type: Boolean, default: true },
    partNumber: { type: String },
    description: { type: String },
    quantity: { type: String },
    lotNumber: { type: String },
    boxReference: { type: String },
    qcStatus: { type: String, default: 'PASSED' },
    packedBy: { type: String, default: 'QC-1' }
}, { _id: false });

const StickerBatchSchema: Schema = new Schema({
    batchName: { type: String, required: true, trim: true },
    stickerType: { 
        type: String, 
        required: true, 
        enum: ['part-label', 'packing-item', 'packing-box'],
        default: 'part-label'
    },
    customerOrConsignee: { type: String, trim: true, default: '' },
    layoutPreset: { 
        type: String, 
        required: true, 
        enum: ['1x1', '1x2', '2x2'],
        default: '2x2'
    },
    globalSettings: {
        companyName: { type: String, default: 'RAJESH ENGINEERING' },
        mfgDate: { type: String, default: () => new Date().toISOString().split('T')[0] }
    },
    rows: { type: [StickerBatchRowSchema], default: [] }
}, {
    timestamps: true
});

// Fast reverse-chronological studio batch loading
StickerBatchSchema.index({ createdAt: -1 });

export const StickerBatch = mongoose.model<IStickerBatch>('StickerBatch', StickerBatchSchema);
