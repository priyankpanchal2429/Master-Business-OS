import { Request, Response, NextFunction } from 'express';
import { DailyCashService } from './dailyCash.service';

/**
 * Daily Cash Controller
 *
 * Thin HTTP layer delegating domain logic to DailyCashService.
 * Funnels all errors to the global Express AppError handler.
 */

// GET /today
export const getTodayRegister = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const result = await DailyCashService.getTodayRegister(req.user!.id);
        res.status(200).json({
            success: true,
            data: result.register,
            suggestedOpening: result.suggestedOpening,
            suggestedDenominations: result.suggestedDenominations,
        });
    } catch (err) {
        next(err);
    }
};

// GET /date/:date
export const getRegisterByDate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const register = await DailyCashService.getRegisterByDate(req.params.date);
        res.status(200).json({ success: true, data: register });
    } catch (err) {
        next(err);
    }
};

// POST /opening
export const setOpeningBalance = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { date, denominations, openingCash } = req.body;
        const register = await DailyCashService.setOpeningBalance(
            req.user!.id,
            date,
            denominations,
            openingCash
        );
        res.status(200).json({
            success: true,
            data: register,
            message: 'Opening cash count updated successfully',
        });
    } catch (err) {
        next(err);
    }
};

// POST /transaction
export const addTransaction = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const register = await DailyCashService.addTransaction(req.user!.id, req.body);
        res.status(201).json({
            success: true,
            data: register,
            message: req.body.type === 'INCOME' ? 'Cash added to bag' : 'Expense recorded in diary',
        });
    } catch (err) {
        next(err);
    }
};

// PUT /transaction/:transactionId
export const updateTransaction = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const register = await DailyCashService.updateTransaction(
            req.params.transactionId,
            req.body
        );
        res.status(200).json({
            success: true,
            data: register,
            message: 'Transaction updated successfully',
        });
    } catch (err) {
        next(err);
    }
};

// DELETE /transaction/:transactionId
export const deleteTransaction = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const register = await DailyCashService.deleteTransaction(
            req.params.transactionId,
            req.query.date as string | undefined
        );
        res.status(200).json({
            success: true,
            data: register,
            message: 'Transaction deleted',
        });
    } catch (err) {
        next(err);
    }
};

// POST /closing
export const setClosingBalance = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { date, denominations, closingCash, notes } = req.body;
        const register = await DailyCashService.setClosingBalance(
            date,
            denominations,
            closingCash,
            notes
        );
        res.status(200).json({
            success: true,
            data: register,
            message: 'Day successfully reconciled and closed',
        });
    } catch (err) {
        next(err);
    }
};

// POST /reopen
export const reopenDay = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const register = await DailyCashService.reopenDay(req.body.date);
        res.status(200).json({
            success: true,
            data: register,
            message: 'Day reopened for editing',
        });
    } catch (err) {
        next(err);
    }
};

// GET /summary
export const getMonthlySummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const limit = Number(req.query.limit) || 14;
        const summary = await DailyCashService.getMonthlySummary(limit);
        res.status(200).json({
            success: true,
            data: summary,
        });
    } catch (err) {
        next(err);
    }
};
