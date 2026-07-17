import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function checkRakeshTimesheet() {
    try {
        await mongoose.connect(process.env.MONGODB_URI!);
                // console.log cleared

        const PayrollPeriod = mongoose.connection.collection('payrollperiods');
        const PayrollRecord = mongoose.connection.collection('payrollrecords');
        const Employee = mongoose.connection.collection('employees');

        // Find Week 50-51 (Dec 8 - Dec 21, 2025)
        const period = await PayrollPeriod.findOne({
            start_date: { $gte: new Date('2025-12-01'), $lte: new Date('2025-12-10') }
        });

        if (!period) {
                        // console.log cleared
            const periods = await PayrollPeriod.find({}).sort({ start_date: -1 }).limit(5).toArray();
            periods.forEach(p => {
                                // console.log cleared.toLocaleDateString()} - ${new Date(p.end_date).toLocaleDateString()}`);
            });
            process.exit(1);
        }

                // console.log cleared.toLocaleDateString(), '-', new Date(period.end_date).toLocaleDateString());
                // console.log cleared

        // Find Rakesh Halpati
        const rakesh = await Employee.findOne({ first_name: 'Rakesh', last_name: 'Halpati' });
        if (!rakesh) {
                        // console.log cleared
            process.exit(1);
        }

                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared

        // Get timesheet
        const record = await PayrollRecord.findOne({
            payroll_period_id: period._id,
            employee_id: rakesh._id
        });

        if (!record) {
                        // console.log cleared
            process.exit(1);
        }

        if (!record.timesheet || record.timesheet.length === 0) {
                        // console.log cleared
            process.exit(1);
        }

                // console.log cleared
        record.timesheet.forEach((day: any) => {
            if (day.startTime && day.endTime) {
                const marker = day.isTravel ? ' 🚗 TRAVEL' : '';
                                // console.log cleared
            }
        });

                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkRakeshTimesheet();
