import api from '../../services/api';
import { formatDdMmmYyyy } from '../../utils/dateUtils';
import { buildWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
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

export type FloorOrderStatus = 'PENDING' | 'ORDERED' | 'COMPLETED';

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
    completed_at?: string | null;
    completed_by?: string;
    received_quantity?: number | null;
    completion_notes?: string;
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
    received_quantity?: number | null;
    completion_notes?: string;
}

export interface CompleteFloorOrderInput {
    id: string;
    received_quantity?: number;
    completion_notes?: string;
}

export interface VendorOrderGroup {
    vendorName: string;
    orders: FloorOrder[];
    totalQty: number;
    pendingCount: number;
    orderedCount: number;
    completedCount: number;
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
    const cleaned = (vendorName || '').trim().replace(/\s+/g, ' ');
    return cleaned || 'Unassigned Vendor';
}

/**
 * Returns a sorted, case-insensitively deduplicated vendor list from mixed inputs,
 * omitting blank placeholders and `"Unassigned Vendor"`.
 */
export function collectFloorVendorOptions(
    vendorNames: Array<string | null | undefined>
): string[] {
    const deduped = new Map<string, string>();
    for (const raw of vendorNames) {
        const cleaned = normalizeVendorName(raw);
        if (cleaned === '-' || cleaned.toLowerCase() === 'unassigned vendor') {
            continue;
        }
        const key = cleaned.toLowerCase();
        if (!deduped.has(key)) {
            deduped.set(key, cleaned);
        }
    }
    return Array.from(deduped.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Formats an organized multi-item Floor Order requirement message ready to share in WhatsApp.
 */
export function buildVendorWhatsAppOrderMessage(
    vendorName: string,
    orders: FloorOrder[],
    date: Date = new Date()
): string {
    const cleanVendor = normalizeVendorName(vendorName);
    const formattedDate = formatDdMmmYyyy(date);
    const totalQty = orders.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

    const lines: string[] = [
        '*RAJESH ENGINEERING*',
        `Floor Requirement · ${formattedDate}`,
        `*Vendor:* ${cleanVendor}`,
        '',
    ];

    orders.forEach((order, index) => {
        const itemName = (order.item_name || '').trim() || formatModelAndSize(order);
        const spec = formatModelAndSize(order);
        const showSpec = spec !== '-' && spec.toLowerCase() !== itemName.toLowerCase();
        const cleanNote = (order.notes || '').trim();
        const qty = Math.max(1, Number(order.quantity) || 1);

        lines.push(`${index + 1}. *${itemName}*`);
        if (showSpec) {
            lines.push(`   Model/Size: ${spec}`);
        }
        lines.push(`   Qty: *${qty}*`);
        if (cleanNote) {
            lines.push(`   Note: ${cleanNote}`);
        }
        lines.push('');
    });

    const itemLabel = orders.length === 1 ? 'item' : 'items';
    lines.push(`*Total:* ${orders.length} ${itemLabel} · Total Qty: *${totalQty}*`);
    lines.push('Please confirm stock & dispatch.');

    return lines.join('\n');
}

/**
 * Builds a pre-filled WhatsApp wa.me URL containing the formatted vendor floor-order message.
 */
export function buildVendorWhatsAppOrderUrl(
    vendorName: string,
    orders: FloorOrder[],
    phone?: string | null,
    date: Date = new Date()
): string {
    return buildWhatsAppChatUrl(buildVendorWhatsAppOrderMessage(vendorName, orders, date), phone);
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

const STATUS_RANK: Record<FloorOrderStatus, number> = {
    PENDING: 0,
    ORDERED: 1,
    COMPLETED: 2
};

/**
 * Returns the recorded arrival quantity if set, otherwise falls back to ordered quantity.
 */
export function getEffectiveReceivedQty(order: Pick<FloorOrder, 'quantity' | 'received_quantity'>): number {
    if (typeof order.received_quantity === 'number' && Number.isFinite(order.received_quantity)) {
        return order.received_quantity;
    }
    return Number(order.quantity) || 0;
}

/**
 * Formats an ISO timestamp into a compact localized date + time string for order timelines.
 */
export function formatFloorOrderTimestamp(dateInput?: string | null): string {
    if (!dateInput) return '—';
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

export function groupFloorOrdersByVendor(
    orders: FloorOrder[],
    canonicalVendorNames: string[] = []
): VendorOrderGroup[] {
    const canonicalMap = new Map<string, string>();
    for (const raw of canonicalVendorNames) {
        const cleaned = normalizeVendorName(raw);
        if (cleaned !== '-' && cleaned.toLowerCase() !== 'unassigned vendor') {
            const key = cleaned.toLowerCase();
            if (!canonicalMap.has(key)) {
                canonicalMap.set(key, cleaned);
            }
        }
    }

    const map = new Map<string, { displayName: string; orders: FloorOrder[] }>();
    for (const order of orders) {
        const vendor = normalizeVendorName(order.vendor_name);
        const key = vendor.toLowerCase();
        const existing = map.get(key);
        if (existing) {
            existing.orders.push(order);
        } else {
            map.set(key, {
                displayName: canonicalMap.get(key) || vendor,
                orders: [order]
            });
        }
    }

    const groups: VendorOrderGroup[] = Array.from(map.values()).map(({ displayName, orders: vendorOrders }) => {
        const sorted = vendorOrders.slice().sort((a, b) => {
            if (a.status !== b.status) {
                return (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9);
            }
            const aTime = new Date(a.completed_at || a.createdAt).getTime();
            const bTime = new Date(b.completed_at || b.createdAt).getTime();
            return bTime - aTime;
        });
        return {
            vendorName: displayName,
            orders: sorted,
            totalQty: sorted.reduce((sum, o) => sum + (Number(o.quantity) || 0), 0),
            pendingCount: sorted.filter(o => o.status === 'PENDING').length,
            orderedCount: sorted.filter(o => o.status === 'ORDERED').length,
            completedCount: sorted.filter(o => o.status === 'COMPLETED').length
        };
    });

    return groups.sort((a, b) => {
        if (a.vendorName === 'Unassigned Vendor' && b.vendorName !== 'Unassigned Vendor') return 1;
        if (b.vendorName === 'Unassigned Vendor' && a.vendorName !== 'Unassigned Vendor') return -1;
        if (a.pendingCount > 0 && b.pendingCount === 0) return -1;
        if (b.pendingCount > 0 && a.pendingCount === 0) return 1;
        if (a.orderedCount > 0 && b.orderedCount === 0) return -1;
        if (b.orderedCount > 0 && a.orderedCount === 0) return 1;
        return a.vendorName.localeCompare(b.vendorName);
    });
}

export interface HistoryVendorGroup extends VendorOrderGroup {
    receivedQtyTotal: number;
    latestArrivalMs: number;
    latestArrivalAt: string;
}

const getOrderArrivalMs = (order: FloorOrder): number =>
    new Date(order.completed_at || order.updatedAt || order.createdAt).getTime() || 0;

/**
 * Groups completed floor orders by normalized vendor name and orders vendor sections
 * by most recent arrival timestamp descending for fast History lookup.
 */
export function groupHistoryOrdersByVendor(
    orders: FloorOrder[],
    canonicalVendorNames: string[] = []
): HistoryVendorGroup[] {
    return groupFloorOrdersByVendor(orders, canonicalVendorNames)
        .map(group => {
            const sortedOrders = group.orders
                .slice()
                .sort((a, b) => getOrderArrivalMs(b) - getOrderArrivalMs(a));
            const newest = sortedOrders[0];
            const receivedQtyTotal = sortedOrders.reduce(
                (sum, o) => sum + getEffectiveReceivedQty(o),
                0
            );
            return {
                ...group,
                orders: sortedOrders,
                receivedQtyTotal,
                latestArrivalMs: newest ? getOrderArrivalMs(newest) : 0,
                latestArrivalAt: newest ? newest.completed_at || newest.updatedAt : '',
            };
        })
        .sort((a, b) => {
            if (b.latestArrivalMs !== a.latestArrivalMs) {
                return b.latestArrivalMs - a.latestArrivalMs;
            }
            return a.vendorName.localeCompare(b.vendorName);
        });
}

export interface HistoryArrivalDateBatch {
    dateKey: string;
    dateLabel: string;
    receivedByLabel: string;
    orders: FloorOrder[];
}

/** Formats an ISO timestamp as an IST calendar date label (e.g., "15 Dec 2026"). */
export function formatFloorOrderDate(dateInput?: string | null): string {
    if (!dateInput) return 'Unknown Date';
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return 'Unknown Date';
    return parsed.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
    });
}

/** Formats an ISO timestamp as a compact IST time label (e.g., "03:37 pm"). */
export function formatFloorOrderTime(dateInput?: string | null): string {
    if (!dateInput) return '';
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
    });
}

/**
 * Groups a single vendor's completed floor orders by IST arrival date batch,
 * newest date first, summarizing who received each batch.
 */
export function groupVendorOrdersByArrivalDate(
    orders: FloorOrder[]
): HistoryArrivalDateBatch[] {
    const sorted = orders
        .slice()
        .sort((a, b) => getOrderArrivalMs(b) - getOrderArrivalMs(a));

    const batches = new Map<
        string,
        { dateLabel: string; receivers: Set<string>; orders: FloorOrder[] }
    >();

    for (const order of sorted) {
        const rawTs = order.completed_at || order.updatedAt || order.createdAt;
        const dateLabel = formatFloorOrderDate(rawTs);
        const existing = batches.get(dateLabel);
        const receiver = (order.completed_by || '').trim();

        if (existing) {
            existing.orders.push(order);
            if (receiver) existing.receivers.add(receiver);
        } else {
            const receivers = new Set<string>();
            if (receiver) receivers.add(receiver);
            batches.set(dateLabel, {
                dateLabel,
                receivers,
                orders: [order],
            });
        }
    }

    return Array.from(batches.values()).map(batch => {
        const receiverNames = Array.from(batch.receivers);
        const receivedByLabel =
            receiverNames.length === 0
                ? ''
                : receiverNames.length === 1
                ? `Received by ${receiverNames[0]}`
                : `Received by ${receiverNames.join(', ')}`;
        return {
            dateKey: batch.dateLabel,
            dateLabel: batch.dateLabel,
            receivedByLabel,
            orders: batch.orders,
        };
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

export const completeFloorOrders = async (
    items: CompleteFloorOrderInput[],
    completionNotes?: string
): Promise<{ modifiedCount: number; orders: FloorOrder[] }> => {
    const response = await api.patch('/floor-orders/complete', {
        items,
        completion_notes: completionNotes?.trim() || ''
    });
    const result = response.data?.data || { modifiedCount: 0, orders: [] };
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
