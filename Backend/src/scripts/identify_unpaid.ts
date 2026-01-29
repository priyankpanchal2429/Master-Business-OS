
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollRecord } from '../models/Payroll';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function identifyNonZero() {
    try {
        await mongoose.connect(MONGODB_URI);
        const db = mongoose.connection.db;

        // Jan 19 Period ID: 696d68b8fb4b8f78bb3dac6e
        const PERIOD_ID = '696d68b8fb4b8f78bb3dac6e';

        const records = await PayrollRecord.find({
            payroll_period_id: PERIOD_ID,
            net_pay: { $gt: 0 }
        });

        console.log(`Found ${records.length} records with non-zero Net Pay.`);

        // Fetch employee names using native collection to avoid schema issues if any
        const employeesCollection = db!.collection('employees');

        for (const r of records) {
            const emp = await employeesCollection.findOne({ _id: r.employee_id });
            const name = emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown';
            console.log(`- ${name} (ID: ${r.employee_id}): ₹${r.net_pay}`);
        }

        await mongoose.disconnect();
    } catch (error) {
        console.error(error);
        await mongoose.disconnect();
    }
}

identifyNonZero();
