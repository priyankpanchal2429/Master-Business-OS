import mongoose from 'mongoose';
import { config } from '../config/env';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import Employee from '../models/Employee';

const connectDB = async () => {
    try {
        await mongoose.connect(config.db.url);
        console.log('MongoDB Connected');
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

        console.log(`Searching for period: ${start.toDateString()} to ${end.toDateString()}`);

        const period = await PayrollPeriod.findOne({
            start_date: { $gte: start, $lte: new Date(start.getTime() + 86400000) }, // approximate match for start
            // end_date: ... 
        });

        if (!period) {
            console.log("No exact period found matching start date 19 Jan 2026.");
            // List all periods to help debug
            const periods = await PayrollPeriod.find().sort({ start_date: -1 }).limit(5);
            console.log("Recent Periods found:");
            periods.forEach(p => console.log(`- ${p.start_date.toDateString()} to ${p.end_date.toDateString()} (ID: ${p._id})`));
            return;
        }

        console.log(`Found Period: ${period.start_date.toDateString()} - ${period.end_date.toDateString()} (ID: ${period._id})`);

        // 2. Aggregate Net Pay
        const records = await PayrollRecord.find({ payroll_period_id: period._id });

        console.log(`Found ${records.length} records.`);

        let totalNetPay = 0;
        const width = 40;

        console.log("\nEmployee Breakdown:");
        console.log("-".repeat(width + 20));
        console.log(`${"Employee".padEnd(width)} | Net Pay`);
        console.log("-".repeat(width + 20));

        for (const record of records) {
            const emp = await Employee.findById(record.employee_id);
            const name = emp ? `${emp.first_name} ${emp.last_name}` : "Unknown";
            const net = record.net_pay || 0;
            totalNetPay += net;
            console.log(`${name.padEnd(width)} | ₹${net.toLocaleString()}`);
        }

        console.log("-".repeat(width + 20));
        console.log(`${"TOTAL NET PAY".padEnd(width)} | ₹${totalNetPay.toLocaleString()}`);
        console.log("-".repeat(width + 20));

    } catch (error) {
        console.error("Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};

run();
