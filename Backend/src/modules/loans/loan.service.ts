import { Loan, LoanLedger, ILoan, ILoanLedger } from '../../models/Loan';
import mongoose from 'mongoose';
import Employee from '../../models/Employee';

export type LoanStatus = 'ACTIVE' | 'CLOSED';

export interface UpdateLoanInput {
    amount?: number;
    date?: string;
    reason?: string;
    status?: LoanStatus;
}

export class LoanService {
    /**
     * Marks employee loans covered up to `periodEndDate` (or all active loans when unspecified)
     * as CLOSED and clears the employee's active loan flags once closing balance reaches zero.
     */
    private static async closeRecoveredLoans(
        employeeId: string | mongoose.Types.ObjectId,
        periodEndDate?: Date
    ) {
        await Employee.findByIdAndUpdate(employeeId, {
            loan_active: false,
            loan_balance_amount: 0
        });

        const loanFilter: Record<string, unknown> = {
            employeeId,
            status: 'ACTIVE'
        };
        if (periodEndDate) {
            loanFilter.date = { $lte: periodEndDate };
        }
        await Loan.updateMany(loanFilter, { $set: { status: 'CLOSED' } });
    }

    /**
     * Reconciles historical ACTIVE loans against employee balance and ledger repayments (FIFO),
     * automatically closing loans that have already been fully recovered.
     */
    private static async reconcileEmployeeLoanStatuses(
        employeeId: string | mongoose.Types.ObjectId,
        loans: ILoan[]
    ): Promise<ILoan[]> {
        const activeLoans = loans.filter(loan => loan.status !== 'CLOSED');
        if (activeLoans.length === 0) return loans;

        const [ledgers, emp] = await Promise.all([
            LoanLedger.find({ employeeId }).sort({ periodEndDate: -1 }).lean(),
            Employee.findById(employeeId).select('loan_active loan_balance_amount').lean()
        ]);

        const idsToClose = new Set<string>();
        const latestLedger = ledgers[0];

        if (emp && !emp.loan_active && (emp.loan_balance_amount || 0) <= 0) {
            for (const loan of activeLoans) {
                idsToClose.add(String(loan._id));
            }
        } else {
            if (latestLedger && latestLedger.closingBalance <= 0) {
                const cutoffMs = new Date(latestLedger.periodEndDate).getTime();
                for (const loan of activeLoans) {
                    if (new Date(loan.date).getTime() <= cutoffMs) {
                        idsToClose.add(String(loan._id));
                    }
                }
            }

            const totalRecovered = ledgers.reduce(
                (sum, ledger) => sum + Math.max(0, Number(ledger.deductionAmount) || 0),
                0
            );
            if (totalRecovered > 0) {
                let remainingRecovered = totalRecovered;
                const chronologicalLoans = loans
                    .slice()
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

                for (const loan of chronologicalLoans) {
                    const loanAmount = Math.max(0, Number(loan.amount) || 0);
                    if (remainingRecovered >= loanAmount) {
                        remainingRecovered -= loanAmount;
                        if (loan.status !== 'CLOSED') {
                            idsToClose.add(String(loan._id));
                        }
                    } else {
                        break;
                    }
                }
            }
        }

        if (idsToClose.size > 0) {
            const closeIds = Array.from(idsToClose);
            await Loan.updateMany(
                { _id: { $in: closeIds }, status: 'ACTIVE' },
                { $set: { status: 'CLOSED' } }
            );
            for (const loan of loans) {
                if (idsToClose.has(String(loan._id))) {
                    loan.status = 'CLOSED';
                }
            }
        }

        return loans;
    }

    // ---------------------------------------------------------
    // 1. ADD NEW LOAN
    // ---------------------------------------------------------
    static async addLoan(data: { employeeId: string; amount: number; date: string; reason?: string }) {
        const loanDate = new Date(data.date);

        // 1. Create the Loan Record (Disbursement)
        const newLoan = await Loan.create({
            employeeId: data.employeeId,
            amount: data.amount,
            date: loanDate,
            reason: data.reason,
            status: 'ACTIVE'
        });

        // 1.5 Update Employee Cache Fields
        // This ensures the Employee List shows "Active Loan" status correctly
        await Employee.findByIdAndUpdate(data.employeeId, {
            $inc: {
                loan_total_amount: data.amount,
                loan_balance_amount: data.amount
            },
            $set: { loan_active: true }
        });

        // 2. Find or Init the Ledger for the period covering this loan date
        // IMPORTANT: The caller must provide the period boundaries, OR we derive them.
        // For now, let's assume the controller helps us resolve the period, 
        // OR we just assume the standard Bi-Weekly logic allows us to find the period.
        // However, since "TimesheetModal" drives this, it KNOWS the period start/end.
        // To keep this pure, let's trigger a "refresh" of the ledger for that date's period
        // if we knew what the period was. 

        // Strategy: The Frontend will call `getOrInitLedger` immediately after adding a loan,
        // so we don't strictly need to force-update the ledger HERE, 
        // BUT for data integrity, if a ledger ALREADY exists for this period, we must update it.

        // We will leave the Ledger update to the `getOrInitLedger` call which will pick up this new loan
        // because we query `Loan` records by date range.

        return newLoan;
    }

    // ---------------------------------------------------------
    // 1.5 GET ALL LOANS (History)
    // ---------------------------------------------------------
    static async getEmployeeLoans(employeeId: string) {
        const loans = await Loan.find({ employeeId }).sort({ date: -1 });
        return await this.reconcileEmployeeLoanStatuses(employeeId, loans);
    }

    // Update a loan
    static async updateLoan(loanId: string, updates: UpdateLoanInput) {
        // 1. Get Old Loan to calc diff
        const oldLoan = await Loan.findById(loanId);
        if (!oldLoan) throw new Error('Loan not found');

        const sanitizedUpdates: Record<string, unknown> = {};
        if (updates.amount !== undefined) sanitizedUpdates.amount = updates.amount;
        if (updates.date !== undefined) sanitizedUpdates.date = updates.date;
        if (updates.reason !== undefined) sanitizedUpdates.reason = updates.reason;
        if (updates.status === 'ACTIVE' || updates.status === 'CLOSED') {
            sanitizedUpdates.status = updates.status;
        }

        const loan = await Loan.findByIdAndUpdate(loanId, sanitizedUpdates, { new: true });
        if (!loan) throw new Error('Loan not found');

        const oldStatus: LoanStatus = oldLoan.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE';
        const newStatus: LoanStatus = loan.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE';

        const totalDiff = updates.amount !== undefined ? updates.amount - oldLoan.amount : 0;
        const oldBalanceContrib = oldStatus === 'CLOSED' ? 0 : oldLoan.amount;
        const newBalanceContrib = newStatus === 'CLOSED' ? 0 : loan.amount;
        const balanceDiff = newBalanceContrib - oldBalanceContrib;

        // 2. Sync with Employee if Amount or Status changed
        if (totalDiff !== 0 || balanceDiff !== 0) {
            const emp = await Employee.findByIdAndUpdate(oldLoan.employeeId, {
                $inc: {
                    loan_total_amount: totalDiff,
                    loan_balance_amount: balanceDiff
                }
            }, { new: true });

            // Auto-fix active status and clamp negative cache balances
            if (emp) {
                let needsSave = false;
                if ((emp.loan_balance_amount || 0) < 0) {
                    emp.loan_balance_amount = 0;
                    needsSave = true;
                }
                if ((emp.loan_total_amount || 0) < 0) {
                    emp.loan_total_amount = 0;
                    needsSave = true;
                }
                if ((emp.loan_balance_amount || 0) <= 0 && emp.loan_active) {
                    emp.loan_active = false;
                    needsSave = true;
                } else if ((emp.loan_balance_amount || 0) > 0 && !emp.loan_active) {
                    emp.loan_active = true;
                    needsSave = true;
                }
                if (needsSave) {
                    await emp.save();
                }
            }
        }

        return loan;
    }

    // Delete a loan
    static async deleteLoan(loanId: string) {
        const loan = await Loan.findByIdAndDelete(loanId);
        if (!loan) throw new Error('Loan not found');

        const balanceRevert = loan.status === 'CLOSED' ? 0 : -loan.amount;

        // Sync with Employee (Revert amount)
        const emp = await Employee.findByIdAndUpdate(loan.employeeId, {
            $inc: {
                loan_total_amount: -loan.amount,
                loan_balance_amount: balanceRevert
            }
        }, { new: true });

        // Auto-fix active status
        if (emp && (emp.loan_balance_amount || 0) <= 0) {
            emp.loan_active = false;
            // Ensure no negative balance
            if ((emp.loan_balance_amount || 0) < 0) emp.loan_balance_amount = 0;
            if ((emp.loan_total_amount || 0) < 0) emp.loan_total_amount = 0;
            await emp.save();
        }

        return loan;
    }

    // ---------------------------------------------------------
    // 2. GET OR INITIALIZE LEDGER (The Core "Bank" Logic)
    // ---------------------------------------------------------
    static async getOrInitLedger(
        employeeId: string,
        periodStartDate: Date,
        periodEndDate: Date
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ): Promise<any> {

        // A. Check if Ledger exists
        let ledger = await LoanLedger.findOne({
            employeeId,
            periodStartDate: new Date(periodStartDate),
            periodEndDate: new Date(periodEndDate)
        });

        if (ledger) {
            // Recalculate "newLoanTotal" just in case a loan was added recently
            // This ensures if we add a loan, this ledger updates its Opening Balance component
            await this.recalculateLedger(ledger);
            return ledger;
        }

        // B. If NO Ledger, we must initialize it.
        // Logic: Opening Balance = (Prev Period Closing) + (New Loans in THIS Period)

        // 1. Find Previous Period Ledger
        // We assume "Previous Period" is the one ending strictly before this start date.
        // Sorting by startDate desc to get the immediately preceding one.
        const prevLedger = await LoanLedger.findOne({
            employeeId,
            periodEndDate: { $lt: new Date(periodStartDate) }
        }).sort({ periodEndDate: -1 });

        const prevClosingBalance = prevLedger ? prevLedger.closingBalance : 0;

        // 2. Find New Loans falling in THIS period
        const newLoans = await Loan.find({
            employeeId,
            date: { $gte: new Date(periodStartDate), $lte: new Date(periodEndDate) }
        });

        const newLoanTotal = newLoans.reduce((sum, loan) => sum + loan.amount, 0);

        // 3. Create the Ledger
        const openingBalance = prevClosingBalance + newLoanTotal;
        const closingBalance = openingBalance - 0; // Deduction is 0 initially

        ledger = await LoanLedger.create({
            employeeId,
            periodStartDate: new Date(periodStartDate),
            periodEndDate: new Date(periodEndDate),
            openingBalance,
            newLoanTotal,
            deductionAmount: 0,
            closingBalance
        });

        // C. Auto-populate Deduction from Employee Settings (if applicable)
        if (ledger.deductionAmount === 0 && ledger.closingBalance > 0) {
            const emp = await Employee.findById(employeeId);
            if (emp && emp.loan_active && emp.loan_weekly_deduction && emp.loan_weekly_deduction > 0) {
                // Default: 2 weeks per payroll (Bi-Weekly)
                let defaultDeduction = emp.loan_weekly_deduction * 2;

                // Cap at Opening Balance
                if (defaultDeduction > ledger.openingBalance) {
                    defaultDeduction = ledger.openingBalance;
                }

                ledger.deductionAmount = defaultDeduction;
                ledger.closingBalance = ledger.openingBalance - defaultDeduction;

                // Auto-deactivate loan & close recovered loan records when fully repaid via auto-deduction
                if (ledger.closingBalance <= 0) {
                    await this.closeRecoveredLoans(employeeId, ledger.periodEndDate);
                } else {
                    await Employee.findByIdAndUpdate(employeeId, {
                        loan_active: true,
                        loan_balance_amount: ledger.closingBalance
                    });
                }

                await ledger.save();
                                // console.log cleared
            }
        }

        // D. Prepare Rich Response (Include New Loan Details)
        // We re-fetch details to ensure we have the specific loan records for display
        const loansDetails = await Loan.find({
            employeeId,
            date: { $gte: new Date(periodStartDate), $lte: new Date(periodEndDate) }
        }).sort({ date: 1 });

        return {
            ...ledger.toObject(),
            newLoansDetails: loansDetails
        };
    }

    // ---------------------------------------------------------
    // 3. RECALCULATE LEDGER (Helper)
    // ---------------------------------------------------------
    static async recalculateLedger(ledger: ILoanLedger) {
        // 1. Re-fetch Previous Closing
        const prevLedger = await LoanLedger.findOne({
            employeeId: ledger.employeeId,
            periodEndDate: { $lt: ledger.periodStartDate }
        }).sort({ periodEndDate: -1 });
        const prevClosing = prevLedger ? prevLedger.closingBalance : 0;

        // 2. Re-fetch New Loans
        const newLoans = await Loan.find({
            employeeId: ledger.employeeId,
            date: { $gte: ledger.periodStartDate, $lte: ledger.periodEndDate }
        });
        const newLoanTotal = newLoans.reduce((sum, loan) => sum + loan.amount, 0);

        // 3. Update Fields
        // Opening = PrevClosing + NewCalls
        ledger.openingBalance = prevClosing + newLoanTotal;
        ledger.newLoanTotal = newLoanTotal;

        // 4. Update Closing
        // Validate deduction isn't > opening
        if (ledger.deductionAmount > ledger.openingBalance) {
            // If manual deduction is now invalid, we might want to cap it.
            // But for now, let's just let the Closing go negative? NO.
            // "Deduction cannot exceed openingBalance".
            // We'll cap it.
            ledger.deductionAmount = ledger.openingBalance;
        }

        ledger.closingBalance = ledger.openingBalance - ledger.deductionAmount;

        // Auto-deactivate loan & close recovered loan records when fully repaid via recalculation
        if (ledger.closingBalance <= 0) {
            await this.closeRecoveredLoans(ledger.employeeId, ledger.periodEndDate);
        } else {
            await Employee.findByIdAndUpdate(ledger.employeeId, {
                loan_active: true,
                loan_balance_amount: ledger.closingBalance
            });
        }

        await ledger.save();
    }

    // ---------------------------------------------------------
    // 4. UPDATE DEDUCTION
    // ---------------------------------------------------------
    static async updateDeduction(ledgerId: string, amount: number) {
        const ledger = await LoanLedger.findById(ledgerId);
        if (!ledger) throw new Error('Ledger not found');

        if (ledger.isFinalized) throw new Error('Cannot edit finalized ledger');

        if (amount > ledger.openingBalance) {
            throw new Error('Deduction cannot exceed Opening Balance');
        }

        ledger.deductionAmount = amount;
        ledger.closingBalance = ledger.openingBalance - amount;

        // Sync employee loan balance & close recovered loan records when fully repaid
        if (ledger.closingBalance <= 0) {
            await this.closeRecoveredLoans(ledger.employeeId, ledger.periodEndDate);
        } else {
            await Employee.findByIdAndUpdate(ledger.employeeId, {
                loan_active: true,
                loan_balance_amount: ledger.closingBalance
            });
        }

        await ledger.save();
        return ledger;
    }
}
