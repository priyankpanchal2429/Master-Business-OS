import mongoose from 'mongoose';
import FloorOrder, { FloorOrderStatus, IFloorOrder } from '../../models/FloorOrder';
import { InventoryItem } from '../../models/Inventory';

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
    const cleaned = (vendorName || '').trim();
    return cleaned || 'Unassigned Vendor';
}

export class FloorOrderService {
    static async searchCatalog(query: string, limit = 40) {
        const safeLimit = Math.min(Math.max(Number(limit) || 40, 1), 100);
        const items = await InventoryItem.find({ deleted_at: null })
            .select('_id name sku model_number size category vendor_name image_url current_stock reorder_level in_use description')
            .sort({ name: 1 })
            .lean();

        return items
            .filter(item => matchesNormalizedQuery(item, query))
            .slice(0, safeLimit);
    }

    static async listOrders(filters?: { status?: string; vendor?: string }): Promise<IFloorOrder[]> {
        const query: Record<string, unknown> = {};
        if (filters?.status === 'PENDING' || filters?.status === 'ORDERED') {
            query.status = filters.status;
        }
        if (filters?.vendor && filters.vendor.trim()) {
            query.vendor_name = filters.vendor.trim();
        }

        // Sort PENDING before ORDERED ('PENDING' > 'ORDERED' lexicographically), then vendor alphabetically, newest first
        return FloorOrder.find(query).sort({ status: -1, vendor_name: 1, createdAt: -1 });
    }

    static async createBatch(items: FloorOrderInput[], requestedBy = 'Workshop Manager'): Promise<IFloorOrder[]> {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('At least one item is required to submit an order.');
        }

        const objectIds = items
            .map(i => i.inventory_item_id)
            .filter((id): id is string => Boolean(id && mongoose.Types.ObjectId.isValid(id)));

        const catalogMap = new Map<string, { name: string; sku?: string; model_number?: string; size?: string; vendor_name?: string }>();
        if (objectIds.length > 0) {
            const catalogItems = await InventoryItem.find({ _id: { $in: objectIds }, deleted_at: null })
                .select('_id name sku model_number size vendor_name')
                .lean();
            for (const c of catalogItems) {
                catalogMap.set(String(c._id), c);
            }
        }

        const docsToInsert = items.map((item, idx) => {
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
                requested_by: (requestedBy || 'Workshop Manager').trim()
            };
        });

        const inserted = await FloorOrder.insertMany(docsToInsert);
        return inserted as unknown as IFloorOrder[];
    }

    static async updateOrder(id: string, updates: FloorOrderUpdateInput): Promise<IFloorOrder | null> {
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
        if (updates.status !== undefined) {
            if (updates.status !== 'PENDING' && updates.status !== 'ORDERED') {
                throw new Error('Status must be PENDING or ORDERED.');
            }
            sanitized.status = updates.status;
            sanitized.ordered_at = updates.status === 'ORDERED' ? new Date() : null;
        }

        return FloorOrder.findByIdAndUpdate(id, sanitized, { new: true, runValidators: true });
    }

    static async markVendorOrdered(vendorName: string): Promise<{ modifiedCount: number }> {
        const cleanVendor = normalizeVendorName(vendorName);
        const filter =
            cleanVendor === 'Unassigned Vendor'
                ? { status: 'PENDING' as FloorOrderStatus, vendor_name: { $in: ['', 'Unassigned Vendor'] } }
                : { status: 'PENDING' as FloorOrderStatus, vendor_name: cleanVendor };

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
}
