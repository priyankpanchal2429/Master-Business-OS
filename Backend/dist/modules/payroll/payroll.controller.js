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
exports.getAttendanceLogs = exports.getPayrollEmployees = exports.getDashboardStats = exports.getDraft = exports.getPayslips = exports.getPeriods = exports.finalizeRun = exports.saveTimesheet = exports.ensureRecord = exports.updatePayslip = exports.calculateRun = exports.createPeriod = void 0;
const payroll_service_1 = require("./payroll.service");
const createPeriod = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const period = yield payroll_service_1.PayrollService.createPeriod(req.user.id, req.body);
        res.status(201).json({ success: true, data: period });
    }
    catch (error) {
        next(error);
    }
});
exports.createPeriod = createPeriod;
const calculateRun = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { periodId } = req.body;
        if (!periodId)
            return res.status(400).json({ error: 'periodId required' });
        const result = yield payroll_service_1.PayrollService.calculatePayrollRun(req.user.id, periodId);
        res.status(200).json(result);
    }
    catch (error) {
        next(error);
    }
});
exports.calculateRun = calculateRun;
const updatePayslip = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const updated = yield payroll_service_1.PayrollService.updatePayslip(req.user.id, id, req.body);
        res.status(200).json({ success: true, data: updated });
    }
    catch (error) {
        next(error);
    }
});
exports.updatePayslip = updatePayslip;
const ensureRecord = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { periodId, employeeId } = req.body;
        const record = yield payroll_service_1.PayrollService.ensureRecord(req.user.id, periodId, employeeId);
        res.status(200).json({ success: true, data: record });
    }
    catch (error) {
        next(error);
    }
});
exports.ensureRecord = ensureRecord;
const saveTimesheet = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { timesheet, advance_entries, stats } = req.body;
        const updated = yield payroll_service_1.PayrollService.saveTimesheet(req.user.id, id, { timesheet, advance_entries, stats });
        res.status(200).json({ success: true, data: updated });
    }
    catch (error) {
        next(error);
    }
});
exports.saveTimesheet = saveTimesheet;
const finalizeRun = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params; // Period ID
        const result = yield payroll_service_1.PayrollService.finalizeRun(req.user.id, id);
        res.status(200).json(result);
    }
    catch (error) {
        next(error);
    }
});
exports.finalizeRun = finalizeRun;
const getPeriods = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const periods = yield payroll_service_1.PayrollService.getPeriods();
        res.status(200).json({ success: true, data: periods });
    }
    catch (error) {
        next(error);
    }
});
exports.getPeriods = getPeriods;
const getPayslips = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { periodId } = req.params;
        const slips = yield payroll_service_1.PayrollService.getPayslips(periodId);
        res.status(200).json({ success: true, data: slips });
    }
    catch (error) {
        next(error);
    }
});
exports.getPayslips = getPayslips;
const getDraft = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const draft = yield payroll_service_1.PayrollService.getPayrollDraft();
        res.status(200).json(draft);
    }
    catch (error) {
        next(error);
    }
});
exports.getDraft = getDraft;
const getDashboardStats = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const stats = yield payroll_service_1.PayrollService.getDashboardStats();
        res.status(200).json({ success: true, data: stats });
    }
    catch (error) {
        next(error);
    }
});
exports.getDashboardStats = getDashboardStats;
const getPayrollEmployees = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const employees = yield payroll_service_1.PayrollService.getPayrollEmployees();
        res.status(200).json({ success: true, data: employees });
    }
    catch (error) {
        next(error);
    }
});
exports.getPayrollEmployees = getPayrollEmployees;
const getAttendanceLogs = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { periodId } = req.query;
        if (!periodId)
            return res.status(400).json({ error: 'periodId query param required' });
        const logs = yield payroll_service_1.PayrollService.getAttendanceLogs(String(periodId));
        res.status(200).json({ success: true, data: logs });
    }
    catch (error) {
        next(error);
    }
});
exports.getAttendanceLogs = getAttendanceLogs;
// getUnpaidObligations removed as per cleanup task
