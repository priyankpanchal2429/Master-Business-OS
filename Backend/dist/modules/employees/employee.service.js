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
                // 1. Create User
                const existingUser = yield User_1.default.findOne({ email: data.email });
                if (existingUser) {
                    throw new Error('Email already exists');
                }
                const salt = yield bcryptjs_1.default.genSalt(10);
                const hash = yield bcryptjs_1.default.hash(data.password, salt);
                const user = yield User_1.default.create({
                    email: data.email,
                    password_hash: hash,
                    role: data.role,
                    name: `${data.first_name} ${data.last_name}`,
                    status: 'ACTIVE'
                });
                // 2. Create Employee
                // 2. Create Employee
                const employee = yield Employee_1.default.create({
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
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: employee._id.toString(),
                    action_type: 'CREATE',
                    new_values: data
                });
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
                .populate('user_id', 'email role status')
                .sort({ createdAt: -1 });
            // Transform to match previous structure key expectations if frontend relies on flat object
            // Previous SQL: SELECT e.*, u.email, u.role, u.status 
            return employees.map((emp) => {
                var _a, _b, _c;
                return (Object.assign(Object.assign({}, emp.toObject()), { email: (_a = emp.user_id) === null || _a === void 0 ? void 0 : _a.email, role: (_b = emp.user_id) === null || _b === void 0 ? void 0 : _b.role, status: (_c = emp.user_id) === null || _c === void 0 ? void 0 : _c.status }));
            });
        });
    }
    /**
     * Get Single Employee by ID
     */
    static getEmployeeById(id) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            const emp = yield Employee_1.default.findOne({ _id: id, deleted_at: null })
                .populate('user_id', 'email role status');
            if (!emp)
                return null;
            return Object.assign(Object.assign({}, emp.toObject()), { email: (_a = emp.user_id) === null || _a === void 0 ? void 0 : _a.email, role: (_b = emp.user_id) === null || _b === void 0 ? void 0 : _b.role, status: (_c = emp.user_id) === null || _c === void 0 ? void 0 : _c.status });
        });
    }
    /**
     * Update Employee
     * Logs to audit_logs
     */
    static updateEmployee(actorId, id, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Get Old Values
                const oldEmployee = yield Employee_1.default.findById(id);
                if (!oldEmployee)
                    throw new Error('Employee not found');
                // 2. Handle Status Update on User
                if (data.status) {
                    yield User_1.default.findByIdAndUpdate(oldEmployee.user_id, { status: data.status });
                }
                // 3. Update Employee
                const employee = yield Employee_1.default.findByIdAndUpdate(id, data, { new: true });
                if (!employee)
                    throw new Error('Employee not found'); // Should not happen
                // 3. Audit Log
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'employees',
                    target_record_id: id,
                    action_type: 'UPDATE',
                    old_values: oldEmployee,
                    new_values: employee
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
}
exports.EmployeeService = EmployeeService;
