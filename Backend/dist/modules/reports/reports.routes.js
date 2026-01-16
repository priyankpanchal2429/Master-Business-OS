"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const reports_controller_1 = require("./reports.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Admin / Owner Reports
router.get('/dashboard', reports_controller_1.getDashboardStats);
router.get('/employees', reports_controller_1.getEmployeeReport);
router.get('/payroll', reports_controller_1.getPayrollSummary);
router.get('/payroll/:employeeId', reports_controller_1.getEmployeePayrollHistory);
router.get('/inventory', reports_controller_1.getInventoryReport);
router.get('/audit', reports_controller_1.getAuditLogs);
exports.default = router;
