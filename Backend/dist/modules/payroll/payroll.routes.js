"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const payroll_controller_1 = require("./payroll.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Admin / Owner Only Routes
router.post('/periods', payroll_controller_1.createPeriod);
router.get('/periods', payroll_controller_1.getPeriods);
router.get('/draft', payroll_controller_1.getDraft);
router.get('/dashboard-stats', payroll_controller_1.getDashboardStats);
// Optimized Data Fetching
router.get('/employees', payroll_controller_1.getPayrollEmployees);
router.get('/attendance', payroll_controller_1.getAttendanceLogs);
router.post('/runs/calculate', payroll_controller_1.calculateRun);
router.post('/runs/:id/finalize', payroll_controller_1.finalizeRun);
router.get('/runs/:periodId', payroll_controller_1.getPayslips);
router.post('/record/ensure', payroll_controller_1.ensureRecord);
router.put('/payslip/:id', payroll_controller_1.updatePayslip);
router.post('/payslip/:id/timesheet', payroll_controller_1.saveTimesheet);
exports.default = router;
