import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LoanService } from '../loan.service';
import { Loan, LoanLedger } from '../../../models/Loan';
import Employee from '../../../models/Employee';

describe('LoanService - Financial Ledger & Domain Balance Tests', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe('addLoan', () => {
        it('creates a new loan and increments employee loan balance & sets loan_active: true', async () => {
            const mockLoan = {
                _id: 'loan-1',
                employeeId: 'emp-101',
                amount: 5000,
                date: new Date('2026-11-01'),
                status: 'ACTIVE',
            };

            vi.spyOn(Loan, 'create').mockResolvedValue(mockLoan as any);
            const empUpdateSpy = vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue({} as any);

            const result = await LoanService.addLoan({
                employeeId: 'emp-101',
                amount: 5000,
                date: '2026-11-01',
                reason: 'Emergency medical advance',
            });

            expect(result).toBeDefined();
            expect(result.amount).toBe(5000);
            expect(empUpdateSpy).toHaveBeenCalledWith(
                'emp-101',
                expect.objectContaining({
                    $inc: {
                        loan_total_amount: 5000,
                        loan_balance_amount: 5000,
                    },
                    $set: { loan_active: true },
                })
            );
        });
    });

    describe('updateLoan', () => {
        it('throws an error if loan to update does not exist', async () => {
            vi.spyOn(Loan, 'findById').mockResolvedValue(null);

            await expect(
                LoanService.updateLoan('non-existent-loan', { amount: 6000 })
            ).rejects.toThrowError('Loan not found');
        });

        it('adjusts employee balance by the delta and flips loan_active if balance reaches zero', async () => {
            const oldLoan = {
                _id: 'loan-1',
                employeeId: 'emp-101',
                amount: 5000,
            };
            vi.spyOn(Loan, 'findById').mockResolvedValue(oldLoan as any);
            vi.spyOn(Loan, 'findByIdAndUpdate').mockResolvedValue({
                ...oldLoan,
                amount: 2000,
            } as any);

            const mockEmp = {
                _id: 'emp-101',
                loan_balance_amount: 0,
                loan_active: true,
                save: vi.fn(),
            };
            vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue(mockEmp as any);

            await LoanService.updateLoan('loan-1', { amount: 2000 });

            // diff is 2000 - 5000 = -3000
            expect(Employee.findByIdAndUpdate).toHaveBeenCalledWith(
                'emp-101',
                {
                    $inc: {
                        loan_total_amount: -3000,
                        loan_balance_amount: -3000,
                    },
                },
                { new: true }
            );

            expect(mockEmp.loan_active).toBe(false);
            expect(mockEmp.save).toHaveBeenCalled();
        });
    });

    describe('deleteLoan', () => {
        it('throws an error if loan to delete does not exist', async () => {
            vi.spyOn(Loan, 'findByIdAndDelete').mockResolvedValue(null);

            await expect(LoanService.deleteLoan('missing-loan')).rejects.toThrowError('Loan not found');
        });

        it('reverts employee loan total and balance, ensuring non-negative values', async () => {
            const mockLoan = {
                _id: 'loan-to-del',
                employeeId: 'emp-101',
                amount: 3000,
            };
            vi.spyOn(Loan, 'findByIdAndDelete').mockResolvedValue(mockLoan as any);

            const mockEmp = {
                _id: 'emp-101',
                loan_balance_amount: -100, // Simulating an overshoot
                loan_total_amount: -100,
                loan_active: true,
                save: vi.fn(),
            };
            vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue(mockEmp as any);

            await LoanService.deleteLoan('loan-to-del');

            expect(Employee.findByIdAndUpdate).toHaveBeenCalledWith(
                'emp-101',
                {
                    $inc: {
                        loan_total_amount: -3000,
                        loan_balance_amount: -3000,
                    },
                },
                { new: true }
            );

            expect(mockEmp.loan_active).toBe(false);
            expect(mockEmp.loan_balance_amount).toBe(0);
            expect(mockEmp.loan_total_amount).toBe(0);
            expect(mockEmp.save).toHaveBeenCalled();
        });
    });

    describe('updateDeduction', () => {
        it('throws an error if ledger does not exist', async () => {
            vi.spyOn(LoanLedger, 'findById').mockResolvedValue(null);

            await expect(LoanService.updateDeduction('ledger-missing', 500)).rejects.toThrowError('Ledger not found');
        });

        it('throws an error if attempting to modify a finalized ledger', async () => {
            const mockLedger = {
                _id: 'ledger-locked',
                isFinalized: true,
                openingBalance: 2000,
            };
            vi.spyOn(LoanLedger, 'findById').mockResolvedValue(mockLedger as any);

            await expect(LoanService.updateDeduction('ledger-locked', 500)).rejects.toThrowError(
                'Cannot edit finalized ledger'
            );
        });

        it('throws an error if deduction amount exceeds opening balance', async () => {
            const mockLedger = {
                _id: 'ledger-active',
                isFinalized: false,
                openingBalance: 1500,
            };
            vi.spyOn(LoanLedger, 'findById').mockResolvedValue(mockLedger as any);

            await expect(LoanService.updateDeduction('ledger-active', 2000)).rejects.toThrowError(
                'Deduction cannot exceed Opening Balance'
            );
        });

        it('updates deduction and closing balance, auto-deactivating employee loan and closing Loan records if fully repaid', async () => {
            const periodEndDate = new Date('2026-11-14');
            const mockLedger = {
                _id: 'ledger-active',
                employeeId: 'emp-101',
                periodEndDate,
                isFinalized: false,
                openingBalance: 1500,
                deductionAmount: 0,
                closingBalance: 1500,
                save: vi.fn(),
            };
            vi.spyOn(LoanLedger, 'findById').mockResolvedValue(mockLedger as any);
            const empUpdateSpy = vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue({} as any);
            const loanCloseSpy = vi.spyOn(Loan, 'updateMany').mockResolvedValue({ modifiedCount: 1 } as any);

            const updated = await LoanService.updateDeduction('ledger-active', 1500);

            expect(updated.deductionAmount).toBe(1500);
            expect(updated.closingBalance).toBe(0);
            expect(mockLedger.save).toHaveBeenCalled();
            expect(empUpdateSpy).toHaveBeenCalledWith('emp-101', {
                loan_active: false,
                loan_balance_amount: 0,
            });
            expect(loanCloseSpy).toHaveBeenCalledWith(
                { employeeId: 'emp-101', status: 'ACTIVE', date: { $lte: periodEndDate } },
                { $set: { status: 'CLOSED' } },
            );
        });

        it('updates employee balance cleanly when partial deduction leaves remaining balance > 0', async () => {
            const mockLedger = {
                _id: 'ledger-partial',
                employeeId: 'emp-101',
                isFinalized: false,
                openingBalance: 5000,
                deductionAmount: 0,
                closingBalance: 5000,
                save: vi.fn(),
            };
            vi.spyOn(LoanLedger, 'findById').mockResolvedValue(mockLedger as any);
            const empUpdateSpy = vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue({} as any);

            const updated = await LoanService.updateDeduction('ledger-partial', 1500);

            expect(updated.closingBalance).toBe(3500);
            expect(empUpdateSpy).toHaveBeenCalledWith('emp-101', {
                loan_active: true,
                loan_balance_amount: 3500,
            });
        });
    });

    describe('manual loan closure & getEmployeeLoans reconciliation', () => {
        it('allows manually closing an active loan and sets Employee.loan_active false when balance hits zero', async () => {
            const oldLoan = {
                _id: 'loan-1',
                employeeId: 'emp-101',
                amount: 4000,
                status: 'ACTIVE',
            };
            vi.spyOn(Loan, 'findById').mockResolvedValue(oldLoan as any);
            vi.spyOn(Loan, 'findByIdAndUpdate').mockResolvedValue({
                ...oldLoan,
                status: 'CLOSED',
            } as any);

            const mockEmp = {
                _id: 'emp-101',
                loan_balance_amount: 0,
                loan_total_amount: 4000,
                loan_active: true,
                save: vi.fn(),
            };
            const empUpdateSpy = vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue(mockEmp as any);

            const closed = await LoanService.updateLoan('loan-1', { status: 'CLOSED' });

            expect(closed.status).toBe('CLOSED');
            expect(empUpdateSpy).toHaveBeenCalledWith(
                'emp-101',
                {
                    $inc: {
                        loan_total_amount: 0,
                        loan_balance_amount: -4000,
                    },
                },
                { new: true },
            );
            expect(mockEmp.loan_active).toBe(false);
            expect(mockEmp.save).toHaveBeenCalled();
        });

        it('closes stale ACTIVE loan records automatically when getEmployeeLoans detects full recovery', async () => {
            const activeLoanDoc: any = {
                _id: 'loan-stale',
                employeeId: 'emp-101',
                amount: 3000,
                date: new Date('2026-10-01'),
                status: 'ACTIVE',
            };
            vi.spyOn(Loan, 'find').mockReturnValue({
                sort: vi.fn().mockResolvedValue([activeLoanDoc]),
            } as any);
            vi.spyOn(LoanLedger, 'find').mockReturnValue({
                sort: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue([
                        { periodEndDate: new Date('2026-10-15'), deductionAmount: 3000, closingBalance: 0 },
                    ]),
                }),
            } as any);
            vi.spyOn(Employee, 'findById').mockReturnValue({
                select: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue({ loan_active: false, loan_balance_amount: 0 }),
                }),
            } as any);
            const loanCloseSpy = vi.spyOn(Loan, 'updateMany').mockResolvedValue({ modifiedCount: 1 } as any);

            const loans = await LoanService.getEmployeeLoans('emp-101');

            expect(loanCloseSpy).toHaveBeenCalledWith(
                { _id: { $in: ['loan-stale'] }, status: 'ACTIVE' },
                { $set: { status: 'CLOSED' } },
            );
            expect(loans[0].status).toBe('CLOSED');
        });
    });

    describe('recalculateLedger', () => {
        it('recalculates opening balance from previous closing + new loans and caps deduction if exceeded', async () => {
            vi.spyOn(Employee, 'findByIdAndUpdate').mockResolvedValue({} as any);
            const loanCloseSpy = vi.spyOn(Loan, 'updateMany').mockResolvedValue({ modifiedCount: 2 } as any);

            // Previous ledger with closing balance of 1200
            const prevLedger = {
                employeeId: 'emp-101',
                closingBalance: 1200,
            };
            vi.spyOn(LoanLedger, 'findOne').mockReturnValue({
                sort: vi.fn().mockResolvedValue(prevLedger),
            } as any);

            // New loan in period of 800
            vi.spyOn(Loan, 'find').mockResolvedValue([
                { amount: 500 },
                { amount: 300 },
            ] as any);

            const mockLedger: any = {
                employeeId: 'emp-101',
                periodStartDate: new Date('2026-11-01'),
                periodEndDate: new Date('2026-11-14'),
                openingBalance: 0,
                deductionAmount: 2500, // Exceeds opening balance of (1200 + 800 = 2000)
                closingBalance: 0,
                newLoanTotal: 0,
                save: vi.fn(),
            };

            await LoanService.recalculateLedger(mockLedger);

            // Opening balance = 1200 + 800 = 2000
            expect(mockLedger.openingBalance).toBe(2000);
            expect(mockLedger.newLoanTotal).toBe(800);
            // Deduction capped at 2000
            expect(mockLedger.deductionAmount).toBe(2000);
            // Closing balance is 2000 - 2000 = 0
            expect(mockLedger.closingBalance).toBe(0);
            expect(mockLedger.save).toHaveBeenCalled();
            expect(loanCloseSpy).toHaveBeenCalledWith(
                { employeeId: 'emp-101', status: 'ACTIVE', date: { $lte: mockLedger.periodEndDate } },
                { $set: { status: 'CLOSED' } },
            );
        });
    });
});
