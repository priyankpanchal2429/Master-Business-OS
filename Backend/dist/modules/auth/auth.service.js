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
exports.AuthService = void 0;
const db_1 = require("../../db");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../../config/env");
class AuthService {
    /**
     * Authenticate user and return token + profile.
     * STRICT: Logs to audit_logs.
     */
    static login(email, password) {
        return __awaiter(this, void 0, void 0, function* () {
            const result = yield (0, db_1.query)(`SELECT * FROM users WHERE email = $1 AND deleted_at IS NULL`, [email]);
            const user = result.rows[0];
            // 1. Check User Existence
            if (!user) {
                throw new Error('Invalid email or password');
            }
            // 2. Check Status
            if (user.status !== 'ACTIVE') {
                throw new Error('User account is inactive');
            }
            // 3. Verify Password
            const isMatch = yield bcryptjs_1.default.compare(password, user.password_hash);
            if (!isMatch) {
                throw new Error('Invalid email or password');
            }
            // 4. Update Last Login (Async, don't block)
            (0, db_1.query)(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id]);
            // 5. Generate Token
            const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role, email: user.email }, env_1.config.jwt.secret, { expiresIn: env_1.config.jwt.expiresIn } // Cast to any to avoid TS overload issue with string | number
            );
            // 6. Audit Log (STRICT Requirement)
            yield (0, db_1.query)(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
       VALUES (uuid_generate_v4(), $1, 'users', $1, 'LOGIN', NULL, $2)`, [user.id, JSON.stringify({ ip: 'unknown' })] // TODO: Capture IP from controller
            );
            // 7. Return safe user object
            return {
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    first_name: 'User', // Placeholder until joined with Employees
                    last_name: ''
                }
            };
        });
    }
}
exports.AuthService = AuthService;
