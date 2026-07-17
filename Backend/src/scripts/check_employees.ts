import mongoose from 'mongoose';
import { config } from '../config/env';
import Employee from '../models/Employee';

const checkEmployees = async () => {
    try {
                // console.log cleared
        console.log(`Connecting to: ${config.db.url.replace(/:.*@/, ':****@')}`); // Hide credentials

        await mongoose.connect(config.db.url);
                // console.log cleared

        // 1. Count Total Documents
        const totalCount = await Employee.countDocuments({});
                // console.log cleared

        // 2. Count Active Documents
        const activeCount = await Employee.countDocuments({ deleted_at: null });
                // console.log cleared: ${activeCount}`);

        // 3. Count Soft Deleted Documents
        const deletedCount = await Employee.countDocuments({ deleted_at: { $ne: null } });
                // console.log cleared

        // 4. List All with Status
        const allEmployees = await Employee.find({});
                // console.log cleared
        allEmployees.forEach(emp => {
            const status = emp.deleted_at ? `[DELETED at ${emp.deleted_at.toISOString()}]` : '[ACTIVE]';
                        // console.log cleared
        });
                // console.log cleared

        process.exit(0);
    } catch (error) {
        console.error('Error running script:', error);
        process.exit(1);
    }
};

checkEmployees();
