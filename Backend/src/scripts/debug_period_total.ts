
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollRecord } from '../models/Payroll';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function debugPeriodTotal() {
    try {
        await mongoose.connect(MONGODB_URI);
                // console.log cleared

        const PERIOD_ID = '696d68b8fb4b8f78bb3dac6e'; // 19 Jan - 1 Feb

        // Fetch ALL records for the period (Strict Spec: No status filter)
        const records = await PayrollRecord.find({ payroll_period_id: PERIOD_ID });

        let totalNetPay = 0;
                // console.log cleared ---`);

        for (const r of records) {
                        // console.log cleared
            totalNetPay += r.net_pay;
        }

                // console.log cleared: ₹${totalNetPay}`);

        await mongoose.disconnect();
    } catch (error) {
        console.error(error);
        await mongoose.disconnect();
    }
}

debugPeriodTotal();
