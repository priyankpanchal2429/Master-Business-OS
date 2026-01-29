
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import Employee from '../models/Employee';

dotenv.config();

async function checkAtulOctRecord() {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        const employee = await Employee.findOne({ first_name: 'Atul' });
        if (!employee) { console.log('Atul not found'); return; }

        console.log(`Atul ID: ${employee._id}`);

        // Find Period starting Oct 27
        const period = await PayrollPeriod.findOne({ start_date: new Date('2025-10-27') });
        if (!period) { console.log('Oct 27 Period not found'); return; }

        console.log(`Period ID: ${period._id} (${period.start_date.toISOString()})`);

        const record = await PayrollRecord.findOne({
            employee_id: employee._id,
            payroll_period_id: period._id
        });

        if (!record) { console.log('No PayrollRecord found for Atul in Oct 27 period'); return; }

        console.log('--- RECORD DUMP ---');
        console.log(`Accumulated Bonus (DB Value): ${record.accumulated_bonus}`);
        console.log(`Status: ${record.status}`);
        console.log(`Total Additions: ${record.total_additions}`);

        const days = Math.round((record.accumulated_bonus || 0) / 35);
        console.log(`Calculated Days: ${days}`);

    } catch (error) {
        console.error(error);
    } finally {
        await mongoose.disconnect();
    }
}

checkAtulOctRecord();
