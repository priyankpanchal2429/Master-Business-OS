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
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteEmployee = exports.updateEmployee = exports.getEmployeeById = exports.getEmployees = exports.createEmployee = void 0;
const employee_service_1 = require("./employee.service");
const createEmployee = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = req.body;
        // Basic validation
        if (!data.email || !data.password || !data.first_name || !data.last_name || !data.role) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        const employee = yield employee_service_1.EmployeeService.createEmployee(req.user.id, data);
        res.status(201).json({ success: true, data: employee });
    }
    catch (error) {
        if (error.constraint === 'users_email_key') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        next(error);
    }
});
exports.createEmployee = createEmployee;
const getEmployees = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // RBAC: STAFF can only see themselves (or nothing? Prompt says "STAFF: read self only").
        // If STAFF calls list, we might return only their record or 403.
        // Standard pattern: Admin lists all, Staff lists self (array of 1).
        if (req.user.role === 'STAFF') {
            const all = yield employee_service_1.EmployeeService.getAllEmployees(); // Inefficent but keeping service simple
            // Filter in memory for now OR strictly implement getMyEmployee
            // Better:
            const myEmp = all.filter(e => e.user_id === req.user.id);
            return res.status(200).json({ success: true, data: myEmp });
        }
        const employees = yield employee_service_1.EmployeeService.getAllEmployees();
        res.status(200).json({ success: true, data: employees });
    }
    catch (error) {
        next(error);
    }
});
exports.getEmployees = getEmployees;
const getEmployeeById = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const employee = yield employee_service_1.EmployeeService.getEmployeeById(id);
        if (!employee) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        // RBAC: STAFF can only read OWN record
        if (req.user.role === 'STAFF') {
            if (employee.user_id !== req.user.id) {
                return res.status(403).json({ error: 'Access denied' });
            }
        }
        res.status(200).json({ success: true, data: employee });
    }
    catch (error) {
        next(error);
    }
});
exports.getEmployeeById = getEmployeeById;
const updateEmployee = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const data = req.body;
        // RBAC: Only ADMIN/OWNER can update? Or Staff can update self? 
        // Usually HR updates profile. Let's assume ADMIN/OWNER only for now as per "STAFF: read self only".
        // Prompt says: "STAFF: read self only". Meaning NO WRITE.
        const updated = yield employee_service_1.EmployeeService.updateEmployee(req.user.id, id, data);
        res.status(200).json({ success: true, data: updated });
    }
    catch (error) {
        next(error);
    }
});
exports.updateEmployee = updateEmployee;
const deleteEmployee = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        yield employee_service_1.EmployeeService.deleteEmployee(req.user.id, id);
        res.status(200).json({ success: true, message: 'Employee deleted' });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteEmployee = deleteEmployee;
