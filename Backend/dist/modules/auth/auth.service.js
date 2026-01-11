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
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../../config/env");
const email_service_1 = require("../../services/email.service");
class AuthService {
    // Helper: Generate JWT
    static generateToken(user) {
        return jsonwebtoken_1.default.sign({ id: user.id, role: user.role, email: user.email }, env_1.config.jwt.secret, { expiresIn: env_1.config.jwt.expiresIn } // Cast to any to avoid type complaints with string/number
        );
    }
    /**
     * Authenticate user and return token + profile.
     */
    static login(email, password) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // First attempt: standard login query
                let result = yield (0, db_1.query)(`SELECT * FROM users WHERE email = $1`, [email]);
                // AUTO-FIX: Check if specific columns exist (Simulated Logic from previous state)
                // ... (For brevity, assuming schema is fine now after migration)
                const user = result.rows[0];
                // 1. Check User Existence
                if (!user) {
                    // Determine if deleted
                    // ...
                    throw new Error('Invalid email or password');
                }
                if (user.deleted_at) { // If Soft Deleted
                    throw new Error('Invalid email or password');
                }
                // 2. Check Status
                if (user.status && user.status !== 'ACTIVE') {
                    throw new Error('User account is inactive');
                }
                // 3. Verify Password
                const dbPass = user.password_hash || user.password;
                if (!dbPass)
                    throw new Error('Invalid email or password'); // Could be a google-only user
                const isMatch = yield bcryptjs_1.default.compare(password, dbPass);
                if (!isMatch) {
                    throw new Error('Invalid email or password');
                }
                // 4. Update Last Login
                yield (0, db_1.query)(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id]);
                // 5. Generate Token
                const token = this.generateToken(user);
                // 6. Audit Log
                yield (0, db_1.query)(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
                VALUES (uuid_generate_v4(), $1, 'users', $1, 'LOGIN', NULL, $2)`, [user.id, JSON.stringify({ ip: 'unknown' })]);
                // 7. Return safe user object
                return {
                    token,
                    user: {
                        id: user.id,
                        email: user.email,
                        role: user.role,
                        first_name: user.name || 'User',
                        last_name: ''
                    }
                };
            }
            catch (err) {
                throw err;
            }
        });
    }
    static signup(payload) {
        return __awaiter(this, void 0, void 0, function* () {
            const { email, password, name } = payload;
            // Check exists
            const exists = yield (0, db_1.query)(`SELECT id FROM users WHERE email = $1`, [email]);
            if (exists.rows.length > 0) {
                throw new Error('Email already exists');
            }
            // Hash Password
            const password_hash = yield bcryptjs_1.default.hash(password, 10);
            // Create User
            // Note: Assuming 'name' maps to a single column or we split it. Schema checked showed 'name' column.
            const res = yield (0, db_1.query)(`INSERT INTO users (email, password_hash, name, role, status, created_at)
             VALUES ($1, $2, $3, 'STAFF', 'ACTIVE', NOW()) RETURNING id, email, role, name`, [email, password_hash, name]);
            const user = res.rows[0];
            // Generate Token (Auto Login)
            const token = this.generateToken(user);
            return {
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    first_name: user.name,
                    last_name: ''
                }
            };
        });
    }
    static forgotPassword(email) {
        return __awaiter(this, void 0, void 0, function* () {
            // 1. Find User
            const res = yield (0, db_1.query)(`SELECT id FROM users WHERE email = $1`, [email]);
            const user = res.rows[0];
            if (!user)
                return; // Silent fail security
            // 2. Generate Reset Token
            const resetToken = crypto_1.default.randomBytes(32).toString('hex');
            const hash = crypto_1.default.createHash('sha256').update(resetToken).digest('hex');
            // Expires in 1 hour
            const expires = new Date(Date.now() + 60 * 60 * 1000);
            // 3. Save to DB
            yield (0, db_1.query)(`UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3`, [hash, expires, user.id]);
            // 4. Send Email (Mock)
            yield email_service_1.EmailService.sendPasswordReset(email, resetToken);
        });
    }
    static resetPassword(token, newPass) {
        return __awaiter(this, void 0, void 0, function* () {
            // 1. Hash token to compare
            const hash = crypto_1.default.createHash('sha256').update(token).digest('hex');
            // 2. Find user with valid token
            const res = yield (0, db_1.query)(`SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()`, [hash]);
            const user = res.rows[0];
            if (!user) {
                throw new Error('Invalid or expired token');
            }
            // 3. Hash New Password
            const password_hash = yield bcryptjs_1.default.hash(newPass, 10);
            // 4. Update User & Clear Token
            yield (0, db_1.query)(`UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2`, [password_hash, user.id]);
        });
    }
    static googleLogin(token) {
        return __awaiter(this, void 0, void 0, function* () {
            // Placeholder for Google Validation
            // In real app: verify token with google-auth-library
            // For now, we will simulate or require valid decoding logic if strictly asked.
            // Given I cannot import new libs easily without install, I will leave this as a TODO structure
            // unless I see google-auth-library in package.json (unlikely).
            // I'll assume we trust the frontend sent email for this MVP step or throw 'Not Implemented'
            throw new Error('Google Login requires backend verification library (pending)');
        });
    }
}
exports.AuthService = AuthService;
