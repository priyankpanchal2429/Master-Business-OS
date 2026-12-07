import { InventoryItem } from './inventory.service';

export const parseNumericField = (value: unknown, fallback: number): number => {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? fallback : parsed;
};

/**
 * Combines legacy Size / Dimensions text into Description without duplicating it.
 */
export const mergeSizeIntoDescription = (
    description?: string | null,
    size?: string | null
): string => {
    const cleanDesc = (description || '').trim();
    const cleanSize = (size || '').trim();
    if (!cleanSize || cleanSize === '-') return cleanDesc;
    if (!cleanDesc) return cleanSize;
    if (cleanDesc.toLowerCase().includes(cleanSize.toLowerCase())) return cleanDesc;
    return `${cleanDesc}\n${cleanSize}`;
};

export const buildSubmitPayload = (
    formData: Partial<InventoryItem>,
    options?: { omitImageUrl?: boolean }
): Partial<InventoryItem> => {
    const payload: Partial<InventoryItem> = {
        name: formData.name?.trim() || '',
        category: formData.category?.trim() || '',
        description: mergeSizeIntoDescription(formData.description, formData.size),
        unit_price: parseNumericField(formData.unit_price, 0),
        reorder_level: parseNumericField(formData.reorder_level, 5),
        size: '',
        model_number: formData.model_number?.trim() || '',
        hsn_code: formData.hsn_code?.trim() || '',
        in_use: formData.in_use ?? '',
        gst_rate: parseNumericField(formData.gst_rate, 18),
        margin_rate: parseNumericField(formData.margin_rate, 20),
    };

    if (!options?.omitImageUrl) {
        payload.image_url = formData.image_url?.trim() || '';
    }

    if (formData.vendor_id) {
        payload.vendor_id = formData.vendor_id;
        payload.vendor_name = formData.vendor_name || '';
    }

    return payload;
};
