
import mongoose from 'mongoose';
import { PayrollRecord } from '../models/Payroll';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const checkManuals = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
                // console.log cleared

        const records: any[] = await PayrollRecord.find({
            $or: [
                { manual_additions: { $gt: 0 } },
                { manual_deductions: { $gt: 0 } }
            ]
        }).populate('employee_id');

                // console.log cleared

        records.forEach(r => {
            const emp: any = r.employee_id;
                        // console.log cleared
        });

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkManuals();
