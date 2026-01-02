"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const router = (0, express_1.Router)();
const inventory = [
    { id: 101, name: 'Laptop', stock: 15, value: 15000 },
    { id: 102, name: 'Mouse', stock: 50, value: 500 }
];
router.get('/', (req, res) => {
    res.json(inventory);
});
router.post('/adjust', (req, res) => {
    // Logic: Adjust stock
    const { id, quantity } = req.body;
    res.json({ success: true, newStock: 20 });
});
router.post('/', (req, res) => {
    const newItem = {
        id: inventory.length + 101, // Simple ID generation
        name: req.body.name || 'New Item',
        stock: req.body.stock || 0,
        value: req.body.value || 0
    };
    inventory.push(newItem);
    res.json(newItem);
});
exports.default = router;
