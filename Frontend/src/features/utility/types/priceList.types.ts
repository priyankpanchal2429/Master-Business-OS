export interface QuotationRowItem {
    rowId: string;
    inventoryItemId?: string;
    name: string;
    size: string;
    model_number: string;
    qty: number;
    unit_price: number;
    gst_rate: number;
    margin_rate: number;
    isDirty?: boolean;
    isSaving?: boolean;
}

export interface MachineSection {
    id: string;
    machineType: string;
    modelNumber: string;
    items: QuotationRowItem[];
}

export interface RowMetrics {
    qty: number;
    purchasePrice: number;
    totalPrice: number;
    gstAmount: number;
    marginAmount: number;
    finalPrice: number;
}

export interface SectionSubtotal {
    totalQty: number;
    totalPurchase: number;
    totalGst: number;
    totalMargin: number;
    totalFinal: number;
}

export const calculateRowMetrics = (item: QuotationRowItem): RowMetrics => {
    const qty = Number(item.qty) || 1;
    const purchasePrice = Number(item.unit_price) || 0;
    const gstRate = Number(item.gst_rate) || 0;
    const marginRate = Number(item.margin_rate) || 0;

    const totalPrice = qty * purchasePrice;
    const marginAmount = totalPrice * (marginRate / 100);
    const gstAmount = totalPrice * (gstRate / 100);
    const finalPrice = totalPrice + marginAmount + gstAmount;

    return {
        qty,
        purchasePrice,
        totalPrice,
        gstAmount,
        marginAmount,
        finalPrice,
    };
};

export const calculateSectionSubtotal = (items: QuotationRowItem[]): SectionSubtotal => {
    let totalQty = 0;
    let totalPurchase = 0;
    let totalGst = 0;
    let totalMargin = 0;
    let totalFinal = 0;

    items.forEach(item => {
        const m = calculateRowMetrics(item);
        totalQty += m.qty;
        totalPurchase += m.totalPrice;
        totalGst += m.gstAmount;
        totalMargin += m.marginAmount;
        totalFinal += m.finalPrice;
    });

    return { totalQty, totalPurchase, totalGst, totalMargin, totalFinal };
};
