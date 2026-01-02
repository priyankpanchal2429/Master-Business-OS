"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const router = (0, express_1.Router)();
// Auth Routes (Mocked for MVP)
router.post('/login', (req, res) => {
    const { email, password } = req.body;
    if (email === 'admin@master.com' && password === 'password') {
        res.json({
            token: 'mock-jwt-token-production-ready',
            user: { id: 1, role: 'OWNER', name: 'Admin User' }
        });
    }
    else {
        res.status(401).json({ message: 'Invalid credentials' });
    }
});
router.post('/logout', (req, res) => {
    res.json({ message: 'Logged out successfully' });
});
exports.default = router;
