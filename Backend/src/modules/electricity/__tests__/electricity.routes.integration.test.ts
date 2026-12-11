import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import ElectricityMeter from '../../../models/ElectricityMeter';
import { ElectricityService } from '../electricity.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';

describe('Electricity Meter Routes (Integration via app.ts)', () => {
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

    it('rejects unauthenticated access to GET /api/electricity', async () => {
        const res = await request(app).get('/api/electricity');
        expect(res.status).toBe(401);
    });

    it('GET /api/electricity responds with 200 and meter list when authenticated', async () => {
        const mockMeters = [
            {
                _id: '678300000000000000000001',
                meter_name: 'Factory Shed',
                provider: 'DGVCL',
                consumer_number: '104928172',
                connection_type: 'INDUSTRIAL',
                current_bill: {
                    bill_month: '2026-11',
                    due_date: '2026-12-05',
                    amount: 18450,
                    units_kwh: 1820,
                    status: 'UNPAID'
                },
                bill_history: []
            }
        ];

        vi.spyOn(ElectricityService, 'getAllMeters').mockResolvedValue(mockMeters as any);

        const res = await request(app)
            .get('/api/electricity')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].consumer_number).toBe('104928172');
    });

    it('POST /api/electricity creates a meter and returns 201', async () => {
        const created = {
            _id: '678300000000000000000002',
            meter_name: 'Office',
            provider: 'Torrent Power',
            consumer_number: '998877665',
            connection_type: 'COMMERCIAL',
            bill_history: []
        };

        vi.spyOn(ElectricityService, 'createMeter').mockResolvedValue(created as any);

        const res = await request(app)
            .post('/api/electricity')
            .set(createTestAuthHeader())
            .send({
                meter_name: 'Office',
                provider: 'Torrent Power',
                consumer_number: '998877665',
                connection_type: 'COMMERCIAL'
            });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.provider).toBe('Torrent Power');
    });

    it('PATCH /api/electricity/:id/pay marks current bill as PAID', async () => {
        const paidMeter = {
            _id: '678300000000000000000001',
            meter_name: 'Factory Shed',
            provider: 'DGVCL',
            consumer_number: '104928172',
            current_bill: {
                bill_month: '2026-11',
                due_date: '2026-12-05',
                amount: 18450,
                status: 'PAID'
            }
        };

        vi.spyOn(ElectricityService, 'markBillPaid').mockResolvedValue(paidMeter as any);

        const res = await request(app)
            .patch('/api/electricity/678300000000000000000001/pay')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.data.current_bill.status).toBe('PAID');
    });

    it('PATCH /api/electricity/:id/unpay reverts current bill to UNPAID', async () => {
        const unpaidMeter = {
            _id: '678300000000000000000001',
            meter_name: 'House',
            provider: 'DGVCL',
            consumer_number: '104928172',
            current_bill: {
                bill_month: '2026-11',
                due_date: '2026-12-05',
                amount: 4500,
                status: 'UNPAID'
            }
        };

        vi.spyOn(ElectricityService, 'markBillUnpaid').mockResolvedValue(unpaidMeter as any);

        const res = await request(app)
            .patch('/api/electricity/678300000000000000000001/unpay')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.data.current_bill.status).toBe('UNPAID');
    });

    it('ElectricityService.markBillPaid syncs Paid status and paid_at into matching bill_history record', async () => {
        const fakeDoc: any = {
            _id: '678300000000000000000010',
            current_bill: {
                bill_month: '2026-12',
                due_date: '2026-12-10',
                amount: 4200,
                status: 'UNPAID'
            },
            bill_history: [
                {
                    bill_month: '2026-12',
                    due_date: '2026-12-10',
                    amount: 4000,
                    status: 'UNPAID'
                }
            ],
            save: vi.fn().mockImplementation(async function (this: any) {
                return this;
            })
        };

        vi.spyOn(ElectricityMeter, 'findById').mockResolvedValue(fakeDoc);
        const updated = await ElectricityService.markBillPaid('678300000000000000000010');

        expect(updated?.current_bill?.status).toBe('PAID');
        expect(updated?.bill_history[0].status).toBe('PAID');
        expect(updated?.bill_history[0].paid_at).toBeInstanceOf(Date);
    });

    it('DELETE /api/electricity/:id/history/:billId removes wrong bill record from bill_history', async () => {
        const fakeDoc: any = {
            _id: '678300000000000000000020',
            current_bill: {
                bill_month: '2026-12',
                due_date: '2026-12-08',
                amount: 5000,
                status: 'UNPAID'
            },
            bill_history: [
                {
                    _id: 'hist-nov-bad',
                    bill_month: '2026-11',
                    due_date: '2026-11-08',
                    amount: 4500,
                    status: 'PAID'
                },
                {
                    _id: 'hist-dec-ok',
                    bill_month: '2026-12',
                    due_date: '2026-12-08',
                    amount: 5000,
                    status: 'UNPAID'
                }
            ],
            save: vi.fn().mockImplementation(async function (this: any) {
                return this;
            })
        };

        vi.spyOn(ElectricityMeter, 'findById').mockResolvedValue(fakeDoc);
        const res = await request(app)
            .delete('/api/electricity/678300000000000000000020/history/hist-nov-bad?dueDate=2026-11-08')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(fakeDoc.bill_history).toHaveLength(1);
        expect(fakeDoc.bill_history[0].due_date).toBe('2026-12-08');
        expect(fakeDoc.current_bill.due_date).toBe('2026-12-08');
    });
});
