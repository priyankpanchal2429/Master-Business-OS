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
exports.getMe = exports.logout = exports.login = void 0;
const auth_service_1 = require("./auth.service");
const login = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        // Call Service
        const data = yield auth_service_1.AuthService.login(email, password);
        res.status(200).json({
            success: true,
            data
        });
    }
    catch (error) {
        // 401 for bad credentials, 500 for system
        if (error.message === 'Invalid email or password' || error.message === 'User account is inactive') {
            res.status(401).json({ success: false, error: error.message });
        }
        else {
            next(error);
        }
    }
});
exports.login = login;
const logout = (req, res) => {
    // Stateless JWT: Client discards token.
    res.status(200).json({ success: true, message: 'Logged out' });
};
exports.logout = logout;
const getMe = (req, res) => {
    // Test protected route
    res.status(200).json({ success: true, user: req.user });
};
exports.getMe = getMe;
