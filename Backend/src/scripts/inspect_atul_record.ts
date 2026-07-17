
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
                        // console.log cleared
            return;
        }

                // console.log cleared
                // console.log cleared
                // console.log cleared: ${record.net_pay} (Assuming 0 ded/add)`);
                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared

                // console.log cleared
        if (record.timesheet) {
            record.timesheet.forEach((d: any) => {
                if (d.startTime && d.endTime) {
                                        // console.log cleared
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
