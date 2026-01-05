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
const express_1 = require("express");
const inventory_controller_1 = require("./inventory.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const db_1 = __importDefault(require("../../db"));
const router = (0, express_1.Router)();
// Initialize Inventory Tables
const initInventoryTables = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // 1. Inventory Items
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS inventory_items (
                id SERIAL PRIMARY KEY,
                sku VARCHAR(100) UNIQUE NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                current_stock INTEGER DEFAULT 0,
                unit_price NUMERIC(10, 2) DEFAULT 0,
                reorder_level INTEGER DEFAULT 5,
                category VARCHAR(100),
                image_url TEXT,
                deleted_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);
        // 2. Inventory Transactions
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS inventory_transactions (
                id SERIAL PRIMARY KEY,
                item_id INTEGER REFERENCES inventory_items(id),
                transaction_type VARCHAR(20) NOT NULL, -- IN, OUT, ADJUSTMENT
                quantity INTEGER NOT NULL,
                reference_id VARCHAR(100),
                notes TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        console.log('✓ Inventory tables initialized');
    }
    catch (err) {
        console.error('Failed to init inventory tables:', err);
    }
});
initInventoryTables();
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
