"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const Employee_1 = __importDefault(require("../../models/Employee"));
const User_1 = __importDefault(require("../../models/User"));
const AuditLog_1 = __importDefault(require("../../models/AuditLog"));
class EmployeeService {
    /**
     * Create User + Employee Transactionally
     * Logs to audit_logs
     */
    static createEmployee(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Check for User (Active or Deleted)
                // Auto-generate email if not provided (using mobile number)
                const email = data.email || `${data.mobile_number}@staff.local`;
                // Find user including soft-deleted ones
                const existingUser = yield User_1.default.findOne({ email });
                let userId;
                if (existingUser) {
                    if (existingUser.deleted_at) {
                        // REACTIVATE USER
                        const salt = yield bcryptjs_1.default.genSalt(10);
                        const hash = yield bcryptjs_1.default.hash(data.password, salt);
                        existingUser.deleted_at = null;
                        existingUser.status = 'ACTIVE';
                        existingUser.password_hash = hash;
                        existingUser.name = `${data.first_name} ${data.last_name}`;
                        yield existingUser.save();
                        userId = existingUser._id;
                    }
                    else {
                        // ACTIVE USER CONFLICT
                        throw new Error('User with this mobile/email already exists');
                    }
                }
                else {
                    // CREATE NEW USER
                    const salt = yield bcryptjs_1.default.genSalt(10);
                    const hash = yield bcryptjs_1.default.hash(data.password, salt);
                    const user = yield User_1.default.create({
                        email: email,
                        password_hash: hash,
                        name: `${data.first_name} ${data.last_name}`,
                        status: 'ACTIVE'
                    });
                    userId = user._id;
                }
                // 2. Check for Employee (Active or Deleted)
                const existingEmployee = yield Employee_1.default.findOne({ user_id: userId });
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
                    existingEmployee.mobile_number = data.mobile_number;
                    existingEmployee.address = data.address;
                    existingEmployee.emergency_contact = data.emergency_contact;
                    existingEmployee.shift_start_time = data.shift_start_time;
                    existingEmployee.shift_end_time = data.shift_end_time;
                    existingEmployee.per_day_salary = data.per_day_salary;
                    existingEmployee.date_of_birth = data.date_of_birth ? new Date(data.date_of_birth) : undefined;
                    existingEmployee.break_time = data.break_time;
                    yield existingEmployee.save();
                    employee = existingEmployee;
                    // Log Reactivation
                    const { profile_picture } = data, auditData = __rest(data, ["profile_picture"]);
                    yield AuditLog_1.default.create({
                        actor_user_id: actorId,
                        target_collection: 'employees',
                        target_record_id: employee._id.toString(),
                        action_type: 'REACTIVATE',
                        new_values: auditData
                    });
                }
                else {
                    // CREATE NEW EMPLOYEE
                    employee = yield Employee_1.default.create({
                        user_id: userId,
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
                    // Audit Log
                    const { profile_picture } = data, auditData = __rest(data, ["profile_picture"]);
                    yield AuditLog_1.default.create({
                        actor_user_id: actorId,
                        target_collection: 'employees',
                        target_record_id: employee._id.toString(),
                        action_type: 'CREATE',
                        new_values: auditData
                    });
                }
                return employee;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Get All Employees
     */
    static getAllEmployees() {
        return __awaiter(this, void 0, void 0, function* () {
            // Populate user details to flatten structure slightly if needed or just return nested
            const employees = yield Employee_1.default.find({ deleted_at: null })
                .populate('user_id', 'email status')
                .sort({ createdAt: -1 });
            // Transform to match previous structure key expectations if frontend relies on flat object
            return employees.map((emp) => {
                var _a, _b;
                return (Object.assign(Object.assign({}, emp.toObject()), { email: (_a = emp.user_id) === null || _a === void 0 ? void 0 : _a.email, status: (_b = emp.user_id) === null || _b === void 0 ? void 0 : _b.status }));
            });
        });
    }
    /**
     * Get Single Employee by ID
     */
    static getEmployeeById(id) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            const emp = yield Employee_1.default.findOne({ _id: id, deleted_at: null })
                .populate('user_id', 'email status');
            if (!emp)
                return null;
            return Object.assign(Object.assign({}, emp.toObject()), { email: (_a = emp.user_id) === null || _a === void 0 ? void 0 : _a.email, status: (_b = emp.user_id) === null || _b === void 0 ? void 0 : _b.status });
        });
    }
    /**
     * Update Employee
     * Logs to audit_logs
     */
    static updateEmployee(actorId, id, data) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            try {
                // 1. Get Old Values
                const oldEmployee = yield Employee_1.default.findById(id);
                if (!oldEmployee)
                    throw new Error('Employee not found');
                // 2. Handle Status Update on User
                if (data.status) {
                    yield User_1.default.findByIdAndUpdate(oldEmployee.user_id, { status: data.status });
                }
                // 3. Handle Salary History Logic
                const updates = Object.assign({}, data);
                // Check if salary is changing
                const isBaseChanged = data.base_salary !== undefined && data.base_salary !== oldEmployee.base_salary;
                const isPerDayChanged = data.per_day_salary !== undefined && data.per_day_salary !== oldEmployee.per_day_salary;
                if (isBaseChanged || isPerDayChanged) {
                    const newAmount = data.per_day_salary || data.base_salary || 0;
                    // Default effective date to NOW if not provided.
                    // Note: Frontend should ideally provide `effective_date` in DTO, but we fallback.
                    const effectiveDate = data.effective_date ? new Date(data.effective_date) : new Date();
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
                    const newAmount = ((_a = data.per_day_salary) !== null && _a !== void 0 ? _a : oldEmployee.per_day_salary) || ((_b = data.base_salary) !== null && _b !== void 0 ? _b : oldEmployee.base_salary) || 0;
                    const effectiveDate = data.effective_date ? new Date(data.effective_date) : new Date();
                    if (!oldEmployee.salary_history)
                        oldEmployee.salary_history = [];
                    oldEmployee.salary_history.push({
                        amount: newAmount,
                        currency: oldEmployee.currency || 'INR',
                        effective_date: effectiveDate,
                        created_at: new Date()
                    });
                }
                const employee = yield oldEmployee.save();
                // 3. Audit Log
                // (Re-fetching old audit values might be tricky since we mutated oldEmployee in memory)
                // But for MVP audit we can just log the 'data' as change.
                // Or better: we already have old snapshot? No, 'oldEmployee' is mutated.
                // We should have cloned it if we wanted strict old/new.
                // Refetching is safest but expensive. 
                // Let's just log 'data' as new values.
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: id,
                    action_type: 'UPDATE',
                    new_values: data // Log what was sent
                });
                return employee;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Soft Delete Employee
     * Logs to audit_logs
     */
    static deleteEmployee(actorId, id) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Mark Employee Deleted
                const employee = yield Employee_1.default.findByIdAndUpdate(id, { deleted_at: new Date() }, { new: true });
                if (!employee)
                    throw new Error('Employee not found');
                // 2. Mark User Deleted (Cascade Soft Delete)
                yield User_1.default.findByIdAndUpdate(employee.user_id, {
                    deleted_at: new Date(),
                    status: 'INACTIVE'
                });
                // 3. Audit Log
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: id,
                    action_type: 'SOFT_DELETE'
                });
                return true;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Get Employee Avatar (Lazy Load)
     */
    static getEmployeeAvatar(id) {
        return __awaiter(this, void 0, void 0, function* () {
            // Select only profile_picture
            const emp = yield Employee_1.default.findById(id).select('profile_picture first_name last_name');
            if (!emp)
                return null;
            return {
                id: emp._id,
                profile_picture: emp.profile_picture,
                initials: `${emp.first_name.charAt(0)}${emp.last_name.charAt(0)}`
            };
        });
    }
}
exports.EmployeeService = EmployeeService;
