"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const employee_controller_1 = require("./employee.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const loan_controller_1 = require("../loans/loan.controller");
const router = (0, express_1.Router)();
// Apply Auth to all
router.use(auth_middleware_1.protect);
// --- LOAN DISBURSEMENT SYSTEM ---
router.post('/:employeeId/loans', loan_controller_1.LoanController.addLoan);
router.get('/:employeeId/loans', loan_controller_1.LoanController.getLoans);
router.put('/:employeeId/loans/:loanId', loan_controller_1.LoanController.updateLoan);
router.delete('/:employeeId/loans/:loanId', loan_controller_1.LoanController.deleteLoan);
router.get('/:employeeId/loans/ledger', loan_controller_1.LoanController.getLedger);
router.put('/:employeeId/loans/ledger/:id', loan_controller_1.LoanController.updateDeduction);
// Routes
router.post('/', employee_controller_1.createEmployee);
router.get('/', employee_controller_1.getEmployees); // Controller handles filtering
router.get('/:id/avatar', employee_controller_1.getEmployeeAvatar); // Lazy Avatar Load
router.get('/:id', employee_controller_1.getEmployeeById);
router.put('/:id', employee_controller_1.updateEmployee);
router.delete('/:id', employee_controller_1.deleteEmployee);
exports.default = router;
