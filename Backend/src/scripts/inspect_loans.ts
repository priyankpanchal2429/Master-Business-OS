
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { Loan } from '../models/Loan';
import Employee from '../models/Employee';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const inspectLoans = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
                // console.log cleared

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

                // console.log cleared

        for (const emp of employees) {
            const loans = await Loan.find({ employeeId: emp._id });
                        // console.log cleared`);
                        // console.log cleared
                        // console.log cleared
            loans.forEach(l => {
                                // console.log cleared
            });
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
};

inspectLoans();
