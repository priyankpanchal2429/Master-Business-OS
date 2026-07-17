import mongoose from 'mongoose';
import { config } from '../config/env';
import User from '../models/User';
import { EmployeeService } from '../modules/employees/employee.service';

const reproduceIssue = async () => {
    try {
        await mongoose.connect(config.db.url);
                // console.log cleared

        // 1. Pick a soft-deleted user/employee (we know they exist from previous step)
        const deletedUser = await User.findOne({ deleted_at: { $ne: null } });
        if (!deletedUser) {
                        // console.log cleared
            process.exit(0);
        }

                // console.log cleared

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

                // console.log cleared
        const fakeActorId = new mongoose.Types.ObjectId().toString();
        await EmployeeService.createEmployee(fakeActorId, fakeData as any);
                // console.log cleared

    } catch (error: any) {
                // console.log cleared
                // console.log cleared
                // console.log cleared
        if (error.code === 11000) {
                        // console.log cleared');
        }
    } finally {
        process.exit(0);
    }
};

reproduceIssue();
