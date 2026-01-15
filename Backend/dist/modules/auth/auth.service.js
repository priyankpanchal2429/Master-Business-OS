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
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../../config/env");
const email_service_1 = require("../../services/email.service");
const User_1 = __importDefault(require("../../models/User"));
const AuditLog_1 = __importDefault(require("../../models/AuditLog"));
class AuthService {
    // Helper: Generate JWT
    static generateToken(user) {
        return jsonwebtoken_1.default.sign({ id: user._id, role: user.role, email: user.email }, env_1.config.jwt.secret, { expiresIn: env_1.config.jwt.expiresIn });
    }
    // Helper: Generate Refresh Token
    static generateRefreshToken(user) {
        return jsonwebtoken_1.default.sign({ id: user._id }, env_1.config.jwt.secret, { expiresIn: env_1.config.jwt.refreshExpiresIn });
    }
    /**
     * Authenticate user and return token + profile.
     */
    static login(email, password) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // First attempt: standard login query
                const user = yield User_1.default.findOne({ email });
                // 1. Check User Existence
                if (!user) {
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
                const dbPass = user.password_hash;
                if (!dbPass)
                    throw new Error('Invalid email or password');
                const isMatch = yield bcryptjs_1.default.compare(password, dbPass);
                if (!isMatch) {
                    throw new Error('Invalid email or password');
                }
                // 4. Update Last Login
                user.last_login = new Date();
                yield user.save();
                // 5. Generate Tokens
                const token = this.generateToken(user);
                const refreshToken = this.generateRefreshToken(user);
                // 6. Audit Log
                yield AuditLog_1.default.create({
                    actor_user_id: user._id,
                    target_collection: 'users',
                    target_record_id: user._id.toString(),
                    action_type: 'LOGIN',
                    new_values: { ip: 'unknown' }
                });
                // 7. Return safe user object
                return {
                    token,
                    refreshToken,
                    user: {
                        id: user._id,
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
            const exists = yield User_1.default.findOne({ email });
            if (exists) {
                throw new Error('Email already exists');
            }
            // Hash Password
            const password_hash = yield bcryptjs_1.default.hash(password, 10);
            // Check compatibility: First user should be OWNER
            const userCount = yield User_1.default.countDocuments();
            const role = userCount === 0 ? 'OWNER' : 'STAFF';
            // Create User
            const user = yield User_1.default.create({
                email,
                password_hash,
                name,
                role,
                status: 'ACTIVE'
            });
            // Generate Tokens (Auto Login)
            const token = this.generateToken(user);
            const refreshToken = this.generateRefreshToken(user);
            return {
                token,
                refreshToken,
                user: {
                    id: user._id,
                    email: user.email,
                    role: user.role,
                    first_name: user.name,
                    last_name: ''
                }
            };
        });
    }
    /**
     * Refresh Access Token
     */
    static refreshToken(refreshToken) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Verify Token
                const decoded = jsonwebtoken_1.default.verify(refreshToken, env_1.config.jwt.secret);
                // 2. Check User existence and status
                const user = yield User_1.default.findById(decoded.id);
                if (!user || user.deleted_at || (user.status && user.status !== 'ACTIVE')) {
                    throw new Error('Invalid refresh token');
                }
                // 3. Generate New Access Token
                const newToken = this.generateToken(user);
                // 4. Return new token (and optionally rotate refresh token, but simpler for now: keep same)
                return {
                    token: newToken,
                    user: {
                        id: user._id,
                        email: user.email,
                        role: user.role,
                        first_name: user.name || 'User',
                        last_name: ''
                    }
                };
            }
            catch (error) {
                throw new Error('Invalid refresh token');
            }
        });
    }
    static forgotPassword(email) {
        return __awaiter(this, void 0, void 0, function* () {
            // 1. Find User
            const user = yield User_1.default.findOne({ email });
            if (!user)
                return; // Silent fail security
            // 2. Generate Reset Token
            const resetToken = crypto_1.default.randomBytes(32).toString('hex');
            const hash = crypto_1.default.createHash('sha256').update(resetToken).digest('hex');
            // Expires in 1 hour
            const expires = new Date(Date.now() + 60 * 60 * 1000);
            // 3. Save to DB
            user.reset_token = hash;
            user.reset_token_expires = expires;
            yield user.save();
            // 4. Send Email (Mock)
            yield email_service_1.EmailService.sendPasswordReset(email, resetToken);
        });
    }
    static resetPassword(token, newPass) {
        return __awaiter(this, void 0, void 0, function* () {
            // 1. Hash token to compare
            const hash = crypto_1.default.createHash('sha256').update(token).digest('hex');
            // 2. Find user with valid token
            const user = yield User_1.default.findOne({
                reset_token: hash,
                reset_token_expires: { $gt: new Date() }
            });
            if (!user) {
                throw new Error('Invalid or expired token');
            }
            // 3. Hash New Password
            const password_hash = yield bcryptjs_1.default.hash(newPass, 10);
            // 4. Update User & Clear Token
            user.password_hash = password_hash;
            user.reset_token = undefined;
            user.reset_token_expires = undefined;
            yield user.save();
        });
    }
    static googleLogin(token) {
        return __awaiter(this, void 0, void 0, function* () {
            throw new Error('Google Login requires backend verification library (pending)');
        });
    }
}
exports.AuthService = AuthService;
