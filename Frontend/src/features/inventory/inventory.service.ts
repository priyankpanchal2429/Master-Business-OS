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
}

export interface StockMovement {
    id: string;
    item_id: string;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reason?: string;
    created_at: string;
}

// Helper to map _id to id
const mapItem = (item: { _id: string } & Partial<InventoryItem>): InventoryItem => ({ ...item, id: item._id } as InventoryItem);

export const getInventoryItems = async () => {
    const response = await api.get('/inventory/items');
    // Backend returns { success: true, data: [...] }
    return response.data.data.map(mapItem);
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

