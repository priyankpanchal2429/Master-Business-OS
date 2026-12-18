import { describe, it, expect } from 'vitest';
import { FloorOrder } from '../floorOrder.service';
import {
    buildFloorOrderSnapshotMap,
    buildSeenVersionsForOrders,
    detectNewFloorOrders,
    formatFloorOrderAlertMessage,
    getUnreadFloorOrders
} from '../useFloorOrderNotifications';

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
    requested_by: 'floor-team',
    ordered_at: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides
});

describe('detectNewFloorOrders', () => {
    it('returns empty array when no orders exist or snapshot matches previous IDs', () => {
        expect(detectNewFloorOrders(new Set(['ord-1']), [])).toEqual([]);

        const existing = [makeOrder({ _id: 'ord-1' }), makeOrder({ _id: 'ord-2' })];
        expect(detectNewFloorOrders(new Set(['ord-1', 'ord-2']), existing)).toEqual([]);
    });

    it('returns only orders whose IDs were not in the previous snapshot', () => {
        const previous = new Set(['ord-1', 'ord-2']);
        const latest = [
            makeOrder({ _id: 'ord-1' }),
            makeOrder({ _id: 'ord-3', item_name: 'V-Belt B42' }),
            makeOrder({ _id: 'ord-4', item_name: 'Oil Seal 35mm' })
        ];

        const detected = detectNewFloorOrders(previous, latest);
        expect(detected.map(order => order._id)).toEqual(['ord-3', 'ord-4']);
    });

    it('detects quantity increases on existing consolidated pending orders', () => {
        const initial = [
            makeOrder({ _id: 'ord-1', quantity: 2 }),
            makeOrder({ _id: 'ord-2', quantity: 4 })
        ];
        const snapshot = buildFloorOrderSnapshotMap(initial);

        const afterReorder = [
            makeOrder({ _id: 'ord-1', quantity: 5, updatedAt: '2026-12-05T10:00:00.000Z' }),
            makeOrder({ _id: 'ord-2', quantity: 4 })
        ];

        const detected = detectNewFloorOrders(snapshot, afterReorder);
        expect(detected.map(order => order._id)).toEqual(['ord-1']);
    });

    it('ignores malformed orders without an _id', () => {
        const latest = [makeOrder({ _id: '' }), makeOrder({ _id: 'ord-5' })];
        const detected = detectNewFloorOrders(new Set(), latest);
        expect(detected.map(order => order._id)).toEqual(['ord-5']);
    });
});

describe('seen / unread tracking', () => {
    it('marks viewed pending orders as read and re-flags them only if quantity changes', () => {
        const orders = [
            makeOrder({ _id: 'ord-1', quantity: 2 }),
            makeOrder({ _id: 'ord-2', quantity: 3 })
        ];

        // Initially unseen
        expect(getUnreadFloorOrders(orders, {}).map(o => o._id)).toEqual(['ord-1', 'ord-2']);

        // User views notifications -> badge clears to 0
        const seenMap = buildSeenVersionsForOrders(orders);
        expect(getUnreadFloorOrders(orders, seenMap)).toEqual([]);

        // Another order quantity is bumped on an already-pending order -> becomes unread again
        const updatedOrders = [
            makeOrder({ _id: 'ord-1', quantity: 6, updatedAt: '2026-12-05T11:00:00.000Z' }),
            makeOrder({ _id: 'ord-2', quantity: 3 })
        ];
        expect(getUnreadFloorOrders(updatedOrders, seenMap).map(o => o._id)).toEqual(['ord-1']);
    });
});

describe('formatFloorOrderAlertMessage', () => {
    it('formats a single new floor order with quantity and requester (no vendor)', () => {
        const message = formatFloorOrderAlertMessage([
            makeOrder({
                item_name: 'Heavy Chuck 250mm',
                quantity: 2,
                vendor_name: 'Mehta Tools',
                requested_by: 'Ramesh'
            })
        ]);

        expect(message.title).toBe('New Floor Order Placed');
        expect(message.body).toBe('Heavy Chuck 250mm (Qty 2) · By Ramesh');
    });

    it('falls back to Unknown when requester is empty or company email on single order', () => {
        const message = formatFloorOrderAlertMessage([
            makeOrder({
                item_name: 'Cutting Oil 5L',
                quantity: 3,
                vendor_name: '',
                requested_by: 'company@rajesh.in'
            })
        ]);

        expect(message.title).toBe('New Floor Order Placed');
        expect(message.body).toBe('Cutting Oil 5L (Qty 3) · By Unknown');
    });

    it('summarizes multiple newly placed orders concisely', () => {
        const message = formatFloorOrderAlertMessage([
            makeOrder({ _id: '1', item_name: 'Bearing UCP 208', quantity: 4 }),
            makeOrder({ _id: '2', item_name: 'V-Belt B42', quantity: 6 }),
            makeOrder({ _id: '3', item_name: 'Grease Cartridge', quantity: 2 })
        ]);

        expect(message.title).toBe('3 New Floor Orders Placed');
        expect(message.body).toBe('Bearing UCP 208, V-Belt B42 +1 more (Total Qty 12) · By floor-team');
    });

    it('returns safe default copy when given an empty list', () => {
        expect(formatFloorOrderAlertMessage([])).toEqual({
            title: 'Floor Order Update',
            body: 'New floor order activity detected.'
        });
    });
});
