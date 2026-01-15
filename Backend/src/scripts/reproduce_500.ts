import mongoose from 'mongoose';
import { config } from '../config/env';
import User from '../models/User';
import { EmployeeService } from '../modules/employees/employee.service';

const reproduceIssue = async () => {
    try {
        await mongoose.connect(config.db.url);
        console.log('Connected to MongoDB');

        // 1. Pick a soft-deleted user/employee (we know they exist from previous step)
        const deletedUser = await User.findOne({ deleted_at: { $ne: null } });
        if (!deletedUser) {
            console.log('No soft-deleted user found to test conflict.');
            process.exit(0);
        }

        console.log(`Found soft-deleted user: ${deletedUser.email}`);

        // 2. Try to create a new employee with the SAME email (or implies same mobile if logic generates it)
        // EmployeeService.createEmployee expects CreateEmployeeDTO
        const fakeData = {
            first_name: 'Test',
            last_name: 'Conflict',
            role: 'STAFF',
            mobile_number: '9999999999', // Random, but we care about email conflict
            email: deletedUser.email, // FORCE CONFLICT
            password: 'password123',
            base_salary: 10000
        };

        console.log('Attempting to create employee with conflicting email...');
        const fakeActorId = new mongoose.Types.ObjectId().toString();
        await EmployeeService.createEmployee(fakeActorId, fakeData as any);
        console.log('Success! Employee reactivated/created.');

    } catch (error: any) {
        console.log('\n--- CAUGHT ERROR ---');
        console.log('Error Name:', error.name);
        console.log('Error Message:', error.message);
        if (error.code === 11000) {
            console.log('Confirms Duplicate Key Error (MongoDB code 11000)');
        }
    } finally {
        process.exit(0);
    }
};

reproduceIssue();
