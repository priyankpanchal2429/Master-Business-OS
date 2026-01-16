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
exports.InventoryService = void 0;
const Inventory_1 = require("../../models/Inventory");
const Vendor_1 = __importDefault(require("../../models/Vendor")); // Default Import
const AuditLog_1 = __importDefault(require("../../models/AuditLog"));
class InventoryService {
    /**
     * Create Inventory Item
     */
    static createItem(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let sku = data.sku;
                if (!sku) {
                    sku = yield this.generateSku();
                }
                // Sync vendor name if ID provided
                if (data.vendor_id && !data.vendor_name) {
                    const vendor = yield Vendor_1.default.findById(data.vendor_id);
                    if (vendor)
                        data.vendor_name = vendor.name;
                }
                const item = yield Inventory_1.InventoryItem.create({
                    sku,
                    name: data.name,
                    description: data.description,
                    unit_price: data.unit_price,
                    reorder_level: data.reorder_level || 5,
                    image_url: data.image_url,
                    category: data.category,
                    vendor_id: data.vendor_id,
                    vendor_name: data.vendor_name,
                    hsn_code: data.hsn_code,
                    in_use: data.in_use,
                    current_stock: 0
                });
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId, // Assuming actorId is ObjectId string
                    target_collection: 'inventory_items',
                    target_record_id: item._id.toString(),
                    action_type: 'CREATE',
                    new_values: data
                });
                return item;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Create Movement (Transactional Stock Update)
     */
    static createMovement(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Find Item
                const item = yield Inventory_1.InventoryItem.findById(data.item_id);
                if (!item)
                    throw new Error('Item not found');
                // 2. Calculate New Stock
                let qtyDelta = 0;
                if (data.transaction_type === 'IN')
                    qtyDelta = data.quantity;
                if (data.transaction_type === 'OUT')
                    qtyDelta = -data.quantity;
                if (data.transaction_type === 'ADJUSTMENT')
                    qtyDelta = data.quantity;
                const currentStock = item.current_stock;
                const newStock = currentStock + qtyDelta;
                if (newStock < 0) {
                    throw new Error(`Insufficient stock. Current: ${currentStock}, Requested: ${Math.abs(qtyDelta)}`);
                }
                // 3. Insert Movement
                const movement = yield Inventory_1.InventoryTransaction.create({
                    item_id: data.item_id,
                    transaction_type: data.transaction_type,
                    quantity: qtyDelta,
                    reference_id: data.reference_id,
                    notes: data.notes
                });
                // 4. Update Item Cache
                item.current_stock = newStock;
                yield item.save();
                // 5. Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'inventory_transactions',
                    target_record_id: movement._id.toString(),
                    action_type: 'CREATE',
                    new_values: movement
                });
                return movement;
            }
            catch (error) {
                throw error;
            }
        });
    }
    static getItems() {
        return __awaiter(this, void 0, void 0, function* () {
            return yield Inventory_1.InventoryItem.find({ deleted_at: null }).sort({ name: 1 });
        });
    }
    static updateItem(actorId, id, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const oldItem = yield Inventory_1.InventoryItem.findById(id);
                if (!oldItem)
                    throw new Error('Item not found');
                // If vendor_id is updated, sync vendor_name
                if (data.vendor_id) {
                    const vendor = yield Vendor_1.default.findById(data.vendor_id);
                    if (vendor) {
                        data.vendor_name = vendor.name;
                    }
                }
                const item = yield Inventory_1.InventoryItem.findByIdAndUpdate(id, data, { new: true });
                if (!item)
                    throw new Error('Item not found');
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'inventory_items',
                    target_record_id: id,
                    action_type: 'UPDATE',
                    old_values: oldItem,
                    new_values: item
                });
                return item;
            }
            catch (error) {
                throw error;
            }
        });
    }
    static deleteItem(actorId, id) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Soft Delete
                yield Inventory_1.InventoryItem.findByIdAndUpdate(id, { deleted_at: new Date() });
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'inventory_items',
                    target_record_id: id,
                    action_type: 'SOFT_DELETE'
                });
            }
            catch (error) {
                throw error;
            }
        });
    }
    static getItemStock(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const item = yield Inventory_1.InventoryItem.findById(id).select('current_stock');
            return item;
        });
    }
    static getMovements() {
        return __awaiter(this, void 0, void 0, function* () {
            return yield Inventory_1.InventoryTransaction.find().sort({ createdAt: -1 }).limit(100);
        });
    }
    /**
     * Generate SKU Helper
     * Format: SKU-INV-YYYY-XXXXXX
     * Strategy: Incremental (Max + 1)
     */
    static generateSku() {
        return __awaiter(this, void 0, void 0, function* () {
            const year = new Date().getFullYear();
            const prefix = `SKU-INV-${year}-`;
            // Find max SKU for current year
            const lastItem = yield Inventory_1.InventoryItem.findOne({ sku: new RegExp(`^${prefix}`) })
                .sort({ sku: -1 });
            let nextSeq = 1;
            if (lastItem) {
                const parts = lastItem.sku.split('-');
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
