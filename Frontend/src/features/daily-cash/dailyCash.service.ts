import api from '../../services/api';

// --- Types ---
export type CashTransactionType = 'EXPENSE' | 'INCOME';

export type CashExpenseCategory =
    | 'TEA_REFRESHMENT'
    | 'FACTORY_SUPPLIES'
    | 'TRAVEL_FUEL'
    | 'FREIGHT_COURIER'
    | 'LABOUR_ADVANCE'
    | 'EMPLOYEE_PAY'
    | 'REPAIR_MAINTENANCE'
    | 'MISC';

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

export interface CashTransaction {
    _id: string;
    type: CashTransactionType;
    title: string;
    category: CashExpenseCategory;
    amount: number;
    paidTo?: string;
    voucherNo?: string;
    time: string;
    createdBy: string;
}

export interface DailyCashRegister {
    _id: string;
    date: string; // 'YYYY-MM-DD'
    dateObj: string;
    openingCash: number;
    openingDenominations?: IDenominations;
    closingCash?: number;
    closingDenominations?: IDenominations;
    isClosed: boolean;
    closedAt?: string;
    transactions: CashTransaction[];
    totalExpenses: number;
    totalIncome: number;
    expectedClosing: number;
    discrepancy: number;
    notes?: string;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
}

export interface TodayRegisterResponse {
    success: boolean;
    data: DailyCashRegister;
    suggestedOpening?: number;
    suggestedDenominations?: IDenominations | null;
}

export interface MonthlyCashSummary {
    recentRegisters: DailyCashRegister[];
    total30DayExpenses: number;
    total30DayIncome: number;
    categoryBreakdown: Record<string, number>;
    averageDailyExpense: number;
}

// --- Denominations Constants & Helpers ---
export const NOTE_DENOMS = [
    { value: '500', num: 500, label: '₹500' },
    { value: '200', num: 200, label: '₹200' },
    { value: '100', num: 100, label: '₹100' },
    { value: '50', num: 50, label: '₹50' },
    { value: '20', num: 20, label: '₹20' },
    { value: '10', num: 10, label: '₹10' },
] as const;

export const COIN_DENOMS = [
    { value: '20', num: 20, label: '₹20' },
    { value: '10', num: 10, label: '₹10' },
    { value: '5', num: 5, label: '₹5' },
    { value: '2', num: 2, label: '₹2' },
    { value: '1', num: 1, label: '₹1' },
] as const;

export const getBlankDenominations = (): IDenominations => ({
    notes: {
        '500': 0,
        '200': 0,
        '100': 0,
        '50': 0,
        '20': 0,
        '10': 0,
    },
    coins: {
        '20': 0,
        '10': 0,
        '5': 0,
        '2': 0,
        '1': 0,
    },
});

export const calculateDenominationsTotal = (denoms?: Partial<IDenominations>): number => {
    if (!denoms) return 0;
    let total = 0;

    if (denoms.notes) {
        for (const item of NOTE_DENOMS) {
            const qty = denoms.notes[item.value] || 0;
            if (qty > 0) total += item.num * qty;
        }
    }

    if (denoms.coins) {
        for (const item of COIN_DENOMS) {
            const qty = denoms.coins[item.value] || 0;
            if (qty > 0) total += item.num * qty;
        }
    }

    return total;
};

// --- Category Metadata & Aesthetics ---
export const CASH_CATEGORIES: {
    value: CashExpenseCategory;
    label: string;
    bg: string;
    text: string;
    border: string;
}[] = [
    {
        value: 'TEA_REFRESHMENT',
        label: 'Chai & Nashta',
        bg: 'bg-amber-50 dark:bg-amber-950/30',
        text: 'text-amber-700 dark:text-amber-400',
        border: 'border-amber-200 dark:border-amber-800/40',
    },
    {
        value: 'FACTORY_SUPPLIES',
        label: 'Supplies / Hardware',
        bg: 'bg-blue-50 dark:bg-blue-950/30',
        text: 'text-blue-700 dark:text-blue-400',
        border: 'border-blue-200 dark:border-blue-800/40',
    },
    {
        value: 'TRAVEL_FUEL',
        label: 'Fuel & Travel',
        bg: 'bg-orange-50 dark:bg-orange-950/30',
        text: 'text-orange-700 dark:text-orange-400',
        border: 'border-orange-200 dark:border-orange-800/40',
    },
    {
        value: 'FREIGHT_COURIER',
        label: 'Freight / Porter',
        bg: 'bg-purple-50 dark:bg-purple-950/30',
        text: 'text-purple-700 dark:text-purple-400',
        border: 'border-purple-200 dark:border-purple-800/40',
    },
    {
        value: 'LABOUR_ADVANCE',
        label: 'Labour Advance',
        bg: 'bg-emerald-50 dark:bg-emerald-950/30',
        text: 'text-emerald-700 dark:text-emerald-400',
        border: 'border-emerald-200 dark:border-emerald-800/40',
    },
    {
        value: 'EMPLOYEE_PAY',
        label: 'Employee Pay',
        bg: 'bg-cyan-50 dark:bg-cyan-950/30',
        text: 'text-cyan-700 dark:text-cyan-400',
        border: 'border-cyan-200 dark:border-cyan-800/40',
    },
    {
        value: 'REPAIR_MAINTENANCE',
        label: 'Repairs',
        bg: 'bg-rose-50 dark:bg-rose-950/30',
        text: 'text-rose-700 dark:text-rose-400',
        border: 'border-rose-200 dark:border-rose-800/40',
    },
    {
        value: 'MISC',
        label: 'Miscellaneous',
        bg: 'bg-slate-100 dark:bg-zinc-800',
        text: 'text-slate-700 dark:text-zinc-300',
        border: 'border-slate-200 dark:border-zinc-700',
    },
];

export const getCategoryConfig = (category: CashExpenseCategory) => {
    return (
        CASH_CATEGORIES.find(c => c.value === category) || {
            value: category,
            label: category,
            bg: 'bg-slate-100 dark:bg-zinc-800',
            text: 'text-slate-700 dark:text-zinc-300',
            border: 'border-slate-200 dark:border-zinc-700',
        }
    );
};

// --- API Methods ---
export const getTodayRegister = async (): Promise<TodayRegisterResponse> => {
    const res = await api.get('/daily-cash/today');
    return res.data;
};

export const getRegisterByDate = async (date: string): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.get(`/daily-cash/date/${date}`);
    return res.data;
};

export const setOpeningBalance = async (payload: {
    date?: string;
    openingCash?: number;
    denominations?: IDenominations;
}): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.post('/daily-cash/opening', payload);
    return res.data;
};

export const addTransaction = async (payload: {
    date?: string;
    type?: CashTransactionType;
    title: string;
    category?: CashExpenseCategory;
    amount: number;
    paidTo?: string;
    voucherNo?: string;
}): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.post('/daily-cash/transaction', payload);
    return res.data;
};

export const deleteTransaction = async (
    transactionId: string,
    date?: string
): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.delete(`/daily-cash/transaction/${transactionId}`, {
        params: { date },
    });
    return res.data;
};

export const editTransaction = async (
    transactionId: string,
    payload: {
        date?: string;
        type?: CashTransactionType;
        title?: string;
        category?: CashExpenseCategory;
        amount?: number;
        paidTo?: string;
        voucherNo?: string;
    }
): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.put(`/daily-cash/transaction/${transactionId}`, payload);
    return res.data;
};

export const setClosingBalance = async (payload: {
    date?: string;
    closingCash?: number;
    denominations?: IDenominations;
    notes?: string;
}): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.post('/daily-cash/closing', payload);
    return res.data;
};

export const reopenDay = async (date?: string): Promise<{ success: boolean; data: DailyCashRegister }> => {
    const res = await api.post('/daily-cash/reopen', { date });
    return res.data;
};

export const getMonthlySummary = async (limit = 14): Promise<{ success: boolean; data: MonthlyCashSummary }> => {
    const res = await api.get('/daily-cash/summary', { params: { limit } });
    return res.data;
};
