import { QuotationCatalogItemType, QuotationGstRate } from '../../models/QuotationCatalogItem';
import { IQuotationLineItem } from '../../models/Quotation';

export const ALLOWED_QUOTATION_GST_RATES: readonly QuotationGstRate[] = [5, 18] as const;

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

export function normalizeItemType(itemType: unknown): QuotationCatalogItemType {
    return itemType === 'accessory' ? 'accessory' : 'machine';
}

export function sanitizeQuotationLineItem(raw: Partial<IQuotationLineItem>): IQuotationLineItem {
    const qty = Math.max(1, Number(raw.qty) || 1);
    const unitPrice = Math.max(0, Number(raw.unit_price) || 0);

    return {
        catalog_item_id: raw.catalog_item_id ? String(raw.catalog_item_id).trim() : undefined,
        item_type: normalizeItemType(raw.item_type),
        machine_category: typeof raw.machine_category === 'string' && raw.machine_category.trim()
            ? raw.machine_category.trim()
            : 'General',
        name: typeof raw.name === 'string' ? raw.name.trim() : '',
        model_number: typeof raw.model_number === 'string' ? raw.model_number.trim() : '',
        description: typeof raw.description === 'string' ? raw.description.trim() : '',
        motor_need: typeof raw.motor_need === 'string' ? raw.motor_need.trim() : '',
        capacity_cattle: typeof raw.capacity_cattle === 'string' ? raw.capacity_cattle.trim() : '',
        capacity_poultry: typeof raw.capacity_poultry === 'string' ? raw.capacity_poultry.trim() : '',
        grinder_nets_included:
            typeof raw.grinder_nets_included === 'string' ? raw.grinder_nets_included.trim() : '',
        qty: round2(qty),
        unit_price: round2(unitPrice),
        gst_rate: normalizeGstRate(raw.gst_rate),
    };
}

/**
 * Calculates subtotal, 5% & 18% GST totals, and final grand total.
 * Any discount reduces taxable value proportionally across 5% and 18% slabs before GST.
 */
export function calculateQuotationTotals(
    items: Array<Pick<IQuotationLineItem, 'qty' | 'unit_price' | 'gst_rate'>>,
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
