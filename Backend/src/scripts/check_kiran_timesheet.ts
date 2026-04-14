import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI || '';

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    
    const kiran = await db.collection('employees').findOne({ first_name: /Kiran/i });

    const period = await db.collection('payrollperiods').findOne({ start_date: new Date('2026-03-30T00:00:00.000Z') });
    
    if (period) {
        const record = await db.collection('payrollrecords').findOne({ employee_id: kiran?._id, payroll_period_id: period._id });
        if (record) {
            console.log(JSON.stringify(record.timesheet, null, 2));
        }
    }
    
    await mongoose.disconnect();
}

main().catch(console.error);
