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
exports.getAuditLogs = exports.getDashboardStats = exports.getInventoryReport = exports.getEmployeePayrollHistory = exports.getPayrollSummary = exports.getEmployeeReport = void 0;
const reports_service_1 = require("./reports.service");
const getEmployeeReport = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { page, limit, department, status } = req.query;
        const result = yield reports_service_1.ReportService.getEmployees({
            page: Number(page),
            limit: Number(limit),
            department: department,
            status: status
        });
        res.status(200).json(Object.assign({ success: true }, result));
    }
    catch (error) {
        next(error);
    }
});
exports.getEmployeeReport = getEmployeeReport;
const getPayrollSummary = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { startDate, endDate } = req.query;
        const data = yield reports_service_1.ReportService.getPayrollSummary({
            startDate: startDate,
            endDate: endDate
        });
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
});
exports.getPayrollSummary = getPayrollSummary;
const getEmployeePayrollHistory = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { employeeId } = req.params;
        const data = yield reports_service_1.ReportService.getEmployeePayrollHistory(employeeId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
});
exports.getEmployeePayrollHistory = getEmployeePayrollHistory;
const getInventoryReport = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield reports_service_1.ReportService.getInventoryStatus();
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
});
exports.getInventoryReport = getInventoryReport;
// ... (existing exports)
const getDashboardStats = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        // Parallel Fetch with Fault Tolerance
        const results = yield Promise.allSettled([
            reports_service_1.ReportService.getInventoryStatus(),
            reports_service_1.ReportService.getEmployees({ limit: 1 })
        ]);
        const inventory = results[0].status === 'fulfilled' ? results[0].value : { summary: { totalValue: 0 } };
        const employees = results[1].status === 'fulfilled' ? results[1].value : { total: 0 };
        if (results[0].status === 'rejected')
            console.error('Dashboard: Inventory fetch failed', results[0].reason);
        if (results[1].status === 'rejected')
            console.error('Dashboard: Employee fetch failed', results[1].reason);
        res.status(200).json({
            success: true,
            data: {
                revenue: 0, // Mocked until Sales Module
                employees: employees.total || 0,
                inventory_value: ((_a = inventory.summary) === null || _a === void 0 ? void 0 : _a.totalValue) || 0,
                inventory_count: ((_b = inventory.summary) === null || _b === void 0 ? void 0 : _b.totalItems) || 0,
                low_stock_count: ((_c = inventory.details) === null || _c === void 0 ? void 0 : _c.filter((i) => i.stock_status === 'LOW_STOCK').length) || 0,
                active_vendors: 0, // Mocked
                pending_tasks: 0 // Mocked
            }
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getDashboardStats = getDashboardStats;
const getAuditLogs = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield reports_service_1.ReportService.getAuditLogs({
            page: Number(req.query.page),
            limit: Number(req.query.limit),
            target_table: req.query.target_table,
            action_type: req.query.action_type,
            startDate: req.query.startDate,
            endDate: req.query.endDate
        });
        res.status(200).json(Object.assign({ success: true }, result));
    }
    catch (error) {
        next(error);
    }
});
exports.getAuditLogs = getAuditLogs;
