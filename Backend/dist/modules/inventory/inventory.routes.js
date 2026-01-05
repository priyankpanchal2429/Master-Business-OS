"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inventory_controller_1 = require("./inventory.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.protect);
// Items
router.post('/items', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), inventory_controller_1.createItem);
router.get('/items', inventory_controller_1.getItems); // All read
router.put('/items/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), inventory_controller_1.updateItem);
router.delete('/items/:id', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), inventory_controller_1.deleteItem);
// Stock & Movements
router.post('/movements', (0, auth_middleware_1.authorize)('OWNER', 'ADMIN'), inventory_controller_1.createMovement);
router.get('/movements', inventory_controller_1.getMovements); // All read
router.get('/stock/:id', inventory_controller_1.getItemStock);
exports.default = router;
