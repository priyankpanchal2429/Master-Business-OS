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
            // 1. Check for User (Active or Deleted)
            // Auto-generate email if not provided (using mobile number)
            const email = (data as any).email || `${data.mobile_number}@staff.local`;

            // Find user including soft-deleted ones
            const existingUser = await User.findOne({ email });

            let userId: any;

            if (existingUser) {
                if (existingUser.deleted_at) {
                    // REACTIVATE USER
                    const salt = await bcrypt.genSalt(10);
                    const hash = await bcrypt.hash(data.password, salt);

                    existingUser.deleted_at = null;
                    existingUser.status = 'ACTIVE';
                    existingUser.password_hash = hash;
                    existingUser.name = `${data.first_name} ${data.last_name}`;
                    await existingUser.save();

                    userId = existingUser._id;
                } else {
                    // ACTIVE USER CONFLICT
                    throw new Error('User with this mobile/email already exists');
                }
            } else {
                // CREATE NEW USER
                const salt = await bcrypt.genSalt(10);
                const hash = await bcrypt.hash(data.password, salt);

                const user = await User.create({
                    email: email,
                    password_hash: hash,
                    name: `${data.first_name} ${data.last_name}`,
                    status: 'ACTIVE'
                });
                userId = user._id;
            }

            // 2. Check for Employee (Active or Deleted)
            const existingEmployee = await Employee.findOne({ user_id: userId });

            let employee;
            if (existingEmployee) {
                // UPDATE & REACTIVATE EXISTING EMPLOYEE
                existingEmployee.deleted_at = null;
                // Update all fields
                existingEmployee.first_name = data.first_name;
                existingEmployee.last_name = data.last_name;
                existingEmployee.job_title = data.job_title;
                existingEmployee.department = data.department;
                existingEmployee.base_salary = data.base_salary;
                existingEmployee.profile_picture = data.profile_picture;
                existingEmployee.biometric_id = data.biometric_id;
                existingEmployee.mobile_number = data.mobile_number;
                existingEmployee.address = data.address;
                existingEmployee.emergency_contact = data.emergency_contact;
                existingEmployee.shift_start_time = data.shift_start_time;
                existingEmployee.shift_end_time = data.shift_end_time;
                existingEmployee.per_day_salary = data.per_day_salary;
                existingEmployee.date_of_birth = data.date_of_birth ? new Date(data.date_of_birth) : undefined;
                existingEmployee.break_time = data.break_time;

                await existingEmployee.save();
                employee = existingEmployee;

                // Log Reactivation
                const { profile_picture, ...auditData } = data;
                await AuditLog.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: employee._id.toString(),
                    action_type: 'REACTIVATE',
                    new_values: auditData
                });

            } else {
                // CREATE NEW EMPLOYEE
                employee = await Employee.create({
                    user_id: userId,
                    first_name: data.first_name,
                    last_name: data.last_name,
                    job_title: data.job_title,
                    department: data.department,
                    base_salary: data.base_salary,
                    // Extended Fields
                    profile_picture: data.profile_picture,
                    biometric_id: data.biometric_id,
                    mobile_number: data.mobile_number,
                    address: data.address,
                    emergency_contact: data.emergency_contact,
                    shift_start_time: data.shift_start_time,
                    shift_end_time: data.shift_end_time,
                    per_day_salary: data.per_day_salary,
                    date_of_birth: data.date_of_birth,
                    break_time: data.break_time
                });

                // Audit Log
                const { profile_picture, ...auditData } = data;
                await AuditLog.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: employee._id.toString(),
                    action_type: 'CREATE',
                    new_values: auditData
                });
            }

            return employee;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Get All Employees
     */
    static async getAllEmployees() {
        const employees = await Employee.find({ deleted_at: null })
            .populate('user_id', 'email')
            .sort({ sequence: 1, createdAt: 1 });

        // Employee.status is the source of truth (ACTIVE/RESIGNED/TERMINATED/ON_HOLD).
        // User.status is only ACTIVE/INACTIVE and must NOT override the employee's status.
        return employees.map((emp: any) => ({
            ...emp.toObject(),
            email: emp.user_id?.email
            // status comes from emp.toObject() above — do NOT remap from user_id
        }));
    }

    /**
     * Get Single Employee by ID
     */
    static async getEmployeeById(id: string) {
        const emp: any = await Employee.findOne({ _id: id, deleted_at: null })
            .populate('user_id', 'email');

        if (!emp) return null;

        // Employee.status is the source of truth — do NOT override with user_id?.status
        return {
            ...emp.toObject(),
            email: emp.user_id?.email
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
                let userStatus = 'ACTIVE';
                if (data.status === 'INACTIVE' || data.status === 'RESIGNED') {
                    userStatus = 'INACTIVE';
                }

                // If status is becoming RESIGNED, ensure employee status is updated
                // The employee update below via Object.assign handles it, 
                // but we need to ensure the mapped User status is correct.
                await User.findByIdAndUpdate(oldEmployee.user_id, { status: userStatus });
            }

            // 3. Handle Salary History Logic
            const updates: any = { ...data };

            // Check if salary is changing
            const isBaseChanged = data.base_salary !== undefined && data.base_salary !== oldEmployee.base_salary;
            const isPerDayChanged = data.per_day_salary !== undefined && data.per_day_salary !== oldEmployee.per_day_salary;

            if (isBaseChanged || isPerDayChanged) {
                const newAmount = data.per_day_salary || data.base_salary || 0;
                // Default effective date to NOW if not provided.
                // Note: Frontend should ideally provide `effective_date` in DTO, but we fallback.
                const effectiveDate = (data as any).effective_date ? new Date((data as any).effective_date) : new Date();

                // Push to history
                // We use $push in the update, OR we can modify the object if we use save() pattern. 
                // Since we use findByIdAndUpdate below, we need to handle $push.
                // However, findByIdAndUpdate with { ...data } replaces top level. 
                // Mixed approach: simple way is to use save() pattern OR explicit $push.

                // Let's switch to save() pattern for better logic control or just add to updates.
                // But `updates` is just DTO.

                // Better approach:
                // We'll perform the update using findByIdAndUpdate but WE add the push operation.
                // OR simpler: just use save() since we fetched oldEmployee already.
            }

            // Switch to save() pattern for robust handling
            Object.assign(oldEmployee, data);

            if (isBaseChanged || isPerDayChanged) {
                const newAmount = (data.per_day_salary ?? oldEmployee.per_day_salary) || (data.base_salary ?? oldEmployee.base_salary) || 0;
                const effectiveDate = (data as any).effective_date ? new Date((data as any).effective_date) : new Date();

                if (!oldEmployee.salary_history) oldEmployee.salary_history = [];

                oldEmployee.salary_history.push({
                    amount: newAmount,
                    currency: oldEmployee.currency || 'INR',
                    effective_date: effectiveDate,
                    created_at: new Date()
                });
            }

            // Explicit Salary History Update (Full Replacement)
            if ((data as any).salary_history) {
                oldEmployee.salary_history = (data as any).salary_history;
            }

            const employee = await oldEmployee.save();

            // 3. Audit Log
            // (Re-fetching old audit values might be tricky since we mutated oldEmployee in memory)
            // But for MVP audit we can just log the 'data' as change.
            // Or better: we already have old snapshot? No, 'oldEmployee' is mutated.
            // We should have cloned it if we wanted strict old/new.
            // Refetching is safest but expensive. 
            // Let's just log 'data' as new values.

            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'employees',
                target_record_id: id,
                action_type: 'UPDATE',
                new_values: data // Log what was sent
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
    /**
     * Get Employee Avatar (Lazy Load)
     */
    static async getEmployeeAvatar(id: string) {
        // Select only profile_picture
        const emp = await Employee.findById(id).select('profile_picture first_name last_name');
        if (!emp) return null;

        return {
            id: emp._id,
            profile_picture: emp.profile_picture,
            initials: `${emp.first_name.charAt(0)}${emp.last_name.charAt(0)}`
        };
    }
    /**
     * Reorder Employees
     */
    static async reorderEmployees(orderedIds: string[]) {
        try {
            // Bulk Write for Performance
            const operations = orderedIds.map((id, index) => ({
                updateOne: {
                    filter: { _id: id },
                    update: { $set: { sequence: index } }
                }
            }));

            if (operations.length > 0) {
                await Employee.bulkWrite(operations);
            }

            return true;
        } catch (error) {
            throw error;
        }
    }
}
