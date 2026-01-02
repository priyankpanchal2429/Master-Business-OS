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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = __importDefault(require("../../db"));
const router = (0, express_1.Router)();
// Initialize Employees Table
const initEmployees = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS employees (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                role VARCHAR(100),
                department VARCHAR(100),
                status VARCHAR(50) DEFAULT 'Active',
                email VARCHAR(255),
                phone VARCHAR(50),
                salary NUMERIC(10, 2),
                joining_date DATE DEFAULT CURRENT_DATE,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
    }
    catch (err) {
        console.error('Failed to initialize Employees table:', err);
    }
});
initEmployees();
// GET all employees
router.get('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.default.query('SELECT * FROM employees ORDER BY id');
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ message: 'Error fetching employees' });
    }
}));
// GET single employee
router.get('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.default.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
        if (result.rowCount === 0)
            return res.status(404).json({ message: 'Employee not found' });
        res.json(result.rows[0]);
    }
    catch (error) {
        res.status(500).json({ message: 'Error fetching employee' });
    }
}));
// POST create employee
router.post('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, role, department, status, email, phone, salary } = req.body;
        const result = yield db_1.default.query(`INSERT INTO employees (name, role, department, status, email, phone, salary) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`, [name, role, department, status || 'Active', email, phone, salary]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error creating employee:', error);
        res.status(500).json({ message: 'Error creating employee' });
    }
}));
// PUT update employee
router.put('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, role, department, status, email, phone, salary } = req.body;
        const result = yield db_1.default.query(`UPDATE employees 
             SET name = COALESCE($1, name), 
                 role = COALESCE($2, role), 
                 department = COALESCE($3, department), 
                 status = COALESCE($4, status),
                 email = COALESCE($5, email),
                 phone = COALESCE($6, phone),
                 salary = COALESCE($7, salary)
             WHERE id = $8 RETURNING *`, [name, role, department, status, email, phone, salary, req.params.id]);
        if (result.rowCount === 0)
            return res.status(404).json({ message: 'Employee not found' });
        res.json(result.rows[0]);
    }
    catch (error) {
        res.status(500).json({ message: 'Error updating employee' });
    }
}));
exports.default = router;
