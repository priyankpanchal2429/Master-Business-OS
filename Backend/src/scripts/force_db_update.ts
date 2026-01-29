
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { PayrollRecord } from '../models/Payroll';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;

async function forceUpdate() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');

        const recordId = '696f43131215c76e5d038a59'; // Atul's Record

        console.log(`Forcing update for record: ${recordId}`);

        // Direct MongoDB Update (Bypassing Mongoose Hooks/Service Logic)
        const result = await PayrollRecord.collection.updateOne(
            { _id: new mongoose.Types.ObjectId(recordId) },
            {
                $set: {
                    net_pay: 3150,
                    base_salary: 3150,
                    total_additions: 0,
                    total_deductions: 0,
                    accumulated_bonus: 2030 // Keep the tracker, but don't pay it
                }
            }
        );

        console.log('Update Result:', result);
        console.log('Done.');

        await mongoose.disconnect();
    } catch (error) {
        console.error(error);
        await mongoose.disconnect();
    }
}

forceUpdate();
