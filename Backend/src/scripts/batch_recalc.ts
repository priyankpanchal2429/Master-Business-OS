
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollService } from '../modules/payroll/payroll.service';
import { PayrollRecord } from '../models/Payroll';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function batchRecalc() {
    try {
        await mongoose.connect(MONGODB_URI);
                // console.log cleared

        // Find dynamic period containing "Today" (2026-01-30)
        const todayStr = '2026-01-30'; // Hardcoded to match verified date for safety in this context
        const todayDate = new Date(todayStr);

        const { PayrollPeriod } = require('../models/Payroll');
        const period = await PayrollPeriod.findOne({
            start_date: { $lte: todayDate },
            end_date: { $gte: todayDate }
        });

        if (!period) {
            console.error("No active period found for " + todayStr);
            process.exit(1);
        }

        const PERIOD_ID = period._id;
                // console.log cleared`);

        const records = await PayrollRecord.find({ payroll_period_id: PERIOD_ID });
                // console.log cleared

        const systemActorId = '000000000000000000000000';

        for (const record of records) {
            if (record.status === 'PAID') {
                continue;
            }

                        // console.log cleared...`);

            // Trigger Save (Forces Re-run of Logic)
            await PayrollService.saveTimesheet(systemActorId, record._id.toString(), {
                timesheet: record.timesheet || [],
                advance_entries: record.advance_entries
            });

                        // console.log cleared
        }

                // console.log cleared

        await mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
        await mongoose.disconnect();
    }
}

batchRecalc();
