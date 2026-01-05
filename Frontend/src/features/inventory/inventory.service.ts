import api from '../../services/api';

export interface InventoryItem {
    id: string;
    sku: string;
    name: string;
    current_stock: number;
    reorder_level: number;
    unit_price: number;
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
    const response = await api.get('/inventory');
    return response.data;
};

export const getInventoryItemById = async (id: string) => {
    const response = await api.get(`/inventory/${id}`);
    return response.data;
};

export const createMovement = async (itemId: string, type: 'IN' | 'OUT' | 'ADJUSTMENT', quantity: number, reason?: string) => {
    const response = await api.post(`/inventory/${itemId}/movement`, { type, quantity, reason });
    return response.data;
};
