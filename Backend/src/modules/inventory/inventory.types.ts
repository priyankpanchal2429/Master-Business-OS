export interface InventoryItem {
    id: string;
    sku: string;
    name: string;
    description?: string;
    current_stock: number;
    unit_price: string; // Decimal from DB
    reorder_level: number;
    image_url?: string;
    category?: string;
    vendor_id?: string;
    vendor_name?: string;
    hsn_code?: string;
    in_use?: string;
    size?: string;
    model_number?: string;
    gst_rate?: number;
    margin_rate?: number;
    created_at: Date;
    updated_at: Date;
    deleted_at?: Date | null;
}

export interface InventoryMovement {
    id: string;
    item_id: string;
    transaction_type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reference_id?: string;
    notes?: string;
    created_at: Date;
}

export interface CreateItemDTO {
    sku?: string;
    name: string;
    description?: string;
    unit_price: number;
    reorder_level?: number;
    image_url?: string;
    category?: string;
    vendor_id?: string;
    vendor_name?: string;
    hsn_code?: string;
    in_use?: string;
    size?: string;
    model_number?: string;
    gst_rate?: number;
    margin_rate?: number;
}

export interface CreateMovementDTO {
    item_id: string;
    transaction_type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number; // Always positive from input, logic handles sign
    reference_id?: string;
    notes?: string;
}

export interface UpdateItemDTO {
    name?: string;
    description?: string;
    unit_price?: number;
    reorder_level?: number;
    image_url?: string;
    category?: string;
    vendor_id?: string;
    vendor_name?: string;
    hsn_code?: string;
    in_use?: string;
    size?: string;
    model_number?: string;
    gst_rate?: number;
    margin_rate?: number;
}
