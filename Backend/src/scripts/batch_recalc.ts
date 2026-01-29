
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

        // Target Period: Jan 19 - Feb 1
        const PERIOD_ID = '696d68b8fb4b8f78bb3dac6e';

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
