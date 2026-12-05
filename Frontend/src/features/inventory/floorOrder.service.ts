import api from '../../services/api';
import { extractApiErrorMessage } from '../dashboard/vehicleInsurance.service';
import {
    QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
    QUICK_ORDER_FREQUENT_SNAPSHOT_KEY
} from './inventory.service';

export {
    extractApiErrorMessage,
    QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
    QUICK_ORDER_FREQUENT_SNAPSHOT_KEY
};

export type FloorOrderStatus = 'PENDING' | 'ORDERED';

export interface CatalogSearchItem {
    _id: string;
    name: string;
    sku?: string;
    model_number?: string;
    size?: string;
    category?: string;
    vendor_name?: string;
    image_url?: string;
    current_stock?: number;
    reorder_level?: number;
    in_use?: string;
    description?: string;
    has_inline_image?: boolean;
}

export interface FloorOrder {
    _id: string;
    inventory_item_id?: string | null;
    item_name: string;
    sku: string;
    model_number: string;
    size: string;
    vendor_name: string;
    quantity: number;
    notes: string;
    status: FloorOrderStatus;
    requested_by: string;
    ordered_at?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface FloorOrderCreateInput {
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

export interface VendorOrderGroup {
    vendorName: string;
    orders: FloorOrder[];
    totalQty: number;
    pendingCount: number;
    orderedCount: number;
}

export function normalizeSearchText(value?: string | null): string {
    return (value || '').toLowerCase().replace(/[\s\-_./]+/g, '');
}

export function matchesNormalizedQuery(
    item: Pick<
        CatalogSearchItem,
        'name' | 'sku' | 'model_number' | 'size' | 'category' | 'vendor_name' | 'description'
    >,
    rawQuery: string
): boolean {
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

export function formatModelAndSize(item: { model_number?: string; size?: string }): string {
    const parts = [item.model_number, item.size]
        .map(v => (v || '').trim())
        .filter(v => v && v !== '-');
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const part of parts) {
        const key = part.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(part);
        }
    }
    return unique.join(' / ') || '-';
}

export function formatItemSpec(item: { model_number?: string; size?: string; sku?: string }): string {
    const parts = [item.model_number, item.size, item.sku]
        .map(v => (v || '').trim())
        .filter(v => v && v !== '-');
    // Deduplicate case-insensitively while preserving order
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const part of parts) {
        const key = part.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(part);
        }
    }
    return unique.join(' / ') || '-';
}

export function groupFloorOrdersByVendor(orders: FloorOrder[]): VendorOrderGroup[] {
    const map = new Map<string, FloorOrder[]>();
    for (const order of orders) {
        const vendor = normalizeVendorName(order.vendor_name);
        const existing = map.get(vendor);
        if (existing) {
            existing.push(order);
        } else {
            map.set(vendor, [order]);
        }
    }

    const groups: VendorOrderGroup[] = Array.from(map.entries()).map(([vendorName, vendorOrders]) => {
        const sorted = vendorOrders.slice().sort((a, b) => {
            if (a.status !== b.status) return a.status === 'PENDING' ? -1 : 1;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        return {
            vendorName,
            orders: sorted,
            totalQty: sorted.reduce((sum, o) => sum + (Number(o.quantity) || 0), 0),
            pendingCount: sorted.filter(o => o.status === 'PENDING').length,
            orderedCount: sorted.filter(o => o.status === 'ORDERED').length
        };
    });

    return groups.sort((a, b) => {
        if (a.vendorName === 'Unassigned Vendor' && b.vendorName !== 'Unassigned Vendor') return 1;
        if (b.vendorName === 'Unassigned Vendor' && a.vendorName !== 'Unassigned Vendor') return -1;
        if (a.pendingCount > 0 && b.pendingCount === 0) return -1;
        if (b.pendingCount > 0 && a.pendingCount === 0) return 1;
        return a.vendorName.localeCompare(b.vendorName);
    });
}

export const searchFloorCatalog = async (
    query: string,
    limit = 40,
    options?: { compact?: boolean }
): Promise<CatalogSearchItem[]> => {
    const params: Record<string, string | number> = { q: query, limit };
    if (options?.compact) {
        params.compact = 1;
    }
    const response = await api.get('/floor-orders/catalog', { params });
    return response.data?.data || [];
};

export const getFrequentCatalogItems = async (
    limit = 10,
    options?: { compact?: boolean }
): Promise<CatalogSearchItem[]> => {
    const params: Record<string, number> = { limit };
    if (options?.compact) {
        params.compact = 1;
    }
    const response = await api.get('/floor-orders/frequent', { params });
    return response.data?.data || [];
};

export const getFloorOrders = async (status?: FloorOrderStatus | 'ALL'): Promise<FloorOrder[]> => {
    const params = status && status !== 'ALL' ? { status } : undefined;
    const response = await api.get('/floor-orders', { params });
    return response.data?.data || [];
};

export const FLOOR_ORDER_BROADCAST_CHANNEL = 'masteros_floor_orders';
export const FLOOR_ORDER_UPDATED_EVENT = 'masteros:floor-orders-updated';

/**
 * Notifies open browser tabs and same-tab notification listeners immediately
 * whenever floor orders are submitted or mutated.
 */
export function broadcastFloorOrdersChanged(): void {
    if (typeof window === 'undefined') return;
    try {
        window.dispatchEvent(new CustomEvent(FLOOR_ORDER_UPDATED_EVENT));
    } catch {
        // Ignore CustomEvent errors in restricted environments
    }
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            const channel = new BroadcastChannel(FLOOR_ORDER_BROADCAST_CHANNEL);
            channel.postMessage({ type: 'FLOOR_ORDERS_UPDATED', at: Date.now() });
            channel.close();
        }
    } catch {
        // Ignore BroadcastChannel errors when unavailable
    }
}

export const submitFloorOrderBatch = async (
    items: FloorOrderCreateInput[],
    requestedBy?: string
): Promise<FloorOrder[]> => {
    const response = await api.post('/floor-orders/batch', {
        items,
        requested_by: requestedBy
    });
    const created = response.data?.data || [];
    broadcastFloorOrdersChanged();
    return created;
};

export const updateFloorOrder = async (
    id: string,
    updates: FloorOrderUpdateInput
): Promise<FloorOrder> => {
    const response = await api.patch(`/floor-orders/${id}`, updates);
    const updated = response.data?.data;
    broadcastFloorOrdersChanged();
    return updated;
};

export const markVendorOrdersOrdered = async (vendorName: string): Promise<{ modifiedCount: number }> => {
    const response = await api.patch('/floor-orders/vendor-ordered', {
        vendor_name: normalizeVendorName(vendorName)
    });
    const result = response.data?.data || { modifiedCount: 0 };
    broadcastFloorOrdersChanged();
    return result;
};

export const deleteFloorOrder = async (id: string): Promise<void> => {
    await api.delete(`/floor-orders/${id}`);
    broadcastFloorOrdersChanged();
};

export const bulkDeleteFloorOrders = async (ids: string[]): Promise<{ deletedCount: number }> => {
    const response = await api.post('/floor-orders/bulk-delete', { ids });
    const result = response.data?.data || { deletedCount: 0 };
    broadcastFloorOrdersChanged();
    return result;
};
