import { describe, it, expect } from 'vitest';
import {
    FloorOrder,
    buildVendorWhatsAppOrderMessage,
    buildVendorWhatsAppOrderUrl,
    collectFloorVendorOptions,
    formatFloorOrderTimestamp,
    formatItemSpec,
    formatModelAndSize,
    getEffectiveReceivedQty,
    groupFloorOrdersByVendor,
    groupHistoryOrdersByVendor,
    groupVendorOrdersByArrivalDate,
    matchesNormalizedQuery,
    normalizeSearchText,
    normalizeVendorName
} from '../floorOrder.service';
import {
    buildPurchaseOrderPdfFilename,
    buildVendorPurchaseOrderDoc,
    buildVendorWhatsAppUrl,
    normalizeIndianPhoneForWhatsApp
} from '../purchaseOrderPdf';
import {
    extractActiveEmployeeNames,
    resolveFallbackRequesterName,
    sanitizeRequesterLabel
} from '../floorOrderRequester';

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

        const bearing = {
            name: 'Pillow Block Bearing',
            sku: 'BRG-208',
            model_number: 'UCP 208',
            size: '40mm',
            category: 'Bearings',
            vendor_name: 'SKF Agencies',
            description: 'Heavy duty pedestal block'
        };
        expect(matchesNormalizedQuery(bearing, 'UCP208')).toBe(true);
        expect(matchesNormalizedQuery(bearing, 'SKF pedestal')).toBe(true);
        expect(matchesNormalizedQuery(bearing, '6205')).toBe(false);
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
                sku: `SKU-INV-2026-000${idx}`,
                quantity: 2
            })
        );

        const { doc, summary } = buildVendorPurchaseOrderDoc('SKF Agencies', orders, sampleDate);
        expect(summary.filename).toBe('PO_SKF_Agencies_2026-11-30.pdf');
        expect(summary.itemCount).toBe(30);
        expect(summary.totalQty).toBe(60);
        expect(summary.pageCount).toBeGreaterThanOrEqual(2);
        expect(doc.getNumberOfPages()).toBe(summary.pageCount);

        const rawPdf = doc.output();
        expect(rawPdf).not.toContain('SKU-INV-2026-');
        expect(rawPdf).toContain('UCP 200');
    });

    it('normalizes 10-digit Indian phone numbers and builds WhatsApp share URL', () => {
        expect(normalizeIndianPhoneForWhatsApp('98765-43210')).toBe('919876543210');
        expect(normalizeIndianPhoneForWhatsApp('09876543210')).toBe('919876543210');
        expect(normalizeIndianPhoneForWhatsApp('+91 98765 43210')).toBe('919876543210');

        const urlWithPhone = buildVendorWhatsAppUrl('SKF Agencies', [makeOrder({ quantity: 5 })], '9876543210');
        expect(urlWithPhone.startsWith('https://wa.me/919876543210?text=')).toBe(true);
        expect(decodeURIComponent(urlWithPhone)).toContain('SKF Agencies');
        expect(decodeURIComponent(urlWithPhone)).toContain('Total Qty: 5');

        const urlWithoutPhone = buildVendorWhatsAppUrl('SKF Agencies', [makeOrder({ quantity: 2 })], '');
        expect(urlWithoutPhone.startsWith('https://wa.me/?text=')).toBe(true);
    });

    it('ranks PENDING -> ORDERED -> COMPLETED and computes received quantities', () => {
        const groups = groupFloorOrdersByVendor([
            makeOrder({ _id: 'c1', vendor_name: 'SKF Agencies', status: 'COMPLETED', quantity: 5, received_quantity: 4 }),
            makeOrder({ _id: 'o1', vendor_name: 'SKF Agencies', status: 'ORDERED', quantity: 3 }),
            makeOrder({ _id: 'p1', vendor_name: 'SKF Agencies', status: 'PENDING', quantity: 2 })
        ]);

        expect(groups).toHaveLength(1);
        expect(groups[0].orders.map(o => o._id)).toEqual(['p1', 'o1', 'c1']);
        expect(groups[0].pendingCount).toBe(1);
        expect(groups[0].orderedCount).toBe(1);
        expect(groups[0].completedCount).toBe(1);

        expect(getEffectiveReceivedQty(makeOrder({ quantity: 5, received_quantity: 4 }))).toBe(4);
        expect(getEffectiveReceivedQty(makeOrder({ quantity: 5, received_quantity: null }))).toBe(5);
        expect(formatFloorOrderTimestamp(null)).toBe('—');
    });

    it('deduplicates and sorts valid vendor options cleanly', () => {
        expect(
            collectFloorVendorOptions([
                'Swastik Steel',
                'patel bearing corporation',
                'Unassigned Vendor',
                '',
                null,
                '-',
                'Patel Bearing Corporation',
                'Rajendra Pulley'
            ])
        ).toEqual(['patel bearing corporation', 'Rajendra Pulley', 'Swastik Steel']);
    });

    it('formats clean organized WhatsApp floor order message and builds chat url', () => {
        const msg = buildVendorWhatsAppOrderMessage(
            'Patel Bearing Corporation',
            [
                makeOrder({
                    _id: 'o1',
                    item_name: 'Pillow Block Bearing',
                    model_number: 'UCP 208',
                    size: '40mm',
                    quantity: 5,
                    notes: 'Urgent',
                }),
                makeOrder({
                    _id: 'o2',
                    item_name: 'UCP 210',
                    model_number: 'UCP 210',
                    size: '',
                    quantity: 4,
                    notes: '',
                }),
            ],
            new Date(2026, 11, 14),
        );

        expect(msg).toBe(
            [
                '*RAJESH ENGINEERING*',
                'Floor Requirement · 14-Dec-2026',
                '*Vendor:* Patel Bearing Corporation',
                '',
                '1. *Pillow Block Bearing*',
                '   Model/Size: UCP 208 / 40mm',
                '   Qty: *5*',
                '   Note: Urgent',
                '',
                '2. *UCP 210*',
                '   Qty: *4*',
                '',
                '*Total:* 2 items · Total Qty: *9*',
                'Please confirm stock & dispatch.',
            ].join('\n'),
        );

        const waUrl = buildVendorWhatsAppOrderUrl(
            'Patel Bearing Corporation',
            [makeOrder({ quantity: 5 })],
            '98251 44012',
            new Date(2026, 11, 14),
        );
        expect(waUrl.startsWith('https://wa.me/919825144012?text=')).toBe(true);
    });

    it('collapses extra whitespace and merges vendor groups case-insensitively using canonical casing', () => {
        expect(normalizeVendorName('  Patel   Bearing   Corporation  ')).toBe(
            'Patel Bearing Corporation',
        );

        const groups = groupFloorOrdersByVendor(
            [
                makeOrder({
                    _id: 'o1',
                    vendor_name: 'patel  bearing corporation',
                    quantity: 2,
                    status: 'PENDING',
                }),
                makeOrder({
                    _id: 'o2',
                    vendor_name: 'PATEL BEARING CORPORATION',
                    quantity: 3,
                    status: 'PENDING',
                }),
            ],
            ['Patel Bearing Corporation'],
        );

        expect(groups).toHaveLength(1);
        expect(groups[0].vendorName).toBe('Patel Bearing Corporation');
        expect(groups[0].totalQty).toBe(5);
        expect(groups[0].orders.map(o => o._id)).toHaveLength(2);
    });

    it('groups completed floor order history by vendor ordered by latest arrival first', () => {
        const groups = groupHistoryOrdersByVendor(
            [
                makeOrder({
                    _id: 'h1',
                    vendor_name: 'Swastik Steel',
                    quantity: 10,
                    received_quantity: 10,
                    status: 'COMPLETED',
                    completed_at: '2026-12-10T10:00:00.000Z',
                }),
                makeOrder({
                    _id: 'h2',
                    vendor_name: 'patel bearing corporation',
                    quantity: 5,
                    received_quantity: 4,
                    status: 'COMPLETED',
                    completed_at: '2026-12-14T15:00:00.000Z',
                }),
                makeOrder({
                    _id: 'h3',
                    vendor_name: 'Patel Bearing Corporation',
                    quantity: 3,
                    received_quantity: 3,
                    status: 'COMPLETED',
                    completed_at: '2026-12-12T08:00:00.000Z',
                }),
            ],
            ['Patel Bearing Corporation', 'Swastik Steel'],
        );

        expect(groups.map(g => g.vendorName)).toEqual([
            'Patel Bearing Corporation',
            'Swastik Steel',
        ]);
        expect(groups[0].receivedQtyTotal).toBe(7);
        expect(groups[0].orders.map(o => o._id)).toEqual(['h2', 'h3']);
    });

    it('groups a vendor completed orders into newest-first IST arrival date batches', () => {
        const batches = groupVendorOrdersByArrivalDate([
            makeOrder({
                _id: 'b1',
                status: 'COMPLETED',
                completed_at: '2026-12-14T10:00:00.000Z',
                completed_by: 'Priyank',
            }),
            makeOrder({
                _id: 'b2',
                status: 'COMPLETED',
                completed_at: '2026-12-15T10:00:00.000Z',
                completed_by: 'Ramesh',
            }),
            makeOrder({
                _id: 'b3',
                status: 'COMPLETED',
                completed_at: '2026-12-14T14:00:00.000Z',
                completed_by: 'Priyank',
            }),
        ]);

        expect(batches).toHaveLength(2);
        expect(batches[0].dateLabel).toBe('15 Dec 2026');
        expect(batches[0].receivedByLabel).toBe('Received by Ramesh');
        expect(batches[0].orders.map(o => o._id)).toEqual(['b2']);
        expect(batches[1].dateLabel).toBe('14 Dec 2026');
        expect(batches[1].receivedByLabel).toBe('Received by Priyank');
        expect(batches[1].orders.map(o => o._id)).toEqual(['b3', 'b1']);
    });

    it('extracts sorted unique active employee names and resolves requester fallbacks cleanly', () => {
        const names = extractActiveEmployeeNames([
            { first_name: 'Ramesh', last_name: 'Patel', status: 'ACTIVE' },
            { first_name: 'ramesh', last_name: 'patel', status: 'ACTIVE' },
            { first_name: 'Suresh', last_name: 'Kumar', status: 'RESIGNED' },
            { name: 'Arjun', status: 'ACTIVE' },
            { first_name: 'Deleted', last_name: 'User', status: 'ACTIVE', deleted_at: '2026-01-01' }
        ]);
        expect(names).toEqual(['Arjun', 'Ramesh Patel']);
        expect(resolveFallbackRequesterName('  Mahesh ')).toBe('Mahesh');
        expect(resolveFallbackRequesterName('admin@test.com')).toBe('Unknown');
        expect(resolveFallbackRequesterName('')).toBe('Unknown');
        expect(sanitizeRequesterLabel('priyank@company.in')).toBe('Unknown');
    });
});
