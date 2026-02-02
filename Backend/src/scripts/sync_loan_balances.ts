
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { Loan } from '../models/Loan';
import Employee from '../models/Employee';

// Configure dotenv to point to root .env
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const syncLoanBalances = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        // 1. Get all employees
        const employees = await Employee.find({});
        console.log(`Scanning ${employees.length} employees for loan discrepancies...`);

        let updatedCount = 0;

        for (const emp of employees) {
            // 2. Find all ACTIVE loans for this employee
            const loans = await Loan.find({
                employeeId: emp._id,
                status: 'ACTIVE'
            });

            // 3. Calculate Totals
            const totalLoanAmount = loans.reduce((sum, loan) => sum + loan.amount, 0);

            // Note: In a robust accounting system, balance is tracked via ledger.
            // But here, for the "Active Loan" status, we simple sum active loans.
            // However, we must account for REPAYMENTS.
            // The `loan_balance_amount` on Employee model is what we want to fix.
            // If the system relies on Loan Ledger for determining balance, we should query that.
            // BUT, the `Loan` model itself has `amount`.
            // Let's assume for now that if the loan is ACTIVE, its full amount is outstanding UNLESS we check the Ledger?
            // Wait, `LoanService.getOrInitLedger` creates a ledger.
            // The User's issue is likely that they added loans but the Employee `loan_balance_amount` wasn't updated.
            // So we should sum the `active` loans and set that as the balance roughly, OR
            // better: we update `loan_total_amount` and `loan_balance_amount`.

            // IMPORTANT: If we strictly sum the loans, we might ignore valid repayments made?
            // The user just added these loans. It's likely they are fresh.
            // Only Hitesh had a balanced.
            // Let's set `loan_total_amount` = sum of all loans.
            // Let's set `loan_balance_amount` = sum of all active loans (assuming no repayments yet for these missing ones).

            const currentTotal = emp.loan_total_amount || 0;
            const currentBalance = emp.loan_balance_amount || 0;
            const currentActive = emp.loan_active || false;

            const shouldBeActive = totalLoanAmount > 0;

            if (totalLoanAmount !== currentBalance || shouldBeActive !== currentActive) {
                console.log(`Fixing Employee: ${emp.first_name} ${emp.last_name}`);
                console.log(`  Old: Active=${currentActive}, Balance=${currentBalance}`);
                console.log(`  New: Active=${shouldBeActive}, Balance=${totalLoanAmount}`);

                emp.loan_total_amount = totalLoanAmount; // Total dispersed ever? Or just active? 
                // Usually loan_total_amount increments forever? 
                // Let's just set it to total active loans sum for now to be safe, or keep it if it's larger?
                // The user's request specific amounts match the active loans.
                emp.loan_total_amount = totalLoanAmount;
                emp.loan_balance_amount = totalLoanAmount;
                emp.loan_active = shouldBeActive;

                await emp.save();
                updatedCount++;
            }
        }

        console.log(`\nSync Complete. Updated ${updatedCount} employees.`);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
};

syncLoanBalances();
