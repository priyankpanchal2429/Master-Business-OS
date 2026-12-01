import api from '../../services/api';

export interface InventoryItem {
    _id: string;
    id: string; // Mapped from _id for UI compatibility
    sku?: string;
    name: string;
    current_stock?: number;
    reorder_level?: number;
    unit_price?: number;
    description?: string;
    category?: string;
    image_url?: string;
    vendor_id?: string;
    vendor_name?: string;
    hsn_code?: string;
    in_use?: string;
    size?: string;
    model_number?: string;
    gst_rate?: number;
    margin_rate?: number;
    has_inline_image?: boolean;
}

export interface StockMovement {
    id: string;
    item_id: string;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reason?: string;
    created_at: string;
}

export const INVENTORY_SNAPSHOT_KEY = 'masteros_inventory_compact_snapshot_v1';
export const QUICK_ORDER_CATALOG_SNAPSHOT_KEY = 'masteros_quick_order_catalog_snapshot_v1';
export const QUICK_ORDER_FREQUENT_SNAPSHOT_KEY = 'masteros_quick_order_frequent_snapshot_v1';
const INLINE_SNAPSHOT_MAX_URL_LENGTH = 2048;

export interface CompactableCatalogItem {
    _id: string;
    image_url?: string;
    has_inline_image?: boolean;
}

// Helper to map _id to id
const mapItem = (item: { _id: string } & Partial<InventoryItem>): InventoryItem => ({ ...item, id: item._id } as InventoryItem);

export const toCompactSnapshotItem = <T extends CompactableCatalogItem>(
    item: T
): T & { has_inline_image?: boolean } => {
    const isLargeInlineImage = (item.image_url || '').length > INLINE_SNAPSHOT_MAX_URL_LENGTH;
    if (!isLargeInlineImage) {
        return item;
    }
    return {
        ...item,
        image_url: '',
        has_inline_image: true
    };
};

export const applyHydratedImageMap = <T extends { _id: string; image_url?: string }>(
    items: T[],
    imageMap: Record<string, string>
): T[] => {
    if (!imageMap || Object.keys(imageMap).length === 0) {
        return items;
    }
    return items.map(item => {
        const fetched = imageMap[String(item._id)];
        return fetched ? { ...item, image_url: fetched } : item;
    });
};

export const mergeCompactWithHydratedImages = <T extends CompactableCatalogItem>(
    freshItems: T[],
    previousItems?: T[] | null
): T[] => {
    if (!previousItems || previousItems.length === 0) {
        return freshItems;
    }

    const hydratedImages = new Map<string, string>();
    for (const prev of previousItems) {
        if (prev.image_url) {
            hydratedImages.set(String(prev._id), prev.image_url);
        }
    }

    return freshItems.map(item => {
        if (!item.image_url && item.has_inline_image) {
            const existingImg = hydratedImages.get(String(item._id));
            if (existingImg) {
                return { ...item, image_url: existingImg };
            }
        }
        return item;
    });
};

export const readInventorySnapshot = <T extends CompactableCatalogItem = InventoryItem>(
    storageKey = INVENTORY_SNAPSHOT_KEY
): T[] | null => {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return null;
        return storageKey === INVENTORY_SNAPSHOT_KEY
            ? (parsed.map(mapItem) as unknown as T[])
            : (parsed as T[]);
    } catch {
        return null;
    }
};

export const writeInventorySnapshot = <T extends CompactableCatalogItem = InventoryItem>(
    items: T[],
    storageKey = INVENTORY_SNAPSHOT_KEY
): void => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
        const compactList = items.map(toCompactSnapshotItem);
        window.localStorage.setItem(storageKey, JSON.stringify(compactList));
    } catch {
        // Ignore storage quota or privacy-mode errors gracefully
    }
};

const removeSnapshotKeys = (keys: string[]): void => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
        for (const key of keys) {
            window.localStorage.removeItem(key);
        }
    } catch {
        // Ignore storage access errors gracefully
    }
};

export const invalidateQuickOrderSnapshots = (): void => {
    removeSnapshotKeys([QUICK_ORDER_CATALOG_SNAPSHOT_KEY, QUICK_ORDER_FREQUENT_SNAPSHOT_KEY]);
};

export const invalidateAllInventorySnapshots = (): void => {
    removeSnapshotKeys([
        INVENTORY_SNAPSHOT_KEY,
        QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
        QUICK_ORDER_FREQUENT_SNAPSHOT_KEY
    ]);
};

export const getInventoryItems = async (options?: { compact?: boolean }) => {
    const response = await api.get(
        '/inventory/items',
        options?.compact ? { params: { compact: 1 } } : undefined
    );
    // Backend returns { success: true, data: [...] }
    return response.data.data.map(mapItem);
};

export const getInventoryItemImages = async (ids: string[]): Promise<Record<string, string>> => {
    if (!ids.length) return {};
    const response = await api.post('/inventory/items/images', { ids });
    return response.data?.data || {};
};

export const getInventoryItemById = async (id: string) => {
    const response = await api.get(`/inventory/items/${id}`);
    return mapItem(response.data.data);
};

export const createItem = async (data: Partial<InventoryItem>) => {
    const response = await api.post('/inventory/items', data);
    return mapItem(response.data.data);
};

export const updateItem = async (id: string | number, data: Partial<InventoryItem>) => {
    const response = await api.put(`/inventory/items/${id}`, data);
    return mapItem(response.data.data);
};

export const deleteItem = async (id: string | number) => {
    const response = await api.delete(`/inventory/items/${id}`);
    return response.data;
};

export const createMovement = async (itemId: string, type: 'IN' | 'OUT' | 'ADJUSTMENT', quantity: number, reason?: string) => {
    const response = await api.post('/inventory/movements', {
        item_id: itemId,
        transaction_type: type,
        quantity,
        notes: reason
    });
    return response.data.data;
};

export const parseImportCatalog = async (file: File, defaultCategory?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (defaultCategory) {
        formData.append('default_category', defaultCategory);
    }
    const response = await api.post('/inventory/items/import/parse', formData, {
        headers: {
            'Content-Type': 'multipart/form-data'
        },
        timeout: 300000 // 5 minutes for OCR/PDF processing
    });
    return response.data.data;
};

export const executeImportCatalog = async (items: any[], defaultCategory?: string) => {
    const response = await api.post('/inventory/items/import/execute', { items, default_category: defaultCategory }, {
        timeout: 300000 // 5 minutes for bulk database operations and image verification
    });
    return response.data.data;
};

