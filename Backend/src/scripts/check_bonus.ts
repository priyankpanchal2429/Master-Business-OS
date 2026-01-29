/**
 * Quick script to check bonus values in the database
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

import { PayrollPeriod, PayrollRecord } from '../models/Payroll';

async function check() {
    await mongoose.connect(process.env.MONGODB_URI!);

    // Get all periods sorted by start date (most recent first)
    const periods = await PayrollPeriod.find().sort({ start_date: -1 }).limit(5).lean();
    console.log('\n=== Recent Periods ===');
    periods.forEach(p => {
        console.log(`Period: ${p.start_date} - ${p.end_date} | ID: ${p._id}`);
    });

    // Check records for the most recent period
    if (periods.length > 0) {
        const latestPeriod = periods[0];
        console.log(`\n=== Records for period ${latestPeriod.start_date} ===`);

        const records = await PayrollRecord.find({ payroll_period_id: latestPeriod._id })
            .select('employee_id total_present_days_till_date bonus_amount_till_date')
            .limit(10);

        records.forEach((rec: any) => {
            console.log(`  EmpID ${rec.employee_id}: Days=${rec.total_present_days_till_date || 0}, Bonus=₹${rec.bonus_amount_till_date || 0}`);
        });

        // Now check the Jan 19 - Feb 1 period specifically
        const janPeriod = periods.find((p: any) => p.start_date.toString().includes('Jan 19'));
        if (janPeriod) {
            console.log(`\n=== Records for Jan 19 - Feb 1 period ===`);
            const janRecords = await PayrollRecord.find({ payroll_period_id: janPeriod._id })
                .select('employee_id total_present_days_till_date bonus_amount_till_date')
                .limit(10);
            janRecords.forEach((rec: any) => {
                console.log(`  EmpID ${rec.employee_id}: Days=${rec.total_present_days_till_date || 0}, Bonus=₹${rec.bonus_amount_till_date || 0}`);
            });
        }
    }

    await mongoose.disconnect();
}

check().catch(console.error);
