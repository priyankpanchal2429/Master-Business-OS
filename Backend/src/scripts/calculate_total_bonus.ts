
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollPeriod, PayrollRecord } from '../models/Payroll';
import Employee from '../models/Employee';

// Load env
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const calculateTotalBonus = async () => {
    try {
        const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/master-business-os';
                // console.log cleared
        await mongoose.connect(uri);
                // console.log cleared

        // 1. Find Current Period (Jan 19 - Feb 1)
        // or just find the period with the latest endDate?
        const currentPeriod = await PayrollPeriod.findOne({
            start_date: { $lte: new Date() },
            end_date: { $gte: new Date() }
        }).sort({ start_date: -1 });

        if (!currentPeriod) {
                        // console.log cleared
            // Fallback to latest period
        }

        const period = currentPeriod || await PayrollPeriod.findOne().sort({ start_date: -1 });

        if (!period) {
                        // console.log cleared
            return;
        }

                // console.log cleared.toDateString()} - ${new Date(period.end_date).toDateString()}`);

        // 2. Get Records
        const records = await PayrollRecord.find({ payroll_period_id: period._id });
                // console.log cleared

        // 3. Sum Bonus
        let totalBonus = 0;
        let totalDays = 0;
        let employeeCount = 0;

        for (const record of records) {
            const hasBonus = (record.bonus_amount_till_date || 0) > 0;
            if (hasBonus) {
                const emp = await Employee.findById(record.employee_id).select('first_name last_name');
                const name = emp ? `${emp.first_name} ${emp.last_name}` : record.employee_id;

                                // console.log cleared`);

                totalBonus += (record.bonus_amount_till_date || 0);
                totalDays += (record.total_present_days_till_date || 0);
                employeeCount++;
            }
        }

                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared}`);
                // console.log cleared

    } catch (error) {
        console.error("Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};

calculateTotalBonus();
