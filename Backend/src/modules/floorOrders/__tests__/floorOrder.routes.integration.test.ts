import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import {
    FloorOrderService,
    buildConsolidationKey,
    matchesNormalizedQuery,
    mergeOrderNotes,
    normalizeSearchText
} from '../floorOrder.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';

describe('Floor Order Normalized Search Helpers', () => {
    it('strips spaces and punctuation in normalizeSearchText', () => {
        expect(normalizeSearchText('UCP 208')).toBe('ucp208');
        expect(normalizeSearchText('UCP-208 / SKF')).toBe('ucp208skf');
    });

    it('matches compact queries against spaced model numbers and multi-token vendor queries', () => {
        const bearing = {
            name: 'Pillow Block Bearing',
            sku: 'BRG-208',
            model_number: 'UCP 208',
            size: '40mm',
            category: 'Bearings',
            vendor_name: 'SKF Agencies'
        };

        expect(matchesNormalizedQuery(bearing, 'UCP208')).toBe(true);
        expect(matchesNormalizedQuery(bearing, 'ucp 208')).toBe(true);
        expect(matchesNormalizedQuery(bearing, 'SKF UCP208')).toBe(true);
        expect(matchesNormalizedQuery(bearing, '6205')).toBe(false);
    });

    it('merges distinct semicolon-delimited notes and builds consistent consolidation keys', () => {
        expect(mergeOrderNotes('Lathe #1', 'Lathe #2; lathe #1')).toBe('Lathe #1; Lathe #2');
        expect(mergeOrderNotes('', 'Urgent')).toBe('Urgent');

        expect(
            buildConsolidationKey({
                inventory_item_id: 'abc123',
                item_name: 'Bearing',
                vendor_name: 'SKF Agencies'
            })
        ).toBe('cat::abc123::skf agencies');

        expect(
            buildConsolidationKey({
                inventory_item_id: null,
                item_name: 'Custom Seal',
                model_number: 'S-20',
                vendor_name: ''
            })
        ).toBe('custom::customseal::s20::unassigned vendor');
    });
});

describe('Floor Order Routes (Integration via app.ts)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(User, 'findById').mockReturnValue({
            select: vi.fn().mockResolvedValue({
                _id: DEFAULT_TEST_USER.id,
                email: DEFAULT_TEST_USER.email,
                status: 'ACTIVE',
                deleted_at: null
            })
        } as any);
    });

    it('rejects unauthenticated access to GET /api/floor-orders', async () => {
        const res = await request(app).get('/api/floor-orders');
        expect(res.status).toBe(401);
    });

    it('GET /api/floor-orders/catalog searches inventory with query', async () => {
        const mockCatalog = [
            {
                _id: '678400000000000000000001',
                name: 'Pillow Block Bearing',
                sku: 'BRG-208',
                model_number: 'UCP 208',
                size: '40mm',
                vendor_name: 'SKF Agencies',
                current_stock: 4
            }
        ];

        const spy = vi.spyOn(FloorOrderService, 'searchCatalog').mockResolvedValue(mockCatalog as any);

        const res = await request(app)
            .get('/api/floor-orders/catalog?q=UCP208')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(spy).toHaveBeenCalledWith('UCP208', 40);
        expect(res.body.data[0].model_number).toBe('UCP 208');
    });

    it('GET /api/floor-orders/catalog passes compact=true when compact=1 is set', async () => {
        const spy = vi
            .spyOn(FloorOrderService, 'searchCatalog')
            .mockResolvedValue([{ _id: '1', name: 'Bolt', image_url: '', has_inline_image: true }] as any);

        const res = await request(app)
            .get('/api/floor-orders/catalog?q=&limit=1000&compact=1')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(spy).toHaveBeenCalledWith('', 1000, true);
        expect(res.body.data[0].has_inline_image).toBe(true);
    });

    it('GET /api/floor-orders/frequent returns most frequently ordered catalog items', async () => {
        const mockFrequent = [
            {
                _id: '678400000000000000000001',
                name: 'Pillow Block Bearing',
                model_number: 'UCP 208',
                vendor_name: 'SKF Agencies'
            }
        ];

        const spy = vi
            .spyOn(FloorOrderService, 'getFrequentCatalogItems')
            .mockResolvedValue(mockFrequent as any);

        const res = await request(app)
            .get('/api/floor-orders/frequent?limit=8')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(spy).toHaveBeenCalledWith(8);
        expect(res.body.data).toHaveLength(1);
    });

    it('GET /api/floor-orders/frequent passes compact=true when compact=1 is set', async () => {
        const spy = vi
            .spyOn(FloorOrderService, 'getFrequentCatalogItems')
            .mockResolvedValue([{ _id: '1', name: 'Bearing', image_url: '', has_inline_image: true }] as any);

        const res = await request(app)
            .get('/api/floor-orders/frequent?limit=10&compact=1')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(spy).toHaveBeenCalledWith(10, true);
    });

    it('GET /api/floor-orders returns persisted floor orders', async () => {
        const mockOrders = [
            {
                _id: '678400000000000000000010',
                item_name: 'Pillow Block Bearing',
                model_number: 'UCP 208',
                vendor_name: 'SKF Agencies',
                quantity: 6,
                status: 'PENDING'
            }
        ];

        vi.spyOn(FloorOrderService, 'listOrders').mockResolvedValue(mockOrders as any);

        const res = await request(app)
            .get('/api/floor-orders')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].quantity).toBe(6);
    });

    it('POST /api/floor-orders/batch creates orders and returns 201', async () => {
        const created = [
            {
                _id: '678400000000000000000011',
                item_name: 'Pillow Block Bearing',
                model_number: 'UCP 208',
                vendor_name: 'SKF Agencies',
                quantity: 4,
                status: 'PENDING'
            }
        ];

        vi.spyOn(FloorOrderService, 'createBatch').mockResolvedValue(created as any);

        const res = await request(app)
            .post('/api/floor-orders/batch')
            .set(createTestAuthHeader())
            .send({
                items: [
                    {
                        inventory_item_id: '678400000000000000000001',
                        item_name: 'Pillow Block Bearing',
                        model_number: 'UCP 208',
                        vendor_name: 'SKF Agencies',
                        quantity: 4
                    }
                ]
            });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
    });

    it('PATCH /api/floor-orders/:id updates quantity and vendor', async () => {
        const updated = {
            _id: '678400000000000000000011',
            item_name: 'Pillow Block Bearing',
            vendor_name: 'NBC Distributors',
            quantity: 10,
            status: 'PENDING'
        };

        vi.spyOn(FloorOrderService, 'updateOrder').mockResolvedValue(updated as any);

        const res = await request(app)
            .patch('/api/floor-orders/678400000000000000000011')
            .set(createTestAuthHeader())
            .send({ quantity: 10, vendor_name: 'NBC Distributors' });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.quantity).toBe(10);
        expect(res.body.data.vendor_name).toBe('NBC Distributors');
    });

    it('PATCH /api/floor-orders/vendor-ordered bulk marks vendor orders as ORDERED', async () => {
        vi.spyOn(FloorOrderService, 'markVendorOrdered').mockResolvedValue({ modifiedCount: 3 });

        const res = await request(app)
            .patch('/api/floor-orders/vendor-ordered')
            .set(createTestAuthHeader())
            .send({ vendor_name: 'SKF Agencies' });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.modifiedCount).toBe(3);
    });

    it('DELETE /api/floor-orders/:id removes an order line', async () => {
        vi.spyOn(FloorOrderService, 'deleteOrder').mockResolvedValue(true);

        const res = await request(app)
            .delete('/api/floor-orders/678400000000000000000011')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('POST /api/floor-orders/bulk-delete deletes multiple floor orders and rejects empty list', async () => {
        const badRes = await request(app)
            .post('/api/floor-orders/bulk-delete')
            .set(createTestAuthHeader())
            .send({ ids: [] });
        expect(badRes.status).toBe(400);

        const spy = vi
            .spyOn(FloorOrderService, 'deleteBatch')
            .mockResolvedValue({ deletedCount: 2 });

        const res = await request(app)
            .post('/api/floor-orders/bulk-delete')
            .set(createTestAuthHeader())
            .send({
                ids: ['678400000000000000000011', '678400000000000000000012']
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.deletedCount).toBe(2);
        expect(spy).toHaveBeenCalledWith([
            '678400000000000000000011',
            '678400000000000000000012'
        ]);
    });

    it('PATCH /api/floor-orders/complete marks orders completed with received qty and notes', async () => {
        const badRes = await request(app)
            .patch('/api/floor-orders/complete')
            .set(createTestAuthHeader())
            .send({ items: [] });
        expect(badRes.status).toBe(400);

        const completedDoc = {
            _id: '678400000000000000000011',
            item_name: 'Pillow Block Bearing',
            vendor_name: 'SKF Agencies',
            quantity: 10,
            received_quantity: 8,
            completion_notes: 'Challan #412, 2 backordered',
            status: 'COMPLETED'
        };

        const spy = vi.spyOn(FloorOrderService, 'markCompletedBatch').mockResolvedValue({
            modifiedCount: 1,
            orders: [completedDoc as any]
        });

        const res = await request(app)
            .patch('/api/floor-orders/complete')
            .set(createTestAuthHeader())
            .send({
                items: [{ id: '678400000000000000000011', received_quantity: 8 }],
                completion_notes: 'Challan #412, 2 backordered'
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.modifiedCount).toBe(1);
        expect(res.body.data.orders[0].status).toBe('COMPLETED');
        expect(res.body.data.orders[0].received_quantity).toBe(8);
        expect(spy).toHaveBeenCalledWith(
            [{ id: '678400000000000000000011', received_quantity: 8 }],
            expect.any(String),
            'Challan #412, 2 backordered'
        );
    });

    it('GET /api/floor-orders?status=COMPLETED requests completed history', async () => {
        const spy = vi.spyOn(FloorOrderService, 'listOrders').mockResolvedValue([]);

        const res = await request(app)
            .get('/api/floor-orders?status=COMPLETED')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(spy).toHaveBeenCalledWith({ status: 'COMPLETED', vendor: undefined });
    });
});
