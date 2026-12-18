export type QuotationCatalogItemType = 'machine' | 'accessory';
export type QuotationGstRate = 5 | 18;
export type QuotationStatus = 'draft' | 'sent' | 'approved';

export const QUOTATION_GST_RATES: readonly QuotationGstRate[] = [5, 18] as const;

export const GRINDER_NET_OPTIONS: readonly string[] = ['1 Set', '2 Set', '3 Set'] as const;

export const DEFAULT_QUOTATION_NOTE = 'Due to motor price changes, motor price is not included.';

export const DEFAULT_QUOTATION_TERMS =
    '1. Prices are ex-works Madhi, Gujarat.\n' +
    '2. GST extra as applicable (5% / 18%).\n' +
    '3. Delivery within 2-3 weeks from advance payment.';

export interface MachineSpecsFields {
    motor_need?: string;
    capacity_cattle?: string;
    capacity_poultry?: string;
    grinder_nets_included?: string;
}

export interface QuotationCatalogItem {
    _id: string;
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
    image_url?: string;
    gallery_images?: string[];
    motor_need?: string;
    capacity_cattle?: string;
    capacity_poultry?: string;
    grinder_nets_included?: string;
    unit_price: number;
    gst_rate: QuotationGstRate;
    sort_order?: number;
    isActive?: boolean;
}

export interface QuotationCatalogInput {
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
    image_url: string;
    gallery_images?: string[];
    motor_need: string;
    capacity_cattle: string;
    capacity_poultry: string;
    grinder_nets_included: string;
    unit_price: number;
    gst_rate: QuotationGstRate;
}

export interface QuotationLineItem {
    row_id?: string;
    catalog_item_id?: string;
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
    image_url?: string;
    gallery_images?: string[];
    motor_need?: string;
    capacity_cattle?: string;
    capacity_poultry?: string;
    grinder_nets_included?: string;
    qty: number;
    unit_price: number;
    gst_rate: QuotationGstRate;
}

export interface QuotationRecord {
    _id?: string;
    quote_no: string;
    date: string;
    valid_until: string;
    customer_name: string;
    customer_phone: string;
    customer_location: string;
    items: QuotationLineItem[];
    discount_amount: number;
    subtotal: number;
    gst_5_total: number;
    gst_18_total: number;
    total_gst: number;
    grand_total: number;
    notes: string;
    terms: string;
    status: QuotationStatus;
    createdAt?: string;
    updatedAt?: string;
}

export interface QuotationTotals {
    subtotal: number;
    discount_amount: number;
    taxable_subtotal: number;
    gst_5_total: number;
    gst_18_total: number;
    total_gst: number;
    grand_total: number;
}

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export function normalizeGstRate(rate: unknown): QuotationGstRate {
    return Number(rate) === 5 ? 5 : 18;
}

export function calculateQuotationTotals(
    items: Array<Pick<QuotationLineItem, 'qty' | 'unit_price' | 'gst_rate'>>,
    rawDiscount = 0
): QuotationTotals {
    let subtotal = 0;
    let base5 = 0;
    let base18 = 0;

    for (const item of items) {
        const qty = Math.max(0, Number(item.qty) || 0);
        const unitPrice = Math.max(0, Number(item.unit_price) || 0);
        const lineSubtotal = qty * unitPrice;
        subtotal += lineSubtotal;

        if (normalizeGstRate(item.gst_rate) === 5) {
            base5 += lineSubtotal;
        } else {
            base18 += lineSubtotal;
        }
    }

    const roundedSubtotal = round2(subtotal);
    const clampedDiscount = round2(Math.min(roundedSubtotal, Math.max(0, Number(rawDiscount) || 0)));
    const taxableSubtotal = round2(Math.max(0, roundedSubtotal - clampedDiscount));
    const discountRatio = roundedSubtotal > 0 ? taxableSubtotal / roundedSubtotal : 0;

    const gst5Total = round2(base5 * discountRatio * 0.05);
    const gst18Total = round2(base18 * discountRatio * 0.18);
    const totalGst = round2(gst5Total + gst18Total);
    const grandTotal = round2(taxableSubtotal + totalGst);

    return {
        subtotal: roundedSubtotal,
        discount_amount: clampedDiscount,
        taxable_subtotal: taxableSubtotal,
        gst_5_total: gst5Total,
        gst_18_total: gst18Total,
        total_gst: totalGst,
        grand_total: grandTotal,
    };
}

export { formatInr } from '../../utils/formatCurrency';

/**
 * Formats machine technical specs (Motor Need, Cattle/Poultry capacity, Grinder nets)
 * cleanly for UI cards and PDF line-item details.
 */
export function buildMachineSpecsLines(item: MachineSpecsFields): string[] {
    const lines: string[] = [];
    if (item.motor_need?.trim()) {
        lines.push(`Motor Need: ${item.motor_need.trim()}`);
    }
    const capacities: string[] = [];
    if (item.capacity_cattle?.trim()) {
        capacities.push(`Cattle Feed: ${item.capacity_cattle.trim()}`);
    }
    if (item.capacity_poultry?.trim()) {
        capacities.push(`Poultry Feed: ${item.capacity_poultry.trim()}`);
    }
    if (capacities.length > 0) {
        lines.push(`Capacity - ${capacities.join(' | ')}`);
    }
    if (item.grinder_nets_included?.trim()) {
        lines.push(`Grinder Net Included: ${item.grinder_nets_included.trim()}`);
    }
    return lines;
}

/** Canonical category display order for Quotation "All" views and pickers. */
export const QUOTATION_CATEGORY_PRIORITY: readonly string[] = [
    'Grinder',
    'Grinder Conveyor',
    'Mixer',
    'Mixer Conveyor',
    'Store Tank',
] as const;

export interface QuotationCatalogGroup {
    category: string;
    items: QuotationCatalogItem[];
}

/** Returns priority index (0..4) for canonical equipment categories, otherwise Infinity. */
export function getQuotationCategoryRank(category?: string): number {
    const normalized = (category || '').trim().toLowerCase();
    const index = QUOTATION_CATEGORY_PRIORITY.findIndex(
        entry => entry.toLowerCase() === normalized
    );
    return index >= 0 ? index : Number.MAX_SAFE_INTEGER;
}

/**
 * Extracts unique machine categories ordered by canonical machinery workflow priority
 * (Grinder -> Grinder Conveyor -> Mixer -> Mixer Conveyor -> Store Tank -> others alphabetically).
 */
export function sortMachineCategoriesForPicker(items: Pick<QuotationCatalogItem, 'machine_category'>[]): string[] {
    const seen = new Map<string, string>();
    for (const item of items) {
        const raw = (item.machine_category || '').trim() || 'General';
        const key = raw.toLowerCase();
        if (!seen.has(key)) {
            seen.set(key, raw);
        }
    }

    return Array.from(seen.values()).sort((a, b) => {
        const aRank = getQuotationCategoryRank(a);
        const bRank = getQuotationCategoryRank(b);
        if (aRank !== bRank) return aRank - bRank;
        return a.localeCompare(b);
    });
}

/**
 * Groups catalog items by category ordered by `QUOTATION_CATEGORY_PRIORITY` first,
 * followed by remaining categories sorted alphabetically.
 */
export function groupQuotationCatalogByCategory(
    items: QuotationCatalogItem[]
): QuotationCatalogGroup[] {
    const map = new Map<string, { category: string; items: QuotationCatalogItem[] }>();
    for (const item of items) {
        const raw = (item.machine_category || '').trim() || 'General';
        const key = raw.toLowerCase();
        const existing = map.get(key);
        if (existing) {
            existing.items.push(item);
        } else {
            const canonical = QUOTATION_CATEGORY_PRIORITY.find(c => c.toLowerCase() === key);
            map.set(key, { category: canonical || raw, items: [item] });
        }
    }

    return Array.from(map.values()).sort((a, b) => {
        const aRank = getQuotationCategoryRank(a.category);
        const bRank = getQuotationCategoryRank(b.category);
        if (aRank !== bRank) return aRank - bRank;
        return a.category.localeCompare(b.category);
    });
}

/**
 * Picks the "Grinder" category automatically on initial load if any Grinder exists,
 * otherwise returns "ALL".
 */
export function resolveInitialPhoneCategory(categories: string[]): string {
    const grinderCat = categories.find(cat => cat.toLowerCase() === 'grinder');
    return grinderCat || 'ALL';
}

/**
 * Strips lines from an item's freeform description that duplicate the default motor exclusion note,
 * so the note renders cleanly once inside the card's info banner.
 */
export function filterNonDuplicateDescription(description?: string): string {
    if (!description || !description.trim()) return '';
    return description
        .split(/\r?\n/)
        .filter(line => !/motor\s+price\s+(?:is\s+)?not\s+included/i.test(line))
        .join('\n')
        .trim();
}

/**
 * Splits a motor specification string (e.g., "3/5 HP 1440 RPM") into a prominent
 * primary power label and a smaller secondary RPM label for UI spec cards.
 */
export function splitMotorSpec(motorNeed?: string): { primary: string; secondary: string } {
    const cleaned = (motorNeed || '').trim();
    if (!cleaned) return { primary: '-', secondary: '' };

    const rpmMatch = cleaned.match(/^(.*?)\s+(\d+(?:\/\d+)?\s*rpm\b.*)$/i);
    if (rpmMatch && rpmMatch[1].trim()) {
        return {
            primary: rpmMatch[1].trim(),
            secondary: rpmMatch[2].trim(),
        };
    }

    return { primary: cleaned, secondary: '' };
}

/**
 * Separates a leading capacity figure from its unit suffix (e.g., "50 kg/hr" -> "50" + "kg/hr")
 * so cards can emphasize capacity numbers beside animal icons.
 */
export function splitCapacityMetric(value?: string): { numberPart: string; unitPart: string } {
    const cleaned = (value || '').trim();
    if (!cleaned || cleaned === '-') return { numberPart: '-', unitPart: '' };

    const match = cleaned.match(/^(\d[\d.,/\-\s]*)\s*(.*)$/);
    if (match && match[1].trim()) {
        return {
            numberPart: match[1].trim(),
            unitPart: match[2].trim(),
        };
    }

    return { numberPart: cleaned, unitPart: '' };
}

/**
 * Validates that a catalog item image URL is empty, an inline base64 data URI,
 * or a well-formed http(s) URL.
 */
export function isValidCatalogImageUrl(value?: string): boolean {
    const trimmed = (value || '').trim();
    if (!trimmed) return true;
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(trimmed)) return true;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

/** Returns true when the stored catalog image string is an external HTTP(S) URL. */
export function isExternalImageUrl(value?: string): boolean {
    const trimmed = (value || '').trim();
    if (!trimmed || trimmed.startsWith('data:')) return false;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

/**
 * Adds a catalog item to quote lines, or increments qty if an entry with the same catalog ID exists.
 */
export function appendCatalogItemToLines(
    items: QuotationLineItem[],
    catalogItem: QuotationCatalogItem
): QuotationLineItem[] {
    const existingIndex = items.findIndex(
        line => line.catalog_item_id && line.catalog_item_id === catalogItem._id
    );

    if (existingIndex >= 0) {
        const updated = [...items];
        updated[existingIndex] = {
            ...updated[existingIndex],
            qty: (Number(updated[existingIndex].qty) || 1) + 1,
        };
        return updated;
    }

    const rowId = `qrow-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newLine: QuotationLineItem = {
        row_id: rowId,
        catalog_item_id: catalogItem._id,
        item_type: catalogItem.item_type,
        machine_category: catalogItem.machine_category || 'General',
        name: catalogItem.name,
        model_number: catalogItem.model_number || '',
        description: catalogItem.description || '',
        image_url: catalogItem.image_url || '',
        motor_need: catalogItem.motor_need || '',
        capacity_cattle: catalogItem.capacity_cattle || '',
        capacity_poultry: catalogItem.capacity_poultry || '',
        grinder_nets_included: catalogItem.grinder_nets_included || '',
        qty: 1,
        unit_price: Number(catalogItem.unit_price) || 0,
        gst_rate: catalogItem.gst_rate === 5 ? 5 : 18,
    };

    return [...items, newLine];
}

export const MAX_CATALOG_GALLERY_IMAGES = 6;

/**
 * Returns the deduplicated ordered list of product photos (`image_url` followed by
 * any `gallery_images`) for detail view galleries and photo carousels.
 */
export function getCatalogItemImages(
    item: Pick<QuotationCatalogItem, 'image_url' | 'gallery_images'>
): string[] {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const candidate of [item.image_url, ...(item.gallery_images || [])]) {
        const clean = (candidate || '').trim();
        if (!clean || seen.has(clean)) continue;
        seen.add(clean);
        list.push(clean);
    }
    return list;
}
