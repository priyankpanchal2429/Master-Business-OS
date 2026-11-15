import DailyCash, {
    calculateDenominationsTotal,
    IDenominations,
    CashExpenseCategory,
    CashTransactionType,
    IDailyCash
} from '../../models/DailyCash';
import { BadRequestError, NotFoundError } from '../../errors/AppError';

// Helper: Format a Date object to YYYY-MM-DD
export const formatDateKey = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export interface AddTransactionDTO {
    date?: string;
    type?: CashTransactionType;
    title: string;
    category?: CashExpenseCategory;
    amount: number;
    paidTo?: string;
    voucherNo?: string;
}

export interface UpdateTransactionDTO {
    date?: string;
    type?: CashTransactionType;
    title?: string;
    category?: CashExpenseCategory;
    amount?: number;
    paidTo?: string;
    voucherNo?: string;
}

export class DailyCashService {
    /**
     * Get or auto-init today's cash register
     */
    static async getTodayRegister(userId: string) {
        const todayKey = formatDateKey();
        let register = await DailyCash.findOne({ date: todayKey });

        let suggestedOpening = 0;
        let suggestedDenominations: IDenominations | null = null;

        if (!register) {
            const yesterdayRegister = await DailyCash.findOne({ date: { $lt: todayKey } })
                .sort({ date: -1 })
                .lean();

            if (yesterdayRegister) {
                suggestedOpening = typeof yesterdayRegister.closingCash === 'number'
                    ? yesterdayRegister.closingCash
                    : yesterdayRegister.expectedClosing || 0;
                suggestedDenominations = yesterdayRegister.closingDenominations || null;
            }

            try {
                register = await DailyCash.create({
                    date: todayKey,
                    dateObj: new Date(todayKey),
                    openingCash: suggestedOpening,
                    openingDenominations: suggestedDenominations || undefined,
                    createdBy: userId,
                });
            } catch (err: any) {
                // If a concurrent request created it simultaneously, fetch it
                if (err.code === 11000) {
                    register = await DailyCash.findOne({ date: todayKey });
                } else {
                    throw err;
                }
            }
        }

        return {
            register,
            suggestedOpening,
            suggestedDenominations,
        };
    }

    /**
     * Get register by date string (YYYY-MM-DD)
     */
    static async getRegisterByDate(date: string) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            throw new BadRequestError('Invalid date format. Expected YYYY-MM-DD');
        }

        const register = await DailyCash.findOne({ date }).lean();
        if (!register) {
            throw new NotFoundError(`No register found for date ${date}`);
        }

        return register;
    }

    /**
     * Update morning opening balance & denominations
     */
    static async setOpeningBalance(
        userId: string,
        date?: string,
        denominations?: IDenominations,
        openingCash?: number
    ) {
        const targetDate = date || formatDateKey();

        let total = openingCash;
        if (denominations) {
            total = calculateDenominationsTotal(denominations);
        }

        if (typeof total !== 'number' || total < 0) {
            throw new BadRequestError('Invalid opening cash amount');
        }

        let register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            register = new DailyCash({
                date: targetDate,
                dateObj: new Date(targetDate),
                createdBy: userId,
            });
        }

        if (register.isClosed) {
            throw new BadRequestError('Cannot modify opening balance on a closed cash register');
        }

        register.openingCash = total;
        if (denominations) {
            register.openingDenominations = denominations;
        }

        await register.save();
        return register;
    }

    /**
     * Add expense or cash-in entry to diary with immutability protection
     */
    static async addTransaction(userId: string, data: AddTransactionDTO) {
        const { date, type = 'EXPENSE', title, category = 'MISC', amount, paidTo, voucherNo } = data;

        if (!title || !title.trim()) {
            throw new BadRequestError('Expense description / note is required');
        }

        const numAmount = Number(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new BadRequestError('Amount must be greater than zero');
        }

        const targetDate = date || formatDateKey();
        let register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            register = new DailyCash({
                date: targetDate,
                dateObj: new Date(targetDate),
                createdBy: userId,
            });
        }

        if (register.isClosed) {
            throw new BadRequestError('Cannot add transactions to a closed cash register. Reopen the day first.');
        }

        register.transactions.push({
            type: (type as CashTransactionType) || 'EXPENSE',
            title: title.trim(),
            category: (category as CashExpenseCategory) || 'MISC',
            amount: numAmount,
            paidTo: paidTo?.trim() || undefined,
            voucherNo: voucherNo?.trim() || undefined,
            time: new Date(),
            createdBy: userId,
        } as any);

        await register.save();
        return register;
    }

    /**
     * Update expense entry with immutability protection
     */
    static async updateTransaction(transactionId: string, data: UpdateTransactionDTO) {
        const { date, type, title, category, amount, paidTo, voucherNo } = data;
        const targetDate = date || formatDateKey();
        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            throw new NotFoundError('Register not found for this date');
        }

        if (register.isClosed) {
            throw new BadRequestError('Cannot update transactions on a closed cash register. Reopen the day first.');
        }

        const tx = register.transactions.find((t) => t._id.toString() === transactionId);
        if (!tx) {
            throw new NotFoundError('Transaction not found');
        }

        if (title && !title.trim()) {
            throw new BadRequestError('Expense description cannot be empty');
        }

        const numAmount = amount !== undefined ? Number(amount) : tx.amount;
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new BadRequestError('Amount must be greater than zero');
        }

        if (type) tx.type = type as CashTransactionType;
        if (title) tx.title = title.trim();
        if (category) tx.category = category as CashExpenseCategory;
        tx.amount = numAmount;
        if (paidTo !== undefined) tx.paidTo = paidTo.trim() || undefined;
        if (voucherNo !== undefined) tx.voucherNo = voucherNo.trim() || undefined;

        await register.save();
        return register;
    }

    /**
     * Remove expense entry with immutability protection
     */
    static async deleteTransaction(transactionId: string, date?: string) {
        const targetDate = date || formatDateKey();
        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            throw new NotFoundError('Register not found');
        }

        if (register.isClosed) {
            throw new BadRequestError('Cannot delete transactions from a closed cash register. Reopen the day first.');
        }

        const txIndex = register.transactions.findIndex(
            (tx) => tx._id.toString() === transactionId
        );

        if (txIndex === -1) {
            throw new NotFoundError('Transaction entry not found');
        }

        register.transactions.splice(txIndex, 1);
        await register.save();
        return register;
    }

    /**
     * Close day with evening count & tally
     */
    static async setClosingBalance(
        date?: string,
        denominations?: IDenominations,
        closingCash?: number,
        notes?: string
    ) {
        const targetDate = date || formatDateKey();

        let total = closingCash;
        if (denominations) {
            total = calculateDenominationsTotal(denominations);
        }

        if (typeof total !== 'number' || total < 0) {
            throw new BadRequestError('Invalid closing cash count');
        }

        const register = await DailyCash.findOne({ date: targetDate });
        if (!register) {
            throw new NotFoundError('Register not found for this date');
        }

        register.closingCash = total;
        if (denominations) {
            register.closingDenominations = denominations;
        }
        if (notes !== undefined) {
            register.notes = notes;
        }
        register.isClosed = true;
        register.closedAt = new Date();

        await register.save();
        return register;
    }

    /**
     * Reopen a closed day for modifications
     */
    static async reopenDay(date?: string) {
        const targetDate = date || formatDateKey();
        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            throw new NotFoundError('Register not found');
        }

        register.isClosed = false;
        await register.save();
        return register;
    }

    /**
     * Get recent history & monthly stats
     */
    static async getMonthlySummary(limit = 14) {
        const recentRegisters = await DailyCash.find()
            .sort({ date: -1 })
            .limit(limit)
            .lean();

        // Calculate 30-day stats
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const thirtyDaysKey = formatDateKey(thirtyDaysAgo);

        const monthlyRegisters = await DailyCash.find({ date: { $gte: thirtyDaysKey } }).lean();

        let total30DayExpenses = 0;
        let total30DayIncome = 0;
        const categoryMap: Record<string, number> = {};

        for (const reg of monthlyRegisters) {
            total30DayExpenses += reg.totalExpenses || 0;
            total30DayIncome += reg.totalIncome || 0;

            if (Array.isArray(reg.transactions)) {
                for (const tx of reg.transactions) {
                    if (tx.type === 'EXPENSE') {
                        categoryMap[tx.category] = (categoryMap[tx.category] || 0) + (tx.amount || 0);
                    }
                }
            }
        }

        return {
            recentRegisters,
            total30DayExpenses,
            total30DayIncome,
            categoryBreakdown: categoryMap,
            averageDailyExpense: monthlyRegisters.length > 0 ? Math.round(total30DayExpenses / monthlyRegisters.length) : 0,
        };
    }
}
