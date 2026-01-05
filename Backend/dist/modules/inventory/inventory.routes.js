"use strict";
<<<<<<< Updated upstream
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
const db_1 = __importDefault(require("../../db"));
const router = (0, express_1.Router)();
// Initialize inventory table if it doesn't exist
const initTable = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.default.query(`
            CREATE TABLE IF NOT EXISTS inventory (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                stock INTEGER DEFAULT 0,
                value NUMERIC(10, 2) DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);
        // Phase 1: Schema Extension (Safe Migration)
        const alterQueries = [
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS category VARCHAR(100)`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS in_use BOOLEAN DEFAULT false`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(50)`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS vendor_name VARCHAR(150)`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS description TEXT`,
            `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS image_url TEXT`
        ];
        for (const query of alterQueries) {
            yield db_1.default.query(query);
        }
        console.log('Inventory table schema verified/updated.');
    }
    catch (err) {
        console.error('Failed to initialize inventory table:', err);
    }
});
// Initialize table on module load
initTable();
// GET all inventory items
router.get('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.default.query('SELECT * FROM inventory ORDER BY id');
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching inventory:', error);
        res.status(500).json({ error: 'Failed to fetch inventory', details: error.message });
    }
}));
// POST create new inventory item
router.post('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, stock, value, category, in_use, hsn_code, vendor_name, description, image_url } = req.body;
        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }
        const result = yield db_1.default.query(`INSERT INTO inventory 
            (name, stock, value, category, in_use, hsn_code, vendor_name, description, image_url) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
            RETURNING *`, [
            name,
            stock || 0,
            value || 0,
            category || null,
            in_use || false,
            hsn_code || null,
            vendor_name || null,
            description || null,
            image_url || null
        ]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error adding inventory item:', error);
        res.status(500).json({ error: 'Failed to add item', details: error.message });
    }
}));
// PUT update inventory item
router.put('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { name, category, in_use, hsn_code, vendor_name, description, image_url } = req.body;
        const result = yield db_1.default.query(`UPDATE inventory SET 
                name = COALESCE($1, name),
                category = COALESCE($2, category),
                in_use = COALESCE($3, in_use),
                hsn_code = COALESCE($4, hsn_code),
                vendor_name = COALESCE($5, vendor_name),
                description = COALESCE($6, description),
                image_url = COALESCE($7, image_url),
                updated_at = NOW()
            WHERE id = $8 RETURNING *`, [name, category, in_use, hsn_code, vendor_name, description, image_url, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error updating inventory item:', error);
        res.status(500).json({ error: 'Failed to update item', details: error.message });
    }
}));
// POST adjust stock
router.post('/adjust', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id, quantity } = req.body;
        if (!id || quantity === undefined) {
            return res.status(400).json({ error: 'id and quantity are required' });
        }
        const result = yield db_1.default.query('UPDATE inventory SET stock = stock + $1, updated_at = NOW() WHERE id = $2 RETURNING *', [quantity, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        res.json({ success: true, item: result.rows[0] });
    }
    catch (error) {
        console.error('Error adjusting stock:', error);
        res.status(500).json({ error: 'Failed to adjust stock', details: error.message });
    }
}));
// DELETE inventory item
router.delete('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const result = yield db_1.default.query('DELETE FROM inventory WHERE id = $1 RETURNING *', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        res.json({ success: true, deleted: result.rows[0] });
    }
    catch (error) {
        console.error('Error deleting inventory item:', error);
        res.status(500).json({ error: 'Failed to delete item', details: error.message });
    }
}));
=======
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
>>>>>>> Stashed changes
exports.default = router;
