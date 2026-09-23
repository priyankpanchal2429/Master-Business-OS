import mongoose, { Schema, Document } from 'mongoose';

// --- Constants & Enums ---
export const CASH_TRANSACTION_TYPES = ['EXPENSE', 'INCOME'] as const;
export type CashTransactionType = typeof CASH_TRANSACTION_TYPES[number];

export const CASH_EXPENSE_CATEGORIES = [
    'TEA_REFRESHMENT',
    'FACTORY_SUPPLIES',
    'TRAVEL_FUEL',
    'FREIGHT_COURIER',
    'LABOUR_ADVANCE',
    'EMPLOYEE_PAY',
    'REPAIR_MAINTENANCE',
    'MISC',
] as const;
export type CashExpenseCategory = typeof CASH_EXPENSE_CATEGORIES[number];

export interface IDenominations {
    notes: {
        '500': number;
        '200': number;
        '100': number;
        '50': number;
        '20': number;
        '10': number;
    };
    coins: {
        '20': number;
        '10': number;
        '5': number;
        '2': number;
        '1': number;
    };
}

export const NOTE_VALUES: Record<string, number> = {
    '500': 500,
    '200': 200,
    '100': 100,
    '50': 50,
    '20': 20,
    '10': 10,
};

export const COIN_VALUES: Record<string, number> = {
    '20': 20,
    '10': 10,
    '5': 5,
    '2': 2,
    '1': 1,
};

export const calculateDenominationsTotal = (denoms?: Partial<IDenominations>): number => {
    if (!denoms) return 0;
    let total = 0;
    if (denoms.notes) {
        for (const [key, qty] of Object.entries(denoms.notes)) {
            const val = NOTE_VALUES[key];
            if (val && typeof qty === 'number' && qty > 0) {
                total += val * qty;
            }
        }
    }
    if (denoms.coins) {
        for (const [key, qty] of Object.entries(denoms.coins)) {
            const val = COIN_VALUES[key];
            if (val && typeof qty === 'number' && qty > 0) {
                total += val * qty;
            }
        }
    }
    return total;
};

// --- Subdocument: Cash Transaction (Entry in Diary) ---
export interface ICashTransaction {
    _id: mongoose.Types.ObjectId;
    type: CashTransactionType;
    title: string;
    category: CashExpenseCategory;
    amount: number;
    paidTo?: string;
    voucherNo?: string;
    time: Date;
    createdBy: mongoose.Types.ObjectId;
}

const CashTransactionSchema = new Schema<ICashTransaction>(
    {
        type: {
            type: String,
            enum: CASH_TRANSACTION_TYPES,
            default: 'EXPENSE',
            required: true,
        },
        title: {
            type: String,
            required: [true, 'Description / note is required'],
            trim: true,
            maxlength: [200, 'Title cannot exceed 200 characters'],
        },
        category: {
            type: String,
            enum: CASH_EXPENSE_CATEGORIES,
            default: 'MISC',
            required: true,
        },
        amount: {
            type: Number,
            required: [true, 'Amount is required'],
            min: [0.01, 'Amount must be greater than zero'],
        },
        paidTo: {
            type: String,
            trim: true,
            maxlength: 100,
        },
        voucherNo: {
            type: String,
            trim: true,
            maxlength: 50,
        },
        time: {
            type: Date,
            default: Date.now,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
    },
    { _id: true }
);

// --- Main Document: Daily Cash Register ---
export interface IDailyCash extends Document {
    date: string; // 'YYYY-MM-DD'
    dateObj: Date;
    openingCash: number;
    openingDenominations: IDenominations;
    closingCash?: number;
    closingDenominations?: IDenominations;
    isClosed: boolean;
    closedAt?: Date;
    transactions: ICashTransaction[];
    totalExpenses: number;
    totalIncome: number;
    expectedClosing: number;
    discrepancy: number;
    notes?: string;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const defaultNotes = () => ({
    '500': 0,
    '200': 0,
    '100': 0,
    '50': 0,
    '20': 0,
    '10': 0,
});

const defaultCoins = () => ({
    '20': 0,
    '10': 0,
    '5': 0,
    '2': 0,
    '1': 0,
});

const DenominationsSchema = new Schema(
    {
        notes: {
            '500': { type: Number, default: 0, min: 0 },
            '200': { type: Number, default: 0, min: 0 },
            '100': { type: Number, default: 0, min: 0 },
            '50': { type: Number, default: 0, min: 0 },
            '20': { type: Number, default: 0, min: 0 },
            '10': { type: Number, default: 0, min: 0 },
        },
        coins: {
            '20': { type: Number, default: 0, min: 0 },
            '10': { type: Number, default: 0, min: 0 },
            '5': { type: Number, default: 0, min: 0 },
            '2': { type: Number, default: 0, min: 0 },
            '1': { type: Number, default: 0, min: 0 },
        },
    },
    { _id: false }
);

const DailyCashSchema: Schema = new Schema(
    {
        date: {
            type: String, // 'YYYY-MM-DD'
            required: [true, 'Date string (YYYY-MM-DD) is required'],
            unique: true,
            index: true,
        },
        dateObj: {
            type: Date,
            required: true,
            index: true,
        },
        openingCash: {
            type: Number,
            default: 0,
            min: [0, 'Opening cash cannot be negative'],
        },
        openingDenominations: {
            type: DenominationsSchema,
            default: () => ({ notes: defaultNotes(), coins: defaultCoins() }),
        },
        closingCash: {
            type: Number,
            min: [0, 'Closing cash cannot be negative'],
        },
        closingDenominations: {
            type: DenominationsSchema,
        },
        isClosed: {
            type: Boolean,
            default: false,
            index: true,
        },
        closedAt: {
            type: Date,
        },
        transactions: [CashTransactionSchema],
        totalExpenses: {
            type: Number,
            default: 0,
        },
        totalIncome: {
            type: Number,
            default: 0,
        },
        expectedClosing: {
            type: Number,
            default: 0,
        },
        discrepancy: {
            type: Number,
            default: 0,
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 500,
        },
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

// Pre-save hook: auto-calculate totals and discrepancy
DailyCashSchema.pre<IDailyCash>('save', function () {
    let expenses = 0;
    let income = 0;

    if (Array.isArray(this.transactions)) {
        for (const tx of this.transactions) {
            if (tx.type === 'INCOME') {
                income += tx.amount || 0;
            } else {
                expenses += tx.amount || 0;
            }
        }
    }

    this.totalExpenses = Math.round(expenses * 100) / 100;
    this.totalIncome = Math.round(income * 100) / 100;
    this.expectedClosing = Math.round((this.openingCash + this.totalIncome - this.totalExpenses) * 100) / 100;

    if (typeof this.closingCash === 'number') {
        this.discrepancy = Math.round((this.closingCash - this.expectedClosing) * 100) / 100;
    } else {
        this.discrepancy = 0;
    }
});

export default mongoose.model<IDailyCash>('DailyCash', DailyCashSchema);
