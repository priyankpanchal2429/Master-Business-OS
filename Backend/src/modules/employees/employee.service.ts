import bcrypt from 'bcryptjs';
import Employee from '../../models/Employee';
import User from '../../models/User';
import AuditLog from '../../models/AuditLog';
import { CreateEmployeeDTO, UpdateEmployeeDTO } from './employee.types';

export class EmployeeService {
    /**
     * Create User + Employee Transactionally
     * Logs to audit_logs
     */
    static async createEmployee(actorId: string, data: CreateEmployeeDTO) {
        try {
            // 1. Create User
            // Auto-generate email if not provided (using mobile number)
            const email = (data as any).email || `${data.mobile_number}@staff.local`;

            const existingUser = await User.findOne({ email });
            if (existingUser) {
                // If user exists, we might return existing? Or throw.
                // For now, throw specific error or link.
                throw new Error('User with this mobile/email already exists');
            }

            const salt = await bcrypt.genSalt(10);
            const hash = await bcrypt.hash(data.password, salt);

            const user = await User.create({
                email: email,
                password_hash: hash,
                role: data.role,
                name: `${data.first_name} ${data.last_name}`,
                status: 'ACTIVE'
            });

            // 2. Create Employee
            // 2. Create Employee
            const employee = await Employee.create({
                user_id: user._id,
                first_name: data.first_name,
                last_name: data.last_name,
                job_title: data.job_title,
                department: data.department,
                base_salary: data.base_salary,
                // Extended Fields
                profile_picture: data.profile_picture,
                mobile_number: data.mobile_number,
                address: data.address,
                emergency_contact: data.emergency_contact,
                shift_start_time: data.shift_start_time,
                shift_end_time: data.shift_end_time,
                per_day_salary: data.per_day_salary,
                date_of_birth: data.date_of_birth,
                break_time: data.break_time
            });

            // 3. Audit Log
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'employees',
                target_record_id: employee._id.toString(),
                action_type: 'CREATE',
                new_values: data
            });

            return employee;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Get All Employees
     */
    static async getAllEmployees() {
        // Populate user details to flatten structure slightly if needed or just return nested
        const employees = await Employee.find({ deleted_at: null })
            .populate('user_id', 'email role status')
            .sort({ createdAt: -1 });

        // Transform to match previous structure key expectations if frontend relies on flat object
        // Previous SQL: SELECT e.*, u.email, u.role, u.status 
        return employees.map((emp: any) => ({
            ...emp.toObject(),
            email: emp.user_id?.email,
            role: emp.user_id?.role,
            status: emp.user_id?.status
        }));
    }

    /**
     * Get Single Employee by ID
     */
    static async getEmployeeById(id: string) {
        const emp: any = await Employee.findOne({ _id: id, deleted_at: null })
            .populate('user_id', 'email role status');

        if (!emp) return null;

        return {
            ...emp.toObject(),
            email: emp.user_id?.email,
            role: emp.user_id?.role,
            status: emp.user_id?.status
        };
    }

    /**
     * Update Employee
     * Logs to audit_logs
     */
    static async updateEmployee(actorId: string, id: string, data: UpdateEmployeeDTO) {
        try {
            // 1. Get Old Values
            const oldEmployee = await Employee.findById(id);
            if (!oldEmployee) throw new Error('Employee not found');

            // 2. Handle Status Update on User
            if (data.status) {
                await User.findByIdAndUpdate(oldEmployee.user_id, { status: data.status });
            }

            // 3. Update Employee
            const employee = await Employee.findByIdAndUpdate(id, data, { new: true });
            if (!employee) throw new Error('Employee not found'); // Should not happen

            // 3. Audit Log
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'employees',
                target_record_id: id,
                action_type: 'UPDATE',
                old_values: oldEmployee,
                new_values: employee
            });

            return employee;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Soft Delete Employee
     * Logs to audit_logs
     */
    static async deleteEmployee(actorId: string, id: string) {
        try {
            // 1. Mark Employee Deleted
            const employee = await Employee.findByIdAndUpdate(id, { deleted_at: new Date() }, { new: true });
            if (!employee) throw new Error('Employee not found');

            // 2. Mark User Deleted (Cascade Soft Delete)
            await User.findByIdAndUpdate(employee.user_id, {
                deleted_at: new Date(),
                status: 'INACTIVE'
            });

            // 3. Audit Log
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'employees',
                target_record_id: id,
                action_type: 'SOFT_DELETE'
            });

            return true;
        } catch (error) {
            throw error;
        }
    }
}
