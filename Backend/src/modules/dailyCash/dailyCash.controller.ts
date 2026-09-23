import { Request, Response } from 'express';
import DailyCash, {
    calculateDenominationsTotal,
    IDenominations,
    CashExpenseCategory,
    CashTransactionType,
} from '../../models/DailyCash';

/**
 * Daily Cash Controller
 *
 * Manages daily cash bag registers, morning opening denomination counts,
 * fast expense diary entries, and evening closing tallies.
 */

// Helper: Format a Date object to YYYY-MM-DD
const formatDateKey = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// --- GET /today  —  Get or auto-init today's cash register ---
export const getTodayRegister = async (req: Request, res: Response) => {
    try {
        const todayKey = formatDateKey();
        let register = await DailyCash.findOne({ date: todayKey });

        // If today's register doesn't exist yet, look up yesterday's to provide suggested opening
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

            // Create blank register for today
            register = await DailyCash.create({
                date: todayKey,
                dateObj: new Date(todayKey),
                openingCash: suggestedOpening,
                openingDenominations: suggestedDenominations || undefined,
                createdBy: req.user!.id,
            });
        }

        res.status(200).json({
            success: true,
            data: register,
            suggestedOpening,
            suggestedDenominations,
        });
    } catch (err) {
        console.error('DailyCash getTodayRegister error:', err);
        res.status(500).json({ success: false, error: 'Failed to retrieve today cash register' });
    }
};

// --- GET /date/:date  —  Get register by date string (YYYY-MM-DD) ---
export const getRegisterByDate = async (req: Request, res: Response) => {
    try {
        const { date } = req.params;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ success: false, error: 'Invalid date format. Expected YYYY-MM-DD' });
        }

        const register = await DailyCash.findOne({ date });

        if (!register) {
            return res.status(404).json({ success: false, error: `No register found for date ${date}` });
        }

        res.status(200).json({ success: true, data: register });
    } catch (err) {
        console.error('DailyCash getRegisterByDate error:', err);
        res.status(500).json({ success: false, error: 'Failed to retrieve cash register' });
    }
};

// --- POST /opening  —  Update morning opening balance & denominations ---
export const setOpeningBalance = async (req: Request, res: Response) => {
    try {
        const { date, denominations, openingCash } = req.body;
        const targetDate = date || formatDateKey();

        let total = openingCash;
        if (denominations) {
            total = calculateDenominationsTotal(denominations);
        }

        if (typeof total !== 'number' || total < 0) {
            return res.status(400).json({ success: false, error: 'Invalid opening cash amount' });
        }

        let register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            register = new DailyCash({
                date: targetDate,
                dateObj: new Date(targetDate),
                createdBy: req.user!.id,
            });
        }

        register.openingCash = total;
        if (denominations) {
            register.openingDenominations = denominations;
        }

        await register.save();

        res.status(200).json({
            success: true,
            data: register,
            message: 'Opening cash count updated successfully',
        });
    } catch (err) {
        console.error('DailyCash setOpeningBalance error:', err);
        res.status(500).json({ success: false, error: 'Failed to set opening balance' });
    }
};

// --- POST /transaction  —  Add expense or cash-in entry to diary ---
export const addTransaction = async (req: Request, res: Response) => {
    try {
        const {
            date,
            type = 'EXPENSE',
            title,
            category = 'MISC',
            amount,
            paidTo,
            voucherNo,
        } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ success: false, error: 'Expense description / note is required' });
        }

        const numAmount = Number(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({ success: false, error: 'Amount must be greater than zero' });
        }

        const targetDate = date || formatDateKey();
        let register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            register = new DailyCash({
                date: targetDate,
                dateObj: new Date(targetDate),
                createdBy: req.user!.id,
            });
        }

        register.transactions.push({
            type: (type as CashTransactionType) || 'EXPENSE',
            title: title.trim(),
            category: (category as CashExpenseCategory) || 'MISC',
            amount: numAmount,
            paidTo: paidTo?.trim() || undefined,
            voucherNo: voucherNo?.trim() || undefined,
            time: new Date(),
            createdBy: req.user!.id,
        } as any);

        await register.save();

        res.status(201).json({
            success: true,
            data: register,
            message: type === 'INCOME' ? 'Cash added to bag' : 'Expense recorded in diary',
        });
    } catch (err: any) {
        console.error('DailyCash addTransaction error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to add transaction' });
    }
};

// --- PUT /transaction/:transactionId  —  Update expense entry ---
export const updateTransaction = async (req: Request, res: Response) => {
    try {
        const { transactionId } = req.params;
        const {
            date,
            type,
            title,
            category,
            amount,
            paidTo,
            voucherNo,
        } = req.body;

        const targetDate = date || formatDateKey();
        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            return res.status(404).json({ success: false, error: 'Register not found for this date' });
        }

        const tx = register.transactions.find(t => t._id.toString() === transactionId);
        if (!tx) {
            return res.status(404).json({ success: false, error: 'Transaction not found' });
        }

        if (title && !title.trim()) {
            return res.status(400).json({ success: false, error: 'Expense description cannot be empty' });
        }

        const numAmount = amount !== undefined ? Number(amount) : tx.amount;
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({ success: false, error: 'Amount must be greater than zero' });
        }

        if (type) tx.type = type as CashTransactionType;
        if (title) tx.title = title.trim();
        if (category) tx.category = category as CashExpenseCategory;
        tx.amount = numAmount;
        if (paidTo !== undefined) tx.paidTo = paidTo.trim() || undefined;
        if (voucherNo !== undefined) tx.voucherNo = voucherNo.trim() || undefined;

        await register.save();

        res.status(200).json({
            success: true,
            data: register,
            message: 'Transaction updated successfully',
        });
    } catch (err: any) {
        console.error('DailyCash updateTransaction error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to update transaction' });
    }
};

// --- DELETE /transaction/:transactionId  —  Remove expense entry ---
export const deleteTransaction = async (req: Request, res: Response) => {
    try {
        const { transactionId } = req.params;
        const targetDate = (req.query.date as string) || formatDateKey();

        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            return res.status(404).json({ success: false, error: 'Register not found' });
        }

        const txIndex = register.transactions.findIndex(
            tx => tx._id.toString() === transactionId
        );

        if (txIndex === -1) {
            return res.status(404).json({ success: false, error: 'Transaction entry not found' });
        }

        register.transactions.splice(txIndex, 1);
        await register.save();

        res.status(200).json({
            success: true,
            data: register,
            message: 'Transaction deleted',
        });
    } catch (err) {
        console.error('DailyCash deleteTransaction error:', err);
        res.status(500).json({ success: false, error: 'Failed to delete transaction' });
    }
};

// --- POST /closing  —  Close day with evening count & tally ---
export const setClosingBalance = async (req: Request, res: Response) => {
    try {
        const { date, denominations, closingCash, notes } = req.body;
        const targetDate = date || formatDateKey();

        let total = closingCash;
        if (denominations) {
            total = calculateDenominationsTotal(denominations);
        }

        if (typeof total !== 'number' || total < 0) {
            return res.status(400).json({ success: false, error: 'Invalid closing cash count' });
        }

        let register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            return res.status(404).json({ success: false, error: 'Register not found for this date' });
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

        res.status(200).json({
            success: true,
            data: register,
            message: 'Day successfully reconciled and closed',
        });
    } catch (err) {
        console.error('DailyCash setClosingBalance error:', err);
        res.status(500).json({ success: false, error: 'Failed to save closing balance' });
    }
};

// --- POST /reopen  —  Reopen a closed day for modifications ---
export const reopenDay = async (req: Request, res: Response) => {
    try {
        const { date } = req.body;
        const targetDate = date || formatDateKey();

        const register = await DailyCash.findOne({ date: targetDate });

        if (!register) {
            return res.status(404).json({ success: false, error: 'Register not found' });
        }

        register.isClosed = false;
        await register.save();

        res.status(200).json({
            success: true,
            data: register,
            message: 'Day reopened for editing',
        });
    } catch (err) {
        console.error('DailyCash reopenDay error:', err);
        res.status(500).json({ success: false, error: 'Failed to reopen day' });
    }
};

// --- GET /summary  —  Get recent history & monthly stats ---
export const getMonthlySummary = async (req: Request, res: Response) => {
    try {
        const limit = Number(req.query.limit) || 14;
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

        res.status(200).json({
            success: true,
            data: {
                recentRegisters,
                total30DayExpenses,
                total30DayIncome,
                categoryBreakdown: categoryMap,
                averageDailyExpense: monthlyRegisters.length > 0 ? Math.round(total30DayExpenses / monthlyRegisters.length) : 0,
            },
        });
    } catch (err) {
        console.error('DailyCash getMonthlySummary error:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch summary' });
    }
};
