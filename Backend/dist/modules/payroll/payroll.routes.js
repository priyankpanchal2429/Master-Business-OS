"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const payroll_controller_1 = require("./payroll.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Admin / Owner Only Routes
router.post('/periods', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.createPeriod);
router.get('/periods', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.getPeriods);
router.get('/draft', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.getDraft);
router.post('/runs/calculate', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.calculateRun);
router.post('/runs/:id/finalize', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.finalizeRun);
router.get('/runs/:periodId', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.getPayslips);
router.put('/payslip/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), payroll_controller_1.updatePayslip);
exports.default = router;
