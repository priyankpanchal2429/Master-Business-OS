
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollRecord } from '../models/Payroll';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function inspectRecord() {
    try {
        await mongoose.connect(MONGODB_URI);

        const empId = '696f43131215c76e5d038a59';
        const periodId = '696d68b8fb4b8f78bb3dac6e';

        const record = await PayrollRecord.findOne({
            employee_id: empId,
            payroll_period_id: periodId
        });

        if (!record) {
            console.log('Record not found');
            return;
        }

        console.log('--- Record Details ---');
        console.log(`Net Pay: ${record.net_pay}`);
        console.log(`Gross Pay (Calc): ${record.net_pay} (Assuming 0 ded/add)`);
        console.log(`Total Additions: ${record.total_additions}`);
        console.log(`Total Deductions: ${record.total_deductions}`);
        console.log(`Loan EMI: ${record.loan_emi_amount}`);
        console.log(`Base Salary: ${record.base_salary}`);
        console.log(`Adjusted Base: ${record.adjusted_base_salary}`);

        console.log('\n--- Timesheet ---');
        if (record.timesheet) {
            record.timesheet.forEach((d: any) => {
                if (d.startTime && d.endTime) {
                    console.log(`Date: ${d.date}, Hours: ${d.normalHours}, OT: ${d.otHours}`);
                }
            });
        }

        await mongoose.disconnect();
    } catch (error) {
        console.error(error);
        await mongoose.disconnect();
    }
}

inspectRecord();
