import mongoose from 'mongoose';
import FloorOrder, { FloorOrderStatus, IFloorOrder } from '../../models/FloorOrder';
import { InventoryItem } from '../../models/Inventory';
import { InventoryService } from '../inventory/inventory.service';
import { PushService } from '../push/push.service';

export interface FloorOrderInput {
    inventory_item_id?: string | null;
    item_name: string;
    sku?: string;
    model_number?: string;
    size?: string;
    vendor_name?: string;
    quantity: number;
    notes?: string;
}

export interface FloorOrderUpdateInput {
    item_name?: string;
    sku?: string;
    model_number?: string;
    size?: string;
    vendor_name?: string;
    quantity?: number;
    notes?: string;
    status?: FloorOrderStatus;
    received_quantity?: number | null;
    completion_notes?: string;
}

export interface CompleteFloorOrderItemInput {
    id: string;
    received_quantity?: number;
    completion_notes?: string;
}

export interface SearchableCatalogFields {
    name?: string;
    sku?: string;
    model_number?: string;
    size?: string;
    category?: string;
    vendor_name?: string;
    description?: string;
}

/**
 * Strips spaces, hyphens, underscores, slashes, and dots for forgiving bearing/SKU search
 * so queries like "UCP208" match "UCP 208" or "UCP-208".
 */
export function normalizeSearchText(value?: string | null): string {
    return (value || '').toLowerCase().replace(/[\s\-_./]+/g, '');
}

/**
 * Matches a search query across item name, SKU, model, size, category, vendor, and description.
 * Supports multi-word queries across fields (e.g. "SKF UCP208").
 */
export function matchesNormalizedQuery(item: SearchableCatalogFields, rawQuery: string): boolean {
    const trimmed = (rawQuery || '').trim();
    if (!trimmed) return true;

    const combinedNormalized = normalizeSearchText(
        [
            item.name,
            item.sku,
            item.model_number,
            item.size,
            item.category,
            item.vendor_name,
            item.description
        ]
            .filter(Boolean)
            .join(' ')
    );

    const fullNormalizedQuery = normalizeSearchText(trimmed);
    if (fullNormalizedQuery && combinedNormalized.includes(fullNormalizedQuery)) {
        return true;
    }

    const tokens = trimmed
        .split(/\s+/)
        .map(t => normalizeSearchText(t))
        .filter(Boolean);

    return tokens.length > 0 && tokens.every(token => combinedNormalized.includes(token));
}

export function normalizeVendorName(vendorName?: string | null): string {
    const cleaned = (vendorName || '').trim().replace(/\s+/g, ' ');
    return cleaned || 'Unassigned Vendor';
}

function buildCaseInsensitiveVendorRegex(vendorName: string): RegExp {
    const escaped = vendorName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`^\\s*${escaped}\\s*$`, 'i');
}

export function mergeOrderNotes(existingNotes?: string | null, incomingNotes?: string | null): string {
    const rawParts = [
        ...(existingNotes || '').split(';'),
        ...(incomingNotes || '').split(';')
    ]
        .map(p => p.trim())
        .filter(Boolean);

    const seen = new Set<string>();
    const merged: string[] = [];
    for (const part of rawParts) {
        const key = part.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            merged.push(part);
        }
    }
    return merged.join('; ');
}

export function buildConsolidationKey(item: {
    inventory_item_id?: string | mongoose.Types.ObjectId | null;
    item_name: string;
    model_number?: string;
    vendor_name: string;
}): string {
    const vendorKey = normalizeVendorName(item.vendor_name).toLowerCase();
    if (item.inventory_item_id) {
        return `cat::${String(item.inventory_item_id)}::${vendorKey}`;
    }
    return `custom::${normalizeSearchText(item.item_name)}::${normalizeSearchText(item.model_number)}::${vendorKey}`;
}

export class FloorOrderService {
    static async searchCatalog(query: string, limit = 1000, compact = false) {
        const safeLimit = Math.min(Math.max(Number(limit) || 1000, 1), 2000);
        const items = compact
            ? await InventoryItem.aggregate([
                { $match: { deleted_at: null } },
                { $sort: { name: 1 } },
                {
                    $project: {
                        _id: 1,
                        name: 1,
                        sku: 1,
                        model_number: 1,
                        size: 1,
                        category: 1,
                        vendor_name: 1,
                        current_stock: 1,
                        reorder_level: 1,
                        in_use: 1,
                        description: 1,
                        ...InventoryService.buildCompactImageProjection()
                    }
                }
            ])
            : await InventoryItem.find({ deleted_at: null })
                .select('_id name sku model_number size category vendor_name image_url current_stock reorder_level in_use description')
                .sort({ name: 1 })
                .lean();

        return items
            .filter(item => matchesNormalizedQuery(item, query))
            .slice(0, safeLimit);
    }

    static async getFrequentCatalogItems(limit = 10, compact = false) {
        const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 25);
        const stats = await FloorOrder.aggregate([
            { $match: { inventory_item_id: { $ne: null } } },
            {
                $group: {
                    _id: '$inventory_item_id',
                    orderCount: { $sum: 1 },
                    lastOrderedAt: { $max: '$createdAt' }
                }
            },
            { $sort: { orderCount: -1, lastOrderedAt: -1 } },
            { $limit: safeLimit }
        ]);

        if (!stats.length) {
            return [];
        }

        const ids = stats.map(s => s._id);
        const items = compact
            ? await InventoryItem.aggregate([
                { $match: { _id: { $in: ids }, deleted_at: null } },
                {
                    $project: {
                        _id: 1,
                        name: 1,
                        sku: 1,
                        model_number: 1,
                        size: 1,
                        category: 1,
                        vendor_name: 1,
                        current_stock: 1,
                        reorder_level: 1,
                        in_use: 1,
                        description: 1,
                        ...InventoryService.buildCompactImageProjection()
                    }
                }
            ])
            : await InventoryItem.find({ _id: { $in: ids }, deleted_at: null })
                .select('_id name sku model_number size category vendor_name image_url current_stock reorder_level in_use description')
                .lean();

        const itemMap = new Map<string, (typeof items)[number]>();
        for (const item of items) {
            itemMap.set(String(item._id), item);
        }

        return stats
            .map(s => itemMap.get(String(s._id)))
            .filter((item): item is NonNullable<typeof item> => Boolean(item));
    }

    static async listOrders(filters?: { status?: string; vendor?: string }): Promise<IFloorOrder[]> {
        const query: Record<string, unknown> = {};
        if (
            filters?.status === 'PENDING' ||
            filters?.status === 'ORDERED' ||
            filters?.status === 'COMPLETED'
        ) {
            query.status = filters.status;
        }
        if (filters?.vendor && filters.vendor.trim()) {
            query.vendor_name = filters.vendor.trim();
        }

        if (filters?.status === 'COMPLETED') {
            return FloorOrder.find(query).sort({ completed_at: -1, createdAt: -1 });
        }

        // Sort PENDING before ORDERED ('PENDING' > 'ORDERED' > 'COMPLETED' lexicographically), then vendor alphabetically
        return FloorOrder.find(query).sort({ status: -1, vendor_name: 1, createdAt: -1 });
    }

    static async createBatch(
        items: FloorOrderInput[],
        requestedBy = 'Unknown',
        excludeEndpoint?: string
    ): Promise<IFloorOrder[]> {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('At least one item is required to submit an order.');
        }

        const objectIds = Array.from(
            new Set(
                items
                    .map(i => i.inventory_item_id)
                    .filter((id): id is string => Boolean(id && mongoose.Types.ObjectId.isValid(id)))
            )
        );
        const hasCustomItems = items.some(
            i => !i.inventory_item_id || !mongoose.Types.ObjectId.isValid(String(i.inventory_item_id))
        );

        const [catalogItems, existingCatalogPending, existingCustomPending] = await Promise.all([
            objectIds.length > 0
                ? InventoryItem.find({ _id: { $in: objectIds }, deleted_at: null })
                      .select('_id name sku model_number size vendor_name')
                      .lean()
                : Promise.resolve([]),
            objectIds.length > 0
                ? FloorOrder.find({
                      status: 'PENDING',
                      inventory_item_id: { $in: objectIds }
                  })
                : Promise.resolve([]),
            hasCustomItems
                ? FloorOrder.find({
                      status: 'PENDING',
                      inventory_item_id: null
                  })
                : Promise.resolve([])
        ]);

        const catalogMap = new Map<string, { name: string; sku?: string; model_number?: string; size?: string; vendor_name?: string }>();
        for (const c of catalogItems) {
            catalogMap.set(String(c._id), c);
        }

        const prepared = items.map((item, idx) => {
            const catalogItem = item.inventory_item_id ? catalogMap.get(String(item.inventory_item_id)) : undefined;
            const itemName = (item.item_name || catalogItem?.name || '').trim();
            if (!itemName) {
                throw new Error(`Item #${idx + 1} is missing an item name.`);
            }

            const quantity = Number(item.quantity);
            if (!Number.isFinite(quantity) || quantity < 1) {
                throw new Error(`Item "${itemName}" must have a quantity of at least 1.`);
            }

            return {
                inventory_item_id:
                    item.inventory_item_id && mongoose.Types.ObjectId.isValid(item.inventory_item_id)
                        ? new mongoose.Types.ObjectId(item.inventory_item_id)
                        : null,
                item_name: itemName,
                sku: (item.sku ?? catalogItem?.sku ?? '').trim(),
                model_number: (item.model_number ?? catalogItem?.model_number ?? '').trim(),
                size: (item.size ?? catalogItem?.size ?? '').trim(),
                vendor_name: normalizeVendorName(item.vendor_name ?? catalogItem?.vendor_name),
                quantity: Math.round(quantity),
                notes: (item.notes || '').trim(),
                status: 'PENDING' as FloorOrderStatus,
                requested_by:
                    requestedBy && !requestedBy.includes('@') && requestedBy.trim()
                        ? requestedBy.trim()
                        : 'Unknown'
            };
        });

        // Consolidate duplicate items inside the submitted batch itself
        const batchMap = new Map<string, (typeof prepared)[number]>();
        for (const entry of prepared) {
            const key = buildConsolidationKey(entry);
            const existing = batchMap.get(key);
            if (existing) {
                existing.quantity += entry.quantity;
                existing.notes = mergeOrderNotes(existing.notes, entry.notes);
            } else {
                batchMap.set(key, { ...entry });
            }
        }

        const existingMap = new Map<string, IFloorOrder>();
        for (const pending of [...existingCatalogPending, ...existingCustomPending]) {
            existingMap.set(buildConsolidationKey(pending), pending);
        }

        const bulkUpdates: mongoose.AnyBulkWriteOperation<IFloorOrder>[] = [];
        const updatedDocs: IFloorOrder[] = [];
        const newDocsToInsert: (typeof prepared)[number][] = [];

        for (const [key, entry] of batchMap.entries()) {
            const existingPending = existingMap.get(key);
            if (existingPending) {
                const nextQty = existingPending.quantity + entry.quantity;
                const nextNotes = mergeOrderNotes(existingPending.notes, entry.notes);
                existingPending.quantity = nextQty;
                existingPending.notes = nextNotes;
                bulkUpdates.push({
                    updateOne: {
                        filter: { _id: existingPending._id as mongoose.Types.ObjectId },
                        update: { $set: { quantity: nextQty, notes: nextNotes } }
                    }
                });
                updatedDocs.push(existingPending);
            } else {
                newDocsToInsert.push(entry);
            }
        }

        const [, insertedDocs] = await Promise.all([
            bulkUpdates.length > 0 ? FloorOrder.bulkWrite(bulkUpdates) : Promise.resolve(null),
            newDocsToInsert.length > 0
                ? (FloorOrder.insertMany(newDocsToInsert) as unknown as Promise<IFloorOrder[]>)
                : Promise.resolve([] as IFloorOrder[])
        ]);

        const affectedOrders = [...updatedDocs, ...insertedDocs];
        void PushService.notifyFloorOrderCreated(affectedOrders, excludeEndpoint);
        return affectedOrders;
    }

    static async updateOrder(
        id: string,
        updates: FloorOrderUpdateInput,
        actor = 'Workshop Manager'
    ): Promise<IFloorOrder | null> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new Error('Invalid floor order ID.');
        }

        const sanitized: Record<string, unknown> = {};

        if (updates.item_name !== undefined) {
            const name = updates.item_name.trim();
            if (!name) throw new Error('Item name cannot be empty.');
            sanitized.item_name = name;
        }
        if (updates.sku !== undefined) sanitized.sku = updates.sku.trim();
        if (updates.model_number !== undefined) sanitized.model_number = updates.model_number.trim();
        if (updates.size !== undefined) sanitized.size = updates.size.trim();
        if (updates.vendor_name !== undefined) {
            sanitized.vendor_name = normalizeVendorName(updates.vendor_name);
        }
        if (updates.quantity !== undefined) {
            const qty = Number(updates.quantity);
            if (!Number.isFinite(qty) || qty < 1) {
                throw new Error('Quantity must be at least 1.');
            }
            sanitized.quantity = Math.round(qty);
        }
        if (updates.notes !== undefined) sanitized.notes = updates.notes.trim();
        if (updates.completion_notes !== undefined) {
            sanitized.completion_notes = updates.completion_notes.trim();
        }
        if (updates.received_quantity !== undefined && updates.received_quantity !== null) {
            const received = Number(updates.received_quantity);
            if (!Number.isFinite(received) || received < 0) {
                throw new Error('Received quantity cannot be negative.');
            }
            sanitized.received_quantity = Math.round(received);
        }

        if (updates.status !== undefined) {
            if (
                updates.status !== 'PENDING' &&
                updates.status !== 'ORDERED' &&
                updates.status !== 'COMPLETED'
            ) {
                throw new Error('Status must be PENDING, ORDERED, or COMPLETED.');
            }
            sanitized.status = updates.status;

            if (updates.status === 'COMPLETED') {
                const existing = await FloorOrder.findById(id).select('quantity received_quantity').lean();
                if (!existing) return null;
                sanitized.completed_at = new Date();
                sanitized.completed_by = (actor || 'Workshop Manager').trim();
                if (sanitized.received_quantity === undefined) {
                    sanitized.received_quantity =
                        existing.received_quantity ?? (sanitized.quantity as number | undefined) ?? existing.quantity;
                }
            } else {
                sanitized.ordered_at = updates.status === 'ORDERED' ? new Date() : null;
                sanitized.completed_at = null;
                sanitized.completed_by = '';
                sanitized.received_quantity = null;
                sanitized.completion_notes = '';
            }
        }

        return FloorOrder.findByIdAndUpdate(id, sanitized, { new: true, runValidators: true });
    }

    static async markCompletedBatch(
        items: CompleteFloorOrderItemInput[],
        actor = 'Workshop Manager',
        sharedNotes?: string
    ): Promise<{ modifiedCount: number; orders: IFloorOrder[] }> {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('At least one floor order item is required to mark arrived.');
        }

        const validEntries = items.filter(
            entry => entry && typeof entry.id === 'string' && mongoose.Types.ObjectId.isValid(entry.id)
        );
        if (validEntries.length === 0) {
            throw new Error('No valid floor order IDs provided.');
        }

        const ids = Array.from(new Set(validEntries.map(e => e.id)));
        const existingDocs = await FloorOrder.find({ _id: { $in: ids } });
        if (existingDocs.length === 0) {
            return { modifiedCount: 0, orders: [] };
        }

        const entryMap = new Map<string, CompleteFloorOrderItemInput>();
        for (const entry of validEntries) {
            entryMap.set(entry.id, entry);
        }

        const now = new Date();
        const completedBy = (actor || 'Workshop Manager').trim();
        const cleanedSharedNotes = (sharedNotes || '').trim();
        const bulkOps: mongoose.AnyBulkWriteOperation<IFloorOrder>[] = [];

        for (const doc of existingDocs) {
            const input = entryMap.get(String(doc._id));
            const rawReceived =
                input?.received_quantity !== undefined ? Number(input.received_quantity) : doc.quantity;
            if (!Number.isFinite(rawReceived) || rawReceived < 0) {
                throw new Error(`Invalid received quantity for "${doc.item_name}".`);
            }
            const note = (input?.completion_notes ?? cleanedSharedNotes).trim();

            bulkOps.push({
                updateOne: {
                    filter: { _id: doc._id as mongoose.Types.ObjectId },
                    update: {
                        $set: {
                            status: 'COMPLETED',
                            completed_at: now,
                            completed_by: completedBy,
                            received_quantity: Math.round(rawReceived),
                            completion_notes: note
                        }
                    }
                }
            });
        }

        const writeResult = await FloorOrder.bulkWrite(bulkOps);
        const updatedOrders = await FloorOrder.find({ _id: { $in: ids } }).sort({
            completed_at: -1,
            createdAt: -1
        });

        return {
            modifiedCount: writeResult.modifiedCount ?? updatedOrders.length,
            orders: updatedOrders
        };
    }

    static async markVendorOrdered(vendorName: string): Promise<{ modifiedCount: number }> {
        const cleanVendor = normalizeVendorName(vendorName);
        const filter =
            cleanVendor.toLowerCase() === 'unassigned vendor'
                ? { status: 'PENDING' as FloorOrderStatus, vendor_name: { $in: ['', 'Unassigned Vendor'] } }
                : { status: 'PENDING' as FloorOrderStatus, vendor_name: buildCaseInsensitiveVendorRegex(cleanVendor) };

        const result = await FloorOrder.updateMany(filter, {
            $set: { status: 'ORDERED', ordered_at: new Date() }
        });

        return { modifiedCount: result.modifiedCount ?? 0 };
    }

    static async deleteOrder(id: string): Promise<boolean> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new Error('Invalid floor order ID.');
        }
        const deleted = await FloorOrder.findByIdAndDelete(id);
        return Boolean(deleted);
    }

    static async deleteBatch(ids: string[]): Promise<{ deletedCount: number }> {
        if (!Array.isArray(ids) || ids.length === 0) {
            throw new Error('At least one floor order ID is required.');
        }
        const validIds = Array.from(
            new Set(ids.filter(id => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id)))
        );
        if (validIds.length === 0) {
            throw new Error('No valid floor order IDs provided.');
        }
        const result = await FloorOrder.deleteMany({ _id: { $in: validIds } });
        return { deletedCount: result.deletedCount ?? 0 };
    }
}
