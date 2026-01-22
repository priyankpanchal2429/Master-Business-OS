import { Request, Response } from 'express';
import { LoanService } from './loan.service';

export class LoanController {

    // POST /api/employees/:employeeId/loans
    static async addLoan(req: Request, res: Response) {
        try {
            const { employeeId } = req.params;
            const { amount, date, reason } = req.body;
            if (!employeeId || !amount || !date) {
                return res.status(400).json({ message: 'Missing required fields' });
            }

            const loan = await LoanService.addLoan({ employeeId, amount, date, reason });
            res.status(201).json(loan);
        } catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    // GET /api/employees/:employeeId/loans (List)
    static async getLoans(req: Request, res: Response) {
        try {
            const { employeeId } = req.params;
            if (!employeeId) {
                return res.status(400).json({ message: 'Missing employeeId' });
            }
            const loans = await LoanService.getEmployeeLoans(employeeId as string);
            res.json(loans);
        } catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    // PUT /api/employees/:employeeId/loans/:loanId
    static async updateLoan(req: Request, res: Response) {
        try {
            const { loanId } = req.params;
            const updates = req.body; // { amount, date }

            const updatedLoan = await LoanService.updateLoan(loanId, updates);
            res.json(updatedLoan);
        } catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    // DELETE /api/employees/:employeeId/loans/:loanId
    static async deleteLoan(req: Request, res: Response) {
        try {
            const { loanId } = req.params;
            await LoanService.deleteLoan(loanId);
            res.json({ message: 'Loan deleted successfully' });
        } catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    // GET /api/employees/:employeeId/loans/ledger
    // Expects query params: startDate, endDate
    static async getLedger(req: Request, res: Response) {
        try {
            const { employeeId } = req.params;
            const { startDate, endDate } = req.query;

            if (!employeeId || !startDate || !endDate) {
                return res.status(400).json({ message: 'Missing query parameters' });
            }

            const ledger = await LoanService.getOrInitLedger(
                employeeId as string,
                new Date(startDate as string),
                new Date(endDate as string)
            );
            res.json(ledger);
        } catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    // PUT /api/loans/ledger/:id
    static async updateDeduction(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const { amount } = req.body;

            if (amount === undefined) {
                return res.status(400).json({ message: 'Amount is required' });
            }

            const ledger = await LoanService.updateDeduction(id, amount);
            res.json(ledger);
        } catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }
}
