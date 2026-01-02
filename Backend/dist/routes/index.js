"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_routes_1 = __importDefault(require("../modules/auth/auth.routes"));
const employees_routes_1 = __importDefault(require("../modules/employees/employees.routes"));
const payroll_routes_1 = __importDefault(require("../modules/payroll/payroll.routes"));
const inventory_routes_1 = __importDefault(require("../modules/inventory/inventory.routes"));
const reports_routes_1 = __importDefault(require("../modules/reports/reports.routes"));
const router = (0, express_1.Router)();
router.use('/auth', auth_routes_1.default);
router.use('/employees', employees_routes_1.default);
router.use('/payroll', payroll_routes_1.default);
router.use('/inventory', inventory_routes_1.default);
router.use('/reports', reports_routes_1.default);
exports.default = router;
