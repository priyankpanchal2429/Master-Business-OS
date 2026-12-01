export type QuotationCatalogItemType = 'machine' | 'accessory';
export type QuotationGstRate = 5 | 18;
export type QuotationStatus = 'draft' | 'sent' | 'approved';

export const QUOTATION_GST_RATES: readonly QuotationGstRate[] = [5, 18] as const;

export const DEFAULT_QUOTATION_TERMS =
    '1. Prices are ex-works Madhi, Gujarat.\n' +
    '2. GST extra as applicable (5% / 18%).\n' +
    '3. Delivery within 2-3 weeks from advance payment.';

export interface QuotationCatalogItem {
    _id: string;
    item_type: QuotationCatalogItemType;
    machine_category: string;
    name: string;
    model_number: string;
    description: string;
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

export function formatInr(amount: number): string {
    return (Number(amount) || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
}
