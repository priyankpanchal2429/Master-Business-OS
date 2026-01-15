import mongoose from 'mongoose';
import { config } from '../config/env';
import Employee from '../models/Employee';

const checkEmployees = async () => {
    try {
        console.log('Checking database state...');
        console.log(`Connecting to: ${config.db.url.replace(/:.*@/, ':****@')}`); // Hide credentials

        await mongoose.connect(config.db.url);
        console.log('Connected to MongoDB.');

        // 1. Count Total Documents
        const totalCount = await Employee.countDocuments({});
        console.log(`\nTotal Documents in 'employees' collection: ${totalCount}`);

        // 2. Count Active Documents
        const activeCount = await Employee.countDocuments({ deleted_at: null });
        console.log(`Active Employees (deleted_at: null): ${activeCount}`);

        // 3. Count Soft Deleted Documents
        const deletedCount = await Employee.countDocuments({ deleted_at: { $ne: null } });
        console.log(`Soft Deleted Employees: ${deletedCount}`);

        // 4. List All with Status
        const allEmployees = await Employee.find({});
        console.log('\n--- Employee Details ---');
        allEmployees.forEach(emp => {
            const status = emp.deleted_at ? `[DELETED at ${emp.deleted_at.toISOString()}]` : '[ACTIVE]';
            console.log(`${status} ID: ${emp._id} | Name: ${emp.first_name} ${emp.last_name}`);
        });
        console.log('------------------------\n');

        process.exit(0);
    } catch (error) {
        console.error('Error running script:', error);
        process.exit(1);
    }
};

checkEmployees();
