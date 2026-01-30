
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
        console.log('Connected to MongoDB');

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
        console.log(`Target Period: ${period.start_date} - ${period.end_date} (ID: ${PERIOD_ID})`);

        const records = await PayrollRecord.find({ payroll_period_id: PERIOD_ID });
        console.log(`Found ${records.length} records to recalculate.`);

        const systemActorId = '000000000000000000000000';

        for (const record of records) {
            if (record.status === 'PAID') {
                continue;
            }

            console.log(`Recalculating ${record.employee_id} (Current Net: ${record.net_pay})...`);

            // Trigger Save (Forces Re-run of Logic)
            await PayrollService.saveTimesheet(systemActorId, record._id.toString(), {
                timesheet: record.timesheet || [],
                advance_entries: record.advance_entries
            });

            console.log(`Done.`);
        }

        console.log('Batch Recalculation Complete.');

        await mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
        await mongoose.disconnect();
    }
}

batchRecalc();
