"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const employee_controller_1 = require("./employee.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// Apply Auth to all
router.use(auth_middleware_1.protect);
// Routes
router.post('/', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), employee_controller_1.createEmployee);
router.get('/', employee_controller_1.getEmployees); // Controller handles filtering
router.get('/:id', employee_controller_1.getEmployeeById);
router.put('/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), employee_controller_1.updateEmployee);
router.delete('/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), employee_controller_1.deleteEmployee);
exports.default = router;
