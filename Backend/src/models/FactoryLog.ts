import mongoose, { Schema, Document } from 'mongoose';

// --- Category & Status Enums ---
export const FACTORY_LOG_CATEGORIES = ['TASK', 'REMINDER', 'VISITOR', 'LABOUR', 'EVENT'] as const;
export type FactoryLogCategory = typeof FACTORY_LOG_CATEGORIES[number];

export const FACTORY_LOG_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type FactoryLogStatus = typeof FACTORY_LOG_STATUSES[number];

export const FACTORY_LOG_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type FactoryLogPriority = typeof FACTORY_LOG_PRIORITIES[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'] as const;
export type PaymentStatus = typeof PAYMENT_STATUSES[number];

// --- Document Interface ---
export interface IFactoryLog extends Document {
    category: FactoryLogCategory;
    title: string;
    description?: string;

    // Date fields
    date: Date;
    dueDate?: Date;

    // Status & Priority
    status: FactoryLogStatus;
    priority: FactoryLogPriority;

    // Visitor-specific fields
    visitorName?: string;
    visitorPhone?: string;
    visitorCompany?: string;
    visitPurpose?: string;

    // Labour-specific fields
    labourName?: string;
    labourPhone?: string;
    workDescription?: string;
    labourCount?: number;
    amount?: number;
    paymentStatus?: PaymentStatus;
    paymentDate?: Date;

    // Tagging
    tags: string[];

    // Audit
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

// --- Schema ---
const FactoryLogSchema: Schema = new Schema(
    {
        category: {
            type: String,
            enum: FACTORY_LOG_CATEGORIES,
            required: [true, 'Category is required'],
            index: true,
        },
        title: {
            type: String,
            required: [true, 'Title is required'],
            trim: true,
            maxlength: [200, 'Title cannot exceed 200 characters'],
        },
        description: {
            type: String,
            trim: true,
        },

        // Date fields
        date: {
            type: Date,
            required: [true, 'Date is required'],
            default: Date.now,
        },
        dueDate: {
            type: Date,
            default: null,
        },

        // Status & Priority
        status: {
            type: String,
            enum: FACTORY_LOG_STATUSES,
            default: 'PENDING',
            index: true,
        },
        priority: {
            type: String,
            enum: FACTORY_LOG_PRIORITIES,
            default: 'MEDIUM',
        },

        // Visitor-specific fields (used when category === 'VISITOR')
        visitorName: { type: String, trim: true },
        visitorPhone: { type: String, trim: true },
        visitorCompany: { type: String, trim: true },
        visitPurpose: { type: String, trim: true },

        // Labour-specific fields (used when category === 'LABOUR')
        labourName: { type: String, trim: true },
        labourPhone: { type: String, trim: true },
        workDescription: { type: String, trim: true },
        labourCount: { type: Number, min: 0 },
        amount: { type: Number, min: 0 },
        paymentStatus: {
            type: String,
            enum: PAYMENT_STATUSES,
            default: 'UNPAID',
        },
        paymentDate: { type: Date, default: null },

        // Free-form tags for flexible categorization
        tags: [{ type: String, trim: true }],

        // Audit: who created this entry
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// --- Indexes ---

// Full-text search across all searchable fields
FactoryLogSchema.index(
    {
        title: 'text',
        description: 'text',
        visitorName: 'text',
        visitorCompany: 'text',
        labourName: 'text',
        workDescription: 'text',
        tags: 'text',
    },
    {
        name: 'factory_log_text_search',
        weights: {
            title: 10,
            visitorName: 5,
            labourName: 5,
            tags: 3,
            description: 2,
            visitorCompany: 2,
            workDescription: 1,
        },
    }
);

// Common query patterns
FactoryLogSchema.index({ date: -1 });
FactoryLogSchema.index({ dueDate: 1, status: 1 }); // Reminder queries: find overdue/upcoming
FactoryLogSchema.index({ category: 1, status: 1, date: -1 }); // Filter by category + status

export default mongoose.model<IFactoryLog>('FactoryLog', FactoryLogSchema);
