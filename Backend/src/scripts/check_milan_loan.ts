
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Employee from '../models/Employee';

import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const checkMilanStatus = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        const milan = await Employee.findOne({
            first_name: { $regex: /milan/i },
            last_name: { $regex: /patel/i }
        });

        if (!milan) {
            console.log('Milan Patel not found');
            return;
        }

        console.log('--- Milan Patel Loan Status ---');
        console.log(`ID: ${milan._id}`);
        console.log(`Loan Active Flag: ${milan.loan_active}`);
        console.log(`Loan Total Amount: ${milan.loan_total_amount}`);
        console.log(`Loan Balance Amount: ${milan.loan_balance_amount}`);
        console.log(`Loan Weekly Deduction: ${milan.loan_weekly_deduction}`);

        const calculatedActive = (milan.loan_balance_amount || 0) > 0;
        console.log(`Calculated "Has Active Loan": ${calculatedActive}`);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected');
    }
};

checkMilanStatus();
