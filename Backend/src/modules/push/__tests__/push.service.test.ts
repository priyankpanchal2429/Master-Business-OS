import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import { formatFloorOrderPushPayload } from '../push.service';

describe('Push Notification Payload Formatting & Route Guard', () => {
    it('formats a single floor order push notification without vendor name', () => {
        const payload = formatFloorOrderPushPayload(
            [
                {
                    item_name: 'NBC UCP 218',
                    quantity: 3,
                    requested_by: 'Ramesh',
                },
            ],
            4
        );

        expect(payload.title).toBe('New Floor Order Placed');
        expect(payload.body).toBe('NBC UCP 218 (Qty 3) · By Ramesh');
        expect(payload.url).toBe('/inventory?tab=floor_orders');
        expect(payload.unreadCount).toBe(4);
        expect(payload.tag).toContain('floor-order-alert-');
    });

    it('summarizes multiple floor orders with total quantity, overflow count, and requester', () => {
        const payload = formatFloorOrderPushPayload([
            {
                item_name: 'UCP 207',
                quantity: 2,
                requested_by: 'Ramesh',
            },
            {
                item_name: 'V-Belt B42',
                quantity: 5,
                requested_by: 'Ramesh',
            },
            {
                item_name: 'Sleeve H2310',
                quantity: 4,
                requested_by: 'Ramesh',
            },
        ]);

        expect(payload.title).toBe('3 New Floor Orders Placed');
        expect(payload.body).toBe('UCP 207, V-Belt B42 +1 more (Total Qty 11) · By Ramesh');
    });

    it('formats blank or company-email requester as Unknown on single push order', () => {
        const payload = formatFloorOrderPushPayload([
            {
                item_name: 'Cutting Oil 5L',
                quantity: 2,
                requested_by: 'company@rajesh.in',
            },
        ]);

        expect(payload.body).toBe('Cutting Oil 5L (Qty 2) · By Unknown');
    });

    it('protects push subscription endpoints with auth middleware', async () => {
        const res = await request(app).get('/api/push/vapid-public-key');
        expect(res.status).toBe(401);
    });
});
