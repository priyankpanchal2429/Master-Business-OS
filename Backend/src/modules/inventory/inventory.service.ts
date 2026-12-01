import mongoose from 'mongoose';
import { InventoryItem, InventoryTransaction } from '../../models/Inventory';
import Vendor from '../../models/Vendor'; // Default Import
import AuditLog from '../../models/AuditLog';
import { CreateItemDTO, CreateMovementDTO, UpdateItemDTO } from './inventory.types';
import { runInTransaction } from '../../db/transaction';
import { BadRequestError, NotFoundError } from '../../errors/AppError';

export class InventoryService {
    private static escapeRegex(value: string): string {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    /**
     * Merges legacy Size / Dimensions text into Description without duplicating it.
     */
    public static mergeSizeIntoDescription(
        description?: string | null,
        size?: string | null
    ): string {
        const cleanDesc = (description || '').trim();
        const cleanSize = (size || '').trim();
        if (!cleanSize || cleanSize === '-') return cleanDesc;
        if (!cleanDesc) return cleanSize;
        if (cleanDesc.toLowerCase().includes(cleanSize.toLowerCase())) return cleanDesc;
        return `${cleanDesc}\n${cleanSize}`;
    }

    /**
     * Moves any non-empty legacy `size` text on existing InventoryItem documents into `description`
     * and clears `size`. Safe and idempotent.
     */
    public static async migrateSizeToDescription(): Promise<{ scanned: number; updated: number }> {
        const itemsWithSize = await InventoryItem.find({
            size: { $exists: true, $nin: ['', null] }
        })
            .select('_id description size')
            .lean();

        const ops = itemsWithSize
            .map(item => {
                const rawSize = (item.size || '').trim();
                const mergedDesc = this.mergeSizeIntoDescription(item.description, rawSize);
                const nextDesc = rawSize && rawSize !== '-' ? mergedDesc : (item.description || '').trim();
                return {
                    updateOne: {
                        filter: { _id: item._id },
                        update: { $set: { description: nextDesc, size: '' } }
                    }
                };
            });

        if (ops.length === 0) {
            return { scanned: 0, updated: 0 };
        }

        const result = await InventoryItem.bulkWrite(ops);
        return {
            scanned: itemsWithSize.length,
            updated: result.modifiedCount ?? ops.length
        };
    }

    /**
     * Whitelists UpdateItemDTO fields and prevents immutable metadata or invalid empty ObjectIds
     * from breaking Mongoose updates.
     */
    private static async buildUpdateFields(data: UpdateItemDTO): Promise<Record<string, unknown>> {
        const updateFields: Record<string, unknown> = {};

        if (data.name !== undefined) updateFields.name = data.name.trim();
        if (data.description !== undefined) updateFields.description = data.description;
        if (data.unit_price !== undefined) updateFields.unit_price = data.unit_price;
        if (data.reorder_level !== undefined) updateFields.reorder_level = data.reorder_level;
        if (data.image_url !== undefined) updateFields.image_url = data.image_url;
        if (data.category !== undefined) updateFields.category = data.category.trim();
        if (data.vendor_name !== undefined) updateFields.vendor_name = data.vendor_name;
        if (data.hsn_code !== undefined) updateFields.hsn_code = data.hsn_code.trim();
        if (data.in_use !== undefined) updateFields.in_use = data.in_use;
        if (data.size !== undefined) updateFields.size = data.size.trim();
        if (data.model_number !== undefined) updateFields.model_number = data.model_number.trim();
        if (data.gst_rate !== undefined) updateFields.gst_rate = data.gst_rate;
        if (data.margin_rate !== undefined) updateFields.margin_rate = data.margin_rate;

        if (data.vendor_id) {
            updateFields.vendor_id = data.vendor_id;
            const vendor = await Vendor.findById(data.vendor_id);
            if (vendor) {
                updateFields.vendor_name = vendor.name;
            }
        }

        return updateFields;
    }

    /**
     * Create Inventory Item
     */
    static async createItem(actorId: string, data: CreateItemDTO) {
        try {
            // Check for duplicate name (case-insensitive) for active items
            if (data.name) {
                const name = data.name.trim();
                const existingItem = await InventoryItem.findOne({
                    name: { $regex: new RegExp(`^${this.escapeRegex(name)}$`, 'i') },
                    deleted_at: null
                });
                if (existingItem) {
                    throw new Error(`An item with name "${data.name}" already exists in inventory.`);
                }
            }

            let sku = data.sku;
            if (!sku) {
                sku = await this.generateSku();
            }

            // Sync vendor name if ID provided
            if (data.vendor_id && !data.vendor_name) {
                const vendor = await Vendor.findById(data.vendor_id);
                if (vendor) data.vendor_name = vendor.name;
            }

            if (!data.image_url || data.image_url.trim() === '') {
                try {
                    const { InventoryImportService } = require('./inventory.import.service');
                    const fetchedImg = await InventoryImportService.fetchWorkingDuckDuckGoImage(data.name);
                    if (fetchedImg) {
                        data.image_url = fetchedImg;
                    }
                } catch (imgErr: any) {
                    console.warn('[createItem] DuckDuckGo image enrichment warning:', imgErr.message);
                }
            }

            const item = await InventoryItem.create({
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
                size: data.size,
                model_number: data.model_number,
                gst_rate: data.gst_rate ?? 18,
                margin_rate: data.margin_rate ?? 20,
                current_stock: 0
            });

            // Audit
            await AuditLog.create({
                actor_user_id: actorId, // Assuming actorId is ObjectId string
                target_collection: 'inventory_items',
                target_record_id: item._id.toString(),
                action_type: 'CREATE',
                new_values: data
            });

            return item;
        } catch (error: any) {
            if (error.code === 11000) {
                const field = Object.keys(error.keyPattern || {})[0] || 'SKU';
                throw new Error(`An item with this ${field.toUpperCase()} already exists.`);
            }
            throw error;
        }
    }

    /**
     * Create Movement (Transactional Stock Update)
     */
    static async createMovement(actorId: string, data: CreateMovementDTO) {
        return await runInTransaction(async (session) => {
            // 1. Find Item
            const itemQuery = InventoryItem.findById(data.item_id);
            if (session) itemQuery.session(session);
            const item = await itemQuery;
            if (!item) throw new NotFoundError('Item not found');

            // 2. Calculate New Stock Delta
            let qtyDelta = 0;
            if (data.transaction_type === 'IN') qtyDelta = data.quantity;
            if (data.transaction_type === 'OUT') qtyDelta = -data.quantity;
            if (data.transaction_type === 'ADJUSTMENT') qtyDelta = data.quantity;

            // 3. Atomic conditional update preventing race conditions & negative stock
            const filter: any = { _id: data.item_id };
            if (data.transaction_type === 'OUT') {
                filter.current_stock = { $gte: data.quantity };
            } else if (qtyDelta < 0) {
                filter.current_stock = { $gte: Math.abs(qtyDelta) };
            }

            const updatedItem = await InventoryItem.findOneAndUpdate(
                filter,
                { $inc: { current_stock: qtyDelta } },
                { new: true, session: session || undefined }
            );

            if (!updatedItem) {
                throw new BadRequestError(`Insufficient stock. Current: ${item.current_stock}, Requested: ${Math.abs(qtyDelta)}`);
            }

            // 4. Insert Movement within the atomic session
            const [movement] = await InventoryTransaction.create([{
                item_id: data.item_id,
                transaction_type: data.transaction_type,
                quantity: qtyDelta,
                reference_id: data.reference_id,
                notes: data.notes
            }], { session: session || undefined });

            // 5. Audit within the atomic session
            await AuditLog.create([{
                actor_user_id: actorId,
                target_collection: 'inventory_transactions',
                target_record_id: movement._id.toString(),
                action_type: 'CREATE',
                new_values: movement
            }], { session: session || undefined });

            return movement;
        });
    }

    private static readonly COMPACT_INLINE_IMAGE_THRESHOLD = 2048;
    private static readonly MAX_IMAGE_BATCH_SIZE = 50;

    public static buildCompactImageProjection() {
        const threshold = this.COMPACT_INLINE_IMAGE_THRESHOLD;
        return {
            has_inline_image: {
                $gt: [{ $strLenCP: { $ifNull: ['$image_url', ''] } }, threshold]
            },
            image_url: {
                $cond: [
                    { $gt: [{ $strLenCP: { $ifNull: ['$image_url', ''] } }, threshold] },
                    '',
                    { $ifNull: ['$image_url', ''] }
                ]
            }
        };
    }

    static async getItems(options?: { compact?: boolean }) {
        if (options?.compact) {
            return await InventoryItem.aggregate([
                { $match: { deleted_at: null } },
                { $sort: { name: 1 } },
                {
                    $project: {
                        _id: 1,
                        sku: 1,
                        name: 1,
                        description: 1,
                        current_stock: 1,
                        unit_price: 1,
                        reorder_level: 1,
                        category: 1,
                        vendor_id: 1,
                        vendor_name: 1,
                        hsn_code: 1,
                        in_use: 1,
                        size: 1,
                        model_number: 1,
                        gst_rate: 1,
                        margin_rate: 1,
                        ...this.buildCompactImageProjection()
                    }
                }
            ]);
        }

        return await InventoryItem.find({ deleted_at: null }).sort({ name: 1 }).lean();
    }

    static async getItemById(id: string) {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Item not found');
        }
        const item = await InventoryItem.findOne({ _id: id, deleted_at: null }).lean();
        if (!item) {
            throw new NotFoundError('Item not found');
        }
        return item;
    }

    static async getItemImagesByIds(ids: string[]): Promise<Record<string, string>> {
        if (!Array.isArray(ids) || ids.length === 0) {
            return {};
        }

        const uniqueValidIds = Array.from(
            new Set(ids.map(id => String(id).trim()).filter(id => mongoose.Types.ObjectId.isValid(id)))
        ).slice(0, this.MAX_IMAGE_BATCH_SIZE);

        if (uniqueValidIds.length === 0) {
            return {};
        }

        const docs = await InventoryItem.find({
            _id: { $in: uniqueValidIds },
            deleted_at: null
        })
            .select('_id image_url')
            .lean();

        const imageMap: Record<string, string> = {};
        for (const doc of docs) {
            if (doc.image_url) {
                imageMap[String(doc._id)] = doc.image_url;
            }
        }
        return imageMap;
    }

    static async updateItem(actorId: string, id: string, data: UpdateItemDTO) {
        try {
            const oldItem = await InventoryItem.findById(id);
            if (!oldItem) throw new Error('Item not found');

            // Check for duplicate name (case-insensitive) for active items
            if (data.name) {
                const name = data.name.trim();
                const existingItem = await InventoryItem.findOne({
                    _id: { $ne: id },
                    name: { $regex: new RegExp(`^${this.escapeRegex(name)}$`, 'i') },
                    deleted_at: null
                });
                if (existingItem) {
                    throw new Error(`An item with name "${data.name}" already exists in inventory.`);
                }
            }

            const updateFields = await this.buildUpdateFields(data);
            const item = await InventoryItem.findByIdAndUpdate(
                id,
                { $set: updateFields },
                { returnDocument: 'after' }
            );
            if (!item) throw new Error('Item not found');

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'inventory_items',
                target_record_id: id,
                action_type: 'UPDATE',
                old_values: oldItem,
                new_values: item
            });

            return item;
        } catch (error: any) {
            if (error.code === 11000) {
                const field = Object.keys(error.keyPattern || {})[0] || 'SKU';
                throw new Error(`An item with this ${field.toUpperCase()} already exists.`);
            }
            throw error;
        }
    }

    static async deleteItem(actorId: string, id: string) {
        try {
            // Soft Delete
            await InventoryItem.findByIdAndUpdate(id, { deleted_at: new Date() });

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'inventory_items',
                target_record_id: id,
                action_type: 'SOFT_DELETE'
            });
        } catch (error) {
            throw error;
        }
    }

    static async getItemStock(id: string) {
        const item = await InventoryItem.findById(id).select('current_stock');
        return item;
    }

    static async getMovements() {
        return await InventoryTransaction.find().sort({ createdAt: -1 }).limit(100);
    }

    /**
     * Generate SKU Helper
     * Format: SKU-INV-YYYY-XXXXXX
     * Strategy: Incremental (Max + 1)
     */
    private static async generateSku(): Promise<string> {
        const year = new Date().getFullYear();
        const prefix = `SKU-INV-${year}-`;

        // Find max SKU for current year
        const lastItem = await InventoryItem.findOne({ sku: new RegExp(`^${prefix}`) })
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
    }
}
