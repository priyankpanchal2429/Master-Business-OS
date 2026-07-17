
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import Employee from '../models/Employee';

dotenv.config();

async function checkAtulOctRecord() {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);

        const employee = await Employee.findOne({ first_name: 'Atul' });
                if (!employee) { return; }

        // Find Period starting Oct 27
        const period = await PayrollPeriod.findOne({ start_date: new Date('2025-10-27') });
                if (!period) { return; }

        const record = await PayrollRecord.findOne({
            employee_id: employee._id,
            payroll_period_id: period._id
        });

                if (!record) { return; }

        const days = Math.round((record.accumulated_bonus || 0) / 35);

    } catch (error) {
        console.error(error);
    } finally {
        await mongoose.disconnect();
    }
}

checkAtulOctRecord();
