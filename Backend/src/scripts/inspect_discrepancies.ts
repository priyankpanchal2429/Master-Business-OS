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
        // 1. Find Period (19 Jan - 1 Feb)
        const start = new Date('2026-01-19');
        const period = await PayrollPeriod.findOne({
            start_date: { $gte: start, $lte: new Date(start.getTime() + 86400000) }
        });

        if (!period) {
                        // console.log cleared
            return;
        }

        // 2. Target Employees
        const targetNames = ['Nilay Dhimmar', 'Atul Gamit', 'Dev Vansiya'];

                // console.log cleared

        for (const name of targetNames) {
            const [first, ...lastParts] = name.split(' ');
            const last = lastParts.join(' ');

            const emp = await Employee.findOne({ first_name: first, last_name: last });
            if (!emp) {
                                // console.log cleared
                continue;
            }

            const record: any = await PayrollRecord.findOne({
                payroll_period_id: period._id,
                employee_id: emp._id
            });

            if (!record) {
                                // console.log cleared
                continue;
            }

                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared
                        // console.log cleared => t.startTime).length}`);

            if (record.advance_entries && record.advance_entries.length > 0) {
                                // console.log cleared
                record.advance_entries.forEach((e: any) => {
                                        // console.log cleared`);
                });
            }
        }

    } catch (error) {
        console.error("Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};

run();
