
import mongoose from 'mongoose';
import { PayrollRecord } from '../models/Payroll';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const checkManuals = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to DB');

        const records: any[] = await PayrollRecord.find({
            $or: [
                { manual_additions: { $gt: 0 } },
                { manual_deductions: { $gt: 0 } }
            ]
        }).populate('employee_id');

        console.log(`Found ${records.length} records with manual adjustments.`);

        records.forEach(r => {
            const emp: any = r.employee_id;
            console.log(`Emp: ${emp.first_name} ${emp.last_name} | Add: ${r.manual_additions} | Ded: ${r.manual_deductions} | Net: ${r.net_pay}`);
        });

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkManuals();
