"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.InventoryService = void 0;
const db_1 = __importStar(require("../../db"));
class InventoryService {
    /**
     * Create Inventory Item
     */
    static createItem(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                let sku = data.sku;
                if (!sku) {
                    sku = yield this.generateSku(client);
                }
                const res = yield client.query(`INSERT INTO inventory_items (sku, name, description, unit_price, reorder_level, image_url, category, vendor_name, hsn_code, in_use, current_stock)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0)
         RETURNING *`, [
                    sku,
                    data.name,
                    data.description,
                    data.unit_price,
                    data.reorder_level || 5,
                    data.image_url,
                    data.category,
                    data.vendor_name,
                    data.hsn_code,
                    data.in_use
                ]);
                const item = res.rows[0];
                // Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'CREATE', $3)`, [actorId, item.id, JSON.stringify(data)]);
                yield client.query('COMMIT');
                return item;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    /**
     * Create Movement (Transactional Stock Update)
     * RULES:
     * - IN: Adds to stock
     * - OUT: Subtracts (Cannot go < 0)
     * - ADJUSTMENT: Can be +/-, strict audit
     */
    static createMovement(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // 1. Lock Item
                const itemRes = yield client.query(`SELECT * FROM inventory_items WHERE id = $1 FOR UPDATE`, [data.item_id]);
                if (itemRes.rowCount === 0)
                    throw new Error('Item not found');
                const item = itemRes.rows[0];
                // 2. Calculate New Stock
                let qtyDelta = 0;
                if (data.transaction_type === 'IN')
                    qtyDelta = data.quantity;
                if (data.transaction_type === 'OUT')
                    qtyDelta = -data.quantity;
                if (data.transaction_type === 'ADJUSTMENT')
                    qtyDelta = data.quantity; // Adjustment can be negative
                const currentStock = parseInt(item.current_stock);
                const newStock = currentStock + qtyDelta;
                if (newStock < 0) {
                    throw new Error(`Insufficient stock. Current: ${currentStock}, Requested: ${Math.abs(qtyDelta)}`);
                }
                // 3. Insert Movement
                const moveRes = yield client.query(`INSERT INTO inventory_transactions (item_id, transaction_type, quantity, reference_id, notes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`, [data.item_id, data.transaction_type, qtyDelta, data.reference_id, data.notes]);
                const movement = moveRes.rows[0];
                // 4. Update Item Cache (Schema Requirement)
                yield client.query(`UPDATE inventory_items SET current_stock = $1, updated_at = NOW() WHERE id = $2`, [newStock, data.item_id]);
                // 5. Audit (Financial Impact)
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_transactions', $2, 'CREATE', $3)`, [actorId, movement.id, JSON.stringify(movement)]);
                yield client.query('COMMIT');
                return movement;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    static getItems() {
        return __awaiter(this, void 0, void 0, function* () {
            return (yield (0, db_1.query)(`SELECT * FROM inventory_items WHERE deleted_at IS NULL ORDER BY name ASC`)).rows;
        });
    }
    static updateItem(actorId, id, data) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                const oldRes = yield client.query(`SELECT * FROM inventory_items WHERE id = $1`, [id]);
                if (oldRes.rowCount === 0)
                    throw new Error('Item not found');
                const oldData = oldRes.rows[0];
                // Build Dynamic Update
                const fields = [];
                const values = [];
                let idx = 1;
                if (data.name) {
                    fields.push(`name = $${idx++}`);
                    values.push(data.name);
                }
                if (data.description) {
                    fields.push(`description = $${idx++}`);
                    values.push(data.description);
                }
                if (data.unit_price) {
                    fields.push(`unit_price = $${idx++}`);
                    values.push(data.unit_price);
                }
                if (data.reorder_level) {
                    fields.push(`reorder_level = $${idx++}`);
                    values.push(data.reorder_level);
                }
                if (data.image_url !== undefined) {
                    fields.push(`image_url = $${idx++}`);
                    values.push(data.image_url);
                }
                if (data.category !== undefined) {
                    fields.push(`category = $${idx++}`);
                    values.push(data.category);
                }
                if (data.vendor_name !== undefined) {
                    fields.push(`vendor_name = $${idx++}`);
                    values.push(data.vendor_name);
                }
                if (data.hsn_code !== undefined) {
                    fields.push(`hsn_code = $${idx++}`);
                    values.push(data.hsn_code);
                }
                if (data.in_use !== undefined) {
                    fields.push(`in_use = $${idx++}`);
                    values.push(data.in_use);
                }
                values.push(id);
                const res = yield client.query(`UPDATE inventory_items SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`, values);
                const newData = res.rows[0];
                // Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'UPDATE', $3, $4)`, [actorId, id, JSON.stringify(oldData), JSON.stringify(newData)]);
                yield client.query('COMMIT');
                return newData;
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    static deleteItem(actorId, id) {
        return __awaiter(this, void 0, void 0, function* () {
            const client = yield db_1.default.connect();
            try {
                yield client.query('BEGIN');
                // Soft Delete
                yield client.query(`UPDATE inventory_items SET deleted_at = NOW() WHERE id = $1`, [id]);
                // Audit
                yield client.query(`INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'SOFT_DELETE')`, [actorId, id]);
                yield client.query('COMMIT');
            }
            catch (error) {
                yield client.query('ROLLBACK');
                throw error;
            }
            finally {
                client.release();
            }
        });
    }
    static getItemStock(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const res = yield (0, db_1.query)(`SELECT current_stock FROM inventory_items WHERE id = $1`, [id]);
            return res.rows[0];
        });
    }
    static getMovements() {
        return __awaiter(this, void 0, void 0, function* () {
            return (yield (0, db_1.query)(`SELECT * FROM inventory_transactions ORDER BY created_at DESC LIMIT 100`)).rows;
        });
    }
    /**
     * Generate SKU Helper
     * Format: SKU-INV-YYYY-XXXXXX
     * Strategy: Incremental (Max + 1)
     */
    static generateSku(client) {
        return __awaiter(this, void 0, void 0, function* () {
            // Lock to prevent race conditions
            yield client.query('SELECT pg_advisory_xact_lock(999999)');
            const year = new Date().getFullYear();
            const prefix = `SKU-INV-${year}-`;
            // Find max SKU for current year to increment
            const res = yield client.query(`SELECT sku FROM inventory_items WHERE sku LIKE $1 ORDER BY sku DESC LIMIT 1`, [`${prefix}%`]);
            let nextSeq = 1;
            if (res.rows.length > 0) {
                const lastSku = res.rows[0].sku; // e.g. SKU-INV-2025-000005
                const parts = lastSku.split('-');
                if (parts.length === 4) {
                    const currentSeq = parseInt(parts[3], 10);
                    if (!isNaN(currentSeq)) {
                        nextSeq = currentSeq + 1;
                    }
                }
            }
            const suffix = nextSeq.toString().padStart(6, '0');
            return `${prefix}${suffix}`;
        });
    }
}
exports.InventoryService = InventoryService;
