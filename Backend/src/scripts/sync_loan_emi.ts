/**
 * Migration Script: Sync Loan EMI from LoanLedger to PayrollRecord
 * 
 * Run: npx ts-node src/scripts/sync_loan_emi.ts
 */

import mongoose from 'mongoose';
import { config } from '../config/env';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import { LoanLedger } from '../models/Loan';

async function syncLoanEmi() {
    try {
        // Connect to MongoDB using app config
        await mongoose.connect(config.db.url);
        console.log('Connected to MongoDB');

        // Get all PayrollRecords with their periods
        const records = await PayrollRecord.find({}).populate('payroll_period_id');
        console.log(`Found ${records.length} PayrollRecords to process`);

        let updated = 0;
        let skipped = 0;

        for (const record of records) {
            const period = record.payroll_period_id as any;
            if (!period) {
                skipped++;
                continue;
            }

            // Find matching LoanLedger
            const ledger = await LoanLedger.findOne({
                employeeId: record.employee_id,
                periodStartDate: period.start_date,
                periodEndDate: period.end_date
            });

            if (ledger && ledger.deductionAmount > 0) {
                // Update the PayrollRecord with loan_emi_amount
                await PayrollRecord.findByIdAndUpdate(record._id, {
                    loan_emi_amount: ledger.deductionAmount
                });
                console.log(`Updated record ${record._id}: loan_emi_amount = ${ledger.deductionAmount}`);
                updated++;
            } else {
                skipped++;
            }
        }

        console.log(`\n=== Migration Complete ===`);
        console.log(`Updated: ${updated}`);
        console.log(`Skipped: ${skipped} (no matching loan ledger or 0 deduction)`);

        await mongoose.disconnect();
        console.log('Disconnected from MongoDB');
        process.exit(0);

    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

syncLoanEmi();
