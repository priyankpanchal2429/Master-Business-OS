import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import { QuotationService } from '../quotation.service';
import {
    calculateQuotationTotals,
    normalizeGstRate,
    sanitizeQuotationLineItem,
} from '../quotation.calculator';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';

describe('Quotation Calculator Helpers', () => {
    it('normalizes GST strictly to 5% or 18%', () => {
        expect(normalizeGstRate(5)).toBe(5);
        expect(normalizeGstRate('5')).toBe(5);
        expect(normalizeGstRate(18)).toBe(18);
        expect(normalizeGstRate(12)).toBe(18);
        expect(normalizeGstRate(undefined)).toBe(18);
    });

    it('computes 5% and 18% GST split totals accurately without discount', () => {
        const totals = calculateQuotationTotals([
            { qty: 1, unit_price: 100000, gst_rate: 18 },
            { qty: 2, unit_price: 10000, gst_rate: 5 },
        ]);

        expect(totals).toEqual({
            subtotal: 120000,
            discount_amount: 0,
            taxable_subtotal: 120000,
            gst_5_total: 1000,
            gst_18_total: 18000,
            total_gst: 19000,
            grand_total: 139000,
        });
    });

    it('distributes discount proportionally across 5% and 18% GST slabs and clamps excessive discounts', () => {
        const discounted = calculateQuotationTotals(
            [
                { qty: 1, unit_price: 80000, gst_rate: 18 },
                { qty: 1, unit_price: 20000, gst_rate: 5 },
            ],
            10000
        );

        expect(discounted.subtotal).toBe(100000);
        expect(discounted.discount_amount).toBe(10000);
        expect(discounted.taxable_subtotal).toBe(90000);
        expect(discounted.gst_18_total).toBe(12960);
        expect(discounted.gst_5_total).toBe(900);
        expect(discounted.grand_total).toBe(103860);

        const overDiscounted = calculateQuotationTotals(
            [{ qty: 1, unit_price: 5000, gst_rate: 18 }],
            9000
        );
        expect(overDiscounted.discount_amount).toBe(5000);
        expect(overDiscounted.grand_total).toBe(0);
    });

    it('sanitizes machine spec fields including motor need, cattle/poultry capacities, and grinder nets', () => {
        const clean = sanitizeQuotationLineItem({
            item_type: 'machine',
            name: '  Hammer Mill  ',
            model_number: ' REG-1816 ',
            motor_need: ' 20 HP ',
            capacity_cattle: ' 500 kg/hr ',
            capacity_poultry: ' 800 kg/hr ',
            grinder_nets_included: ' 2 Set ',
            qty: 1,
            unit_price: 125000,
            gst_rate: 18,
        });

        expect(clean.motor_need).toBe('20 HP');
        expect(clean.capacity_cattle).toBe('500 kg/hr');
        expect(clean.capacity_poultry).toBe('800 kg/hr');
        expect(clean.grinder_nets_included).toBe('2 Set');
    });
});

describe('Quotation Routes (Integration via app.ts)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(User, 'findById').mockReturnValue({
            select: vi.fn().mockResolvedValue({
                _id: DEFAULT_TEST_USER.id,
                email: DEFAULT_TEST_USER.email,
                status: 'ACTIVE',
                deleted_at: null,
            }),
        } as any);
    });

    it('rejects unauthenticated requests to /api/quotations and /api/quotations/catalog', async () => {
        const res1 = await request(app).get('/api/quotations');
        const res2 = await request(app).get('/api/quotations/catalog');
        expect(res1.status).toBe(401);
        expect(res2.status).toBe(401);
    });

    it('GET /api/quotations/catalog returns machine and accessory items', async () => {
        vi.spyOn(QuotationService, 'listCatalog').mockResolvedValue([
            {
                _id: 'cat-1',
                item_type: 'machine',
                machine_category: 'Grinder',
                name: 'Hammer Mill',
                model_number: 'REG-1816',
                description: '20 HP Heavy Duty',
                unit_price: 125000,
                gst_rate: 18,
            } as any,
        ]);

        const res = await request(app)
            .get('/api/quotations/catalog?type=machine')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].name).toBe('Hammer Mill');
    });

    it('POST /api/quotations creates a quotation with computed totals and returns 201', async () => {
        const createSpy = vi.spyOn(QuotationService, 'createQuotation').mockResolvedValue({
            _id: 'q-1',
            quote_no: 'REQ-001',
            customer_name: 'Patel Poultry Farm',
            subtotal: 125000,
            gst_5_total: 0,
            gst_18_total: 22500,
            grand_total: 147500,
            status: 'draft',
            items: [
                {
                    item_type: 'machine',
                    machine_category: 'Grinder',
                    name: 'Hammer Mill',
                    model_number: 'REG-1816',
                    description: '20 HP',
                    qty: 1,
                    unit_price: 125000,
                    gst_rate: 18,
                },
            ],
        } as any);

        const res = await request(app)
            .post('/api/quotations')
            .set(createTestAuthHeader())
            .send({
                customer_name: 'Patel Poultry Farm',
                items: [
                    {
                        item_type: 'machine',
                        name: 'Hammer Mill',
                        qty: 1,
                        unit_price: 125000,
                        gst_rate: 18,
                    },
                ],
            });

        expect(res.status).toBe(201);
        expect(res.body.data.quote_no).toBe('REQ-001');
        expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('POST /api/quotations validates customer name and items cleanly', async () => {
        const res = await request(app)
            .post('/api/quotations')
            .set(createTestAuthHeader())
            .send({ customer_name: '   ', items: [] });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });
});
