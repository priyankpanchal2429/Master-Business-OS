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
exports.googleLogin = exports.resetPassword = exports.forgotPassword = exports.getMe = exports.logout = exports.refresh = exports.signup = exports.login = void 0;
const auth_service_1 = require("./auth.service");
const login = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        const data = yield auth_service_1.AuthService.login(email, password);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        if (error.message === 'Invalid email or password' || error.message === 'User account is inactive') {
            res.status(401).json({ success: false, error: error.message });
        }
        else {
            next(error);
        }
    }
});
exports.login = login;
const signup = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield auth_service_1.AuthService.signup(req.body);
        res.status(201).json({ success: true, data });
    }
    catch (error) {
        if (error.message === 'Email already exists') {
            res.status(409).json({ success: false, error: error.message });
        }
        else {
            next(error);
        }
    }
});
exports.signup = signup;
const refresh = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ success: false, error: 'Refresh Token required' });
        }
        const data = yield auth_service_1.AuthService.refreshToken(refreshToken);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        if (error.message === 'Invalid refresh token') {
            return res.status(401).json({ success: false, error: 'Invalid or expired session' });
        }
        next(error);
    }
});
exports.refresh = refresh;
const logout = (req, res) => {
    res.status(200).json({ success: true, message: 'Logged out' });
};
exports.logout = logout;
const getMe = (req, res) => {
    res.status(200).json({ success: true, user: req.user });
};
exports.getMe = getMe;
const forgotPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email } = req.body;
        yield auth_service_1.AuthService.forgotPassword(email);
        res.status(200).json({ success: true, message: 'If user exists, a reset link has been sent.' });
    }
    catch (error) {
        next(error);
    }
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, newPassword } = req.body;
        yield auth_service_1.AuthService.resetPassword(token, newPassword);
        res.status(200).json({ success: true, message: 'Password reset successful' });
    }
    catch (error) {
        if (error.message === 'Invalid or expired token') {
            res.status(400).json({ success: false, error: error.message });
        }
        else {
            next(error);
        }
    }
});
exports.resetPassword = resetPassword;
const googleLogin = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token } = req.body; // Identity Token from Frontend
        const data = yield auth_service_1.AuthService.googleLogin(token);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
});
exports.googleLogin = googleLogin;
