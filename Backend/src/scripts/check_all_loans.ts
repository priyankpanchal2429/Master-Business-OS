
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Employee from '../models/Employee';

import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const checkLoans = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        const employees = await Employee.find({
            $or: [
                { loan_active: true },
                { loan_balance_amount: { $gt: 0 } }
            ]
        }).select('first_name last_name loan_active loan_total_amount loan_balance_amount');

        console.log('\n--- Employees with Loans ---');
        if (employees.length === 0) {
            console.log('No employees found with active loans.');
        } else {
            employees.forEach(emp => {
                console.log(`- ${emp.first_name} ${emp.last_name} | Active: ${emp.loan_active} | Balance: ${emp.loan_balance_amount} | Total: ${emp.loan_total_amount}`);
            });
        }
        console.log('----------------------------\n');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
};

checkLoans();
