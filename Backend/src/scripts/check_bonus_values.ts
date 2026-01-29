/**
 * Check bonus values in the database
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Import models
import '../models/Payroll';
import '../models/Employee';

const PayrollRecord = mongoose.model('PayrollRecord');
const PayrollPeriod = mongoose.model('PayrollPeriod');

async function main() {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/business-os');
    console.log('Connected to MongoDB');

    // Get the latest period
    const latestPeriod = await PayrollPeriod.findOne().sort({ end_date: -1 });
    if (!latestPeriod) {
        console.log('No periods found');
        process.exit(0);
    }

    console.log(`\nLatest Period: ${latestPeriod.start_date} to ${latestPeriod.end_date}`);
    console.log(`Period ID: ${latestPeriod._id}`);
    console.log(`Period Status: ${latestPeriod.status}\n`);

    // Get records for this period
    const records = await PayrollRecord.find({ payroll_period_id: latestPeriod._id })
        .populate('employee_id', 'first_name last_name')
        .select('employee_id total_present_days_till_date bonus_amount_till_date timesheet');

    console.log('Records for this period:');
    console.log('='.repeat(80));

    for (const rec of records as any[]) {
        const empName = rec.employee_id ? `${rec.employee_id.first_name} ${rec.employee_id.last_name}` : 'Unknown';
        const presentDaysInTimesheet = (rec.timesheet || []).filter((d: any) => d.startTime && d.startTime.trim() !== '').length;

        console.log(`Employee: ${empName.padEnd(20)} | Timesheet Days: ${presentDaysInTimesheet} | Till Date: ${rec.total_present_days_till_date || 0} days | Bonus: ₹${rec.bonus_amount_till_date || 0}`);
    }

    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
