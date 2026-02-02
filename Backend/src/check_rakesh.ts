import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function checkRakeshTimesheet() {
    try {
        await mongoose.connect(process.env.MONGODB_URI!);
        console.log('Connected to MongoDB\n');

        const PayrollPeriod = mongoose.connection.collection('payrollperiods');
        const PayrollRecord = mongoose.connection.collection('payrollrecords');
        const Employee = mongoose.connection.collection('employees');

        // Find Week 50-51 (Dec 8 - Dec 21, 2025)
        const period = await PayrollPeriod.findOne({
            start_date: { $gte: new Date('2025-12-01'), $lte: new Date('2025-12-10') }
        });

        if (!period) {
            console.log('Period not found. Listing recent periods:');
            const periods = await PayrollPeriod.find({}).sort({ start_date: -1 }).limit(5).toArray();
            periods.forEach(p => {
                console.log(`  ${new Date(p.start_date).toLocaleDateString()} - ${new Date(p.end_date).toLocaleDateString()}`);
            });
            process.exit(1);
        }

        console.log('Period:', new Date(period.start_date).toLocaleDateString(), '-', new Date(period.end_date).toLocaleDateString());
        console.log('Period ID:', period._id);

        // Find Rakesh Halpati
        const rakesh = await Employee.findOne({ first_name: 'Rakesh', last_name: 'Halpati' });
        if (!rakesh) {
            console.log('Rakesh Halpati not found');
            process.exit(1);
        }

        console.log('\nEmployee: Rakesh Halpati');
        console.log('Shift:', rakesh.shift_start_time, '-', rakesh.shift_end_time);
        console.log('Per Day Salary:', rakesh.per_day_salary);
        console.log('Break Time:', rakesh.break_time, 'min');

        // Get timesheet
        const record = await PayrollRecord.findOne({
            payroll_period_id: period._id,
            employee_id: rakesh._id
        });

        if (!record) {
            console.log('\nNo payroll record found for this period');
            process.exit(1);
        }

        if (!record.timesheet || record.timesheet.length === 0) {
            console.log('\nNo timesheet entries found');
            process.exit(1);
        }

        console.log('\n=== TIMESHEET ===');
        record.timesheet.forEach((day: any) => {
            if (day.startTime && day.endTime) {
                const marker = day.isTravel ? ' 🚗 TRAVEL' : '';
                console.log(`${day.date} | ${day.startTime} - ${day.endTime} | Normal: ${day.normalHours}h, OT: ${day.otHours}h${marker}`);
            }
        });

        console.log('\n=== STORED TOTALS ===');
        console.log('Net Pay:', record.net_pay);
        console.log('Total Additions:', record.total_additions);
        console.log('Total Deductions:', record.total_deductions);

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkRakeshTimesheet();
