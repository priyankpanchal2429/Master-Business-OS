"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// PublicRoutes
router.post('/login', auth_controller_1.login);
router.post('/signup', auth_controller_1.signup);
router.post('/refresh', auth_controller_1.refresh);
router.post('/forgot-password', auth_controller_1.forgotPassword);
router.post('/reset-password', auth_controller_1.resetPassword);
router.post('/google', auth_controller_1.googleLogin);
// Protected
router.post('/logout', auth_middleware_1.protect, auth_controller_1.logout);
router.get('/me', auth_middleware_1.protect, auth_controller_1.getMe);
// Admin Test
router.get('/admin-only', auth_middleware_1.protect, (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), (req, res) => {
    res.json({ message: 'Welcome Admin' });
});
exports.default = router;
