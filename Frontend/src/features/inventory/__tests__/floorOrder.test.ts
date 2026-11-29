import { describe, it, expect } from 'vitest';
import {
    FloorOrder,
    formatItemSpec,
    formatModelAndSize,
    groupFloorOrdersByVendor,
    normalizeSearchText,
    normalizeVendorName
} from '../floorOrder.service';
import { buildPurchaseOrderPdfFilename, buildVendorPurchaseOrderDoc } from '../purchaseOrderPdf';

const makeOrder = (overrides: Partial<FloorOrder>): FloorOrder => ({
    _id: 'ord-1',
    inventory_item_id: 'item-1',
    item_name: 'Pillow Block Bearing',
    sku: 'BRG-208',
    model_number: 'UCP 208',
    size: '40mm',
    vendor_name: 'SKF Agencies',
    quantity: 5,
    notes: 'Lathe #2',
    status: 'PENDING',
    requested_by: 'manager@rew.in',
    ordered_at: null,
    createdAt: '2026-11-30T08:00:00.000Z',
    updatedAt: '2026-11-30T08:00:00.000Z',
    ...overrides
});

describe('floorOrder helpers & A4 PDF builder', () => {
    it('normalizes search queries across spaces and hyphens', () => {
        expect(normalizeSearchText('UCP 208')).toBe('ucp208');
        expect(normalizeSearchText('UCP-208')).toBe('ucp208');
    });

    it('falls back to Unassigned Vendor for blank vendor strings', () => {
        expect(normalizeVendorName('   ')).toBe('Unassigned Vendor');
        expect(normalizeVendorName('NBC Bearings')).toBe('NBC Bearings');
    });

    it('formats unique Item Model / Size / SKU specs cleanly', () => {
        expect(formatItemSpec({ model_number: 'UCP 208', size: '40mm', sku: 'UCP 208' })).toBe('UCP 208 / 40mm');
        expect(formatItemSpec({ model_number: '', size: '', sku: '-' })).toBe('-');
        expect(formatModelAndSize({ model_number: 'UCP 208', size: '40mm' })).toBe('UCP 208 / 40mm');
        expect(formatModelAndSize({ model_number: '', size: '-' })).toBe('-');
    });

    it('groups floor orders per vendor and sorts Unassigned Vendor last', () => {
        const groups = groupFloorOrdersByVendor([
            makeOrder({ _id: '1', vendor_name: '', quantity: 2, status: 'PENDING' }),
            makeOrder({ _id: '2', vendor_name: 'SKF Agencies', quantity: 4, status: 'PENDING' }),
            makeOrder({ _id: '3', vendor_name: 'SKF Agencies', quantity: 6, status: 'PENDING' }),
            makeOrder({ _id: '4', vendor_name: 'A-One Belts', quantity: 3, status: 'ORDERED' })
        ]);

        expect(groups.map(g => g.vendorName)).toEqual([
            'SKF Agencies',
            'A-One Belts',
            'Unassigned Vendor'
        ]);
        expect(groups[0].totalQty).toBe(10);
        expect(groups[0].pendingCount).toBe(2);
    });

    it('builds sanitized A4 Purchase Order filename and multi-page PDF without pricing', () => {
        const sampleDate = new Date('2026-11-30T10:00:00.000Z');
        expect(buildPurchaseOrderPdfFilename('SKF & Sons Pvt. Ltd.', sampleDate)).toBe(
            'PO_SKF_Sons_Pvt_Ltd_2026-11-30.pdf'
        );

        const orders = Array.from({ length: 30 }, (_, idx) =>
            makeOrder({
                _id: `ord-${idx}`,
                item_name: `Bearing Item #${idx + 1}`,
                model_number: `UCP ${200 + idx}`,
                quantity: 2
            })
        );

        const { doc, summary } = buildVendorPurchaseOrderDoc('SKF Agencies', orders, sampleDate);
        expect(summary.filename).toBe('PO_SKF_Agencies_2026-11-30.pdf');
        expect(summary.itemCount).toBe(30);
        expect(summary.totalQty).toBe(60);
        expect(summary.pageCount).toBeGreaterThanOrEqual(2);
        expect(doc.getNumberOfPages()).toBe(summary.pageCount);
    });
});
