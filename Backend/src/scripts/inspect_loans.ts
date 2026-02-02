
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { Loan } from '../models/Loan';
import Employee from '../models/Employee';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const inspectLoans = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        const namesToCheck = [
            'Atul', 'Kiran', 'Nilay', 'Piyush', 'Rakesh', 'Shiva' // Partial matches
        ];

        const employees = await Employee.find({
            $or: namesToCheck.map(name => ({
                $or: [
                    { first_name: { $regex: name, $options: 'i' } },
                    { last_name: { $regex: name, $options: 'i' } }
                ]
            }))
        });

        console.log(`Found ${employees.length} matching employees.`);

        for (const emp of employees) {
            const loans = await Loan.find({ employeeId: emp._id });
            console.log(`\nEmployee: ${emp.first_name} ${emp.last_name} (${emp._id})`);
            console.log(`  - Employee Model Data: Active=${emp.loan_active}, Balance=${emp.loan_balance_amount}`);
            console.log(`  - Actual Loan Records Found: ${loans.length}`);
            loans.forEach(l => {
                console.log(`    > Amount: ${l.amount}, Date: ${l.date}, Status: ${l.status}`);
            });
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
};

inspectLoans();
