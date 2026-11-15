/**
 * Machine Fleet & Model BOM Type Definitions
 * Single source of truth for Machine and Model domain entities.
 */

export interface IMachine {
    _id: string;
    name: string;
    description?: string;
    sort_order?: number;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface IInventoryPartRef {
    _id: string;
    sku?: string;
    name: string;
    description?: string;
    current_stock?: number;
    unit_price?: number;
    image_url?: string;
    category?: string;
    in_use?: string;
    min_stock_level?: number;
    unit?: string;
}

export interface IBOMPart {
    part_id: string | IInventoryPartRef;
    quantity_required: number;
    manual_price?: number;
    manual_size?: string;
    notes?: string;
}

export interface IMachineModel {
    _id: string;
    machine_id: string;
    model_number: string;
    description?: string;
    parts?: IBOMPart[];
    sort_order?: number;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface UpdatedModelInfo {
    id: string;
    count: number;
}
