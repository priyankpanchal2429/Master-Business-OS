import api from '../../services/api';

export interface InventoryItem {
    id: string | number;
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
}

export interface StockMovement {
    id: string;
    item_id: string;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reason?: string;
    created_at: string;
}

export const getInventoryItems = async () => {
    const response = await api.get('/inventory/items');
    return response.data.data; // Backend returns { success: true, data: [...] }
};

export const getInventoryItemById = async (id: string) => {
    const response = await api.get(`/inventory/items/${id}`);
    return response.data.data;
};

export const createItem = async (data: Partial<InventoryItem>) => {
    const response = await api.post('/inventory/items', data);
    return response.data.data;
};

export const updateItem = async (id: string | number, data: Partial<InventoryItem>) => {
    const response = await api.put(`/inventory/items/${id}`, data);
    return response.data.data;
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
