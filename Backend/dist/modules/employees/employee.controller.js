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
exports.getEmployeeAvatar = exports.deleteEmployee = exports.updateEmployee = exports.getEmployeeById = exports.getEmployees = exports.createEmployee = void 0;
const employee_service_1 = require("./employee.service");
const createEmployee = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = req.body;
        // Basic validation
        if (!data.first_name || !data.last_name) {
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
const getEmployeeAvatar = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const data = yield employee_service_1.EmployeeService.getEmployeeAvatar(id);
        if (!data) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        // Cache Control for Images (1 day)
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
});
exports.getEmployeeAvatar = getEmployeeAvatar;
