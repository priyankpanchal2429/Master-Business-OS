import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function checkAtulNetPay() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');

        const db = mongoose.connection.db;

        // Find Atul Gamit in employees
        const employees = db!.collection('employees');
        const atul = await employees.findOne({
            $or: [
                { first_name: { $regex: /atul/i } },
                { last_name: { $regex: /gamit/i } }
            ]
        });

        if (!atul) {
            console.log('Atul Gamit not found in employees');
            await mongoose.disconnect();
            return;
        }

        console.log('\n=== EMPLOYEE FOUND ===');
        console.log(`Name: ${atul.first_name} ${atul.last_name}`);
        console.log(`ID: ${atul._id}`);

        // Find current period (starting 2026-01-19)
        const periods = db!.collection('payrollperiods');
        const currentPeriod = await periods.findOne({
            start_date: { $gte: new Date('2026-01-19'), $lt: new Date('2026-01-20') }
        });

        if (!currentPeriod) {
            console.log('\nCurrent period (2026-01-19) not found');
            await mongoose.disconnect();
            return;
        }

        console.log('\n=== CURRENT PERIOD ===');
        console.log(`Period ID: ${currentPeriod._id}`);
        console.log(`Start: ${currentPeriod.start_date}`);
        console.log(`End: ${currentPeriod.end_date}`);
        console.log(`Status: ${currentPeriod.status}`);

        // Find Atul's payroll record for this period
        const payrollRecords = db!.collection('payrollrecords');
        const atulRecord = await payrollRecords.findOne({
            payroll_period_id: currentPeriod._id,
            employee_id: atul._id
        });

        if (!atulRecord) {
            console.log('\nNo payroll record found for Atul in current period');
            await mongoose.disconnect();
            return;
        }

        console.log('\n=== ATUL\'S PAYROLL RECORD ===');
        console.log(`Record ID: ${atulRecord._id}`);
        console.log(`Status: ${atulRecord.status}`);
        console.log(`Base Salary: ₹${atulRecord.base_salary}`);
        console.log(`Adjusted Base: ₹${atulRecord.adjusted_base_salary || 0}`);
        console.log(`Total Additions: ₹${atulRecord.total_additions}`);
        console.log(`Total Deductions: ₹${atulRecord.total_deductions}`);
        console.log(`Loan EMI: ₹${atulRecord.loan_emi_amount || 0}`);
        console.log(`\n>>> NET PAY: ₹${atulRecord.net_pay} <<<`);

        // Also show all unpaid records total for verification
        const unpaidRecords = await payrollRecords.find({
            payroll_period_id: currentPeriod._id,
            status: { $ne: 'PAID' }
        }).toArray();

        console.log('\n=== ALL UNPAID RECORDS ===');
        let total = 0;
        for (const rec of unpaidRecords) {
            const emp = await employees.findOne({ _id: rec.employee_id });
            const name = emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown';
            console.log(`${name}: ₹${rec.net_pay} (${rec.status})`);
            total += rec.net_pay || 0;
        }
        console.log(`\n>>> TOTAL UNPAID NET PAY: ₹${Math.round(total)} <<<`);

        await mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
        await mongoose.disconnect();
    }
}

checkAtulNetPay();
