"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.EmployeeService = void 0;
const db_1 = __importStar(require("../../db"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
class EmployeeService {
    /**
     * Create User + Employee Transactionally
     * Logs to audit_logs
     */
    static createEmployee(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Create User
                const salt = yield bcryptjs_1.default.genSalt(10);
                const hash = yield bcryptjs_1.default.hash(data.password, salt);
                const userRes = yield client.query(`INSERT INTO users (email, password_hash, role, status)
         VALUES ($1, $2, $3, 'ACTIVE')
         RETURNING id`, [data.email, hash, data.role]);
                const userId = userRes.rows[0].id;
                // 2. Create Employee
                const empRes = yield client.query(`INSERT INTO employees (user_id, first_name, last_name, job_title, department, base_salary)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`, [userId, data.first_name, data.last_name, data.job_title, data.department, data.base_salary]);
                const employee = empRes.rows[0];
                // 3. Audit Log
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'CREATE', $3)`, [actorId, employee.id, JSON.stringify(data)]);
                yield client.query('COMMIT');
                return employee;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Get All Employees (Paginated ideally, but simple list for now)
     */
    static getAllEmployees() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const result = yield (0, db_1.query)(`SELECT e.*, u.email, u.role, u.status 
           FROM employees e
           JOIN users u ON e.user_id = u.id
           WHERE e.deleted_at IS NULL AND u.deleted_at IS NULL`);
                return result.rows;
            }
            catch (err) {
                // Auto-migration for missing deleted_at
                if (err.message.includes('column e.deleted_at does not exist') || err.message.includes('column "deleted_at" does not exist')) {
                    yield (0, db_1.query)(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
                    yield (0, db_1.query)(`ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`);
                    // Retry
                    const result = yield (0, db_1.query)(`SELECT e.*, u.email, u.role, u.status 
                    FROM employees e
                    JOIN users u ON e.user_id = u.id`);
                    return result.rows;
                }
                throw err;
            }
        });
    }
    /**
     * Get Single Employee by ID
     */
    static getEmployeeById(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const result = yield (0, db_1.query)(`SELECT e.*, u.email, u.role, u.status 
       FROM employees e
       JOIN users u ON e.user_id = u.id
       WHERE e.id = $1 AND e.deleted_at IS NULL`, [id]);
            return result.rows[0];
        });
    }
    /**
     * Update Employee
     * Logs to audit_logs
     */
    static updateEmployee(actorId, id, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Get Old Values
                const oldRes = yield client.query(`SELECT * FROM employees WHERE id = $1`, [id]);
                if (oldRes.rowCount === 0)
                    throw new Error('Employee not found');
                const oldData = oldRes.rows[0];
                // 2. Update
                const fields = [];
                const values = [];
                let idx = 1;
                if (data.first_name) {
                    fields.push(`first_name = $${idx++}`);
                    values.push(data.first_name);
                }
                if (data.last_name) {
                    fields.push(`last_name = $${idx++}`);
                    values.push(data.last_name);
                }
                if (data.job_title) {
                    fields.push(`job_title = $${idx++}`);
                    values.push(data.job_title);
                }
                if (data.department) {
                    fields.push(`department = $${idx++}`);
                    values.push(data.department);
                }
                if (data.base_salary !== undefined) {
                    fields.push(`base_salary = $${idx++}`);
                    values.push(data.base_salary);
                }
                values.push(id); // ID is last param
                const result = yield client.query(`UPDATE employees SET ${fields.join(', ')}, updated_at = NOW() 
         WHERE id = $${idx} RETURNING *`, values);
                const newData = result.rows[0];
                // 3. Audit Log
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'UPDATE', $3, $4)`, [actorId, id, JSON.stringify(oldData), JSON.stringify(newData)]);
                yield client.query('COMMIT');
                return newData;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Soft Delete Employee
     * Logs to audit_logs
     */
    static deleteEmployee(actorId, id) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Mark Employee Deleted
                const res = yield client.query(`UPDATE employees SET deleted_at = NOW() WHERE id = $1 RETURNING user_id`, [id]);
                if (res.rowCount === 0)
                    throw new Error('Employee not found');
                const userId = res.rows[0].user_id;
                // 2. Mark User Deleted (Cascade Soft Delete)
                yield client.query(`UPDATE users SET deleted_at = NOW(), status = 'INACTIVE' WHERE id = $1`, [userId]);
                // 3. Audit Log
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'employees', $2, 'SOFT_DELETE')`, [actorId, id]);
                yield client.query('COMMIT');
                return true;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
}
exports.EmployeeService = EmployeeService;
