"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const router = (0, express_1.Router)();
router.get('/dashboard', (req, res) => {
    res.json({
        revenue: 12500,
        employees: 24,
        inventory_value: 45200,
        pending_tasks: 3
    });
});
exports.default = router;
