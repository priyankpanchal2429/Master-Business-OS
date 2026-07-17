import mongoose from 'mongoose';
import { config } from '../config/env';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import Employee from '../models/Employee';

const connectDB = async () => {
    try {
        await mongoose.connect(config.db.url);
                // console.log cleared
    } catch (err) {
        console.error('Connection Error:', err);
        process.exit(1);
    }
};

const run = async () => {
    await connectDB();

    try {
        // 1. Find Period
        // User asked for 19/Jan/26 - 1/Feb/26
        // Note: Dates in DB might be stored with time components, so we search by range or just exact string match 
        // if user input matches strict period boundaries.
        // Let's try to find a period that overlaps or matches.

        const start = new Date('2025-11-10');
        const end = new Date('2025-11-24');

        const period = await PayrollPeriod.findOne({
            start_date: { $gte: start, $lte: new Date(start.getTime() + 86400000) }, // approximate match for start
            // end_date: ... 
        });

        if (!period) {
            // List all periods to help debug
            const periods = await PayrollPeriod.find().sort({ start_date: -1 }).limit(5);
            return;
        }


        // 2. Aggregate Net Pay
        const records = await PayrollRecord.find({ payroll_period_id: period._id });


        let totalNetPay = 0;
        const width = 40;


        for (const record of records) {
            const emp = await Employee.findById(record.employee_id);
            const name = emp ? `${emp.first_name} ${emp.last_name}` : "Unknown";
            const net = record.net_pay || 0;
            totalNetPay += net;
        }

    } catch (error) {
        console.error("Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};

run();
