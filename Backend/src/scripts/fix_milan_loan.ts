
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Employee from '../models/Employee';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const fixMilanLoan = async () => {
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

        console.log('--- Before Update ---');
        console.log(`Loan Active: ${milan.loan_active}`);
        console.log(`Loan Balance: ${milan.loan_balance_amount}`);

        milan.loan_active = false;
        milan.loan_total_amount = 0;
        milan.loan_balance_amount = 0;
        milan.loan_weekly_deduction = 0;

        await milan.save();

        console.log('--- After Update ---');
        console.log(`Loan Active: ${milan.loan_active}`);
        console.log(`Loan Balance: ${milan.loan_balance_amount}`);
        console.log('Successfully cleared loan data for Milan Patel');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected');
    }
};

fixMilanLoan();
