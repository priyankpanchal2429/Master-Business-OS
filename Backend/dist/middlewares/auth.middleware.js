"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorize = exports.protect = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const protect = (req, res, next) => {
    let token;
    // 1. Extract from Header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }
    if (!token) {
        return res.status(401).json({ error: 'Not authorized, no token' });
    }
    // 2. Verify
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.config.jwt.secret);
        req.user = decoded;
        next();
    }
    catch (error) {
        return res.status(401).json({ error: 'Not authorized, token failed' });
    }
};
exports.protect = protect;
/**
 * RBAC Guard
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'User context missing' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                error: `Forbidden: Role ${req.user.role} is not authorized`
            });
        }
        next();
    };
};
exports.authorize = authorize;
