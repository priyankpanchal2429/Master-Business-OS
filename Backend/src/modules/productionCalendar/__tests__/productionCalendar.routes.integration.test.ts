import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import { ProductionCalendarService } from '../productionCalendar.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';
import { BadRequestError, ConflictError, NotFoundError } from '../../../errors/AppError';

describe('Production Calendar Routes (Integration)', () => {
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

    it('rejects unauthenticated requests with 401', async () => {
        const res = await request(app).get('/api/production-calendar/overview');
        expect(res.status).toBe(401);
    });

    describe('GET /api/production-calendar/overview', () => {
        it('returns 200 with production orders and custom holidays', async () => {
            const mockData = {
                orders: [
                    {
                        _id: '678100000000000000000010',
                        customer_name: 'Patel Agro Industries',
                        phone_number: '9876543210',
                        location: 'Rajkot',
                        start_date: '2026-04-06',
                        expected_completion_date: '2026-04-15',
                        notes: '5HP Pulverizer with SS hopper',
                        status: 'ACTIVE',
                        completed_at: null
                    }
                ],
                holidays: [
                    {
                        _id: '678100000000000000000020',
                        date: '2026-05-01',
                        name: 'Gujarat Foundation Day & Annual Maintenance',
                        notes: ''
                    }
                ]
            };

            vi.spyOn(ProductionCalendarService, 'getOverview').mockResolvedValue(mockData as any);

            const res = await request(app)
                .get('/api/production-calendar/overview')
                .set(createTestAuthHeader());

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.orders).toHaveLength(1);
            expect(res.body.data.holidays).toHaveLength(1);
        });
    });

    describe('POST /api/production-calendar/orders', () => {
        it('creates an order and responds with 201', async () => {
            const payload = {
                customer_name: 'Shree Krishna Foods',
                phone_number: '9825012345',
                location: 'Ahmedabad',
                start_date: '2026-04-07',
                expected_completion_date: '2026-04-18',
                notes: 'Heavy duty gravy machine 3HP'
            };

            vi.spyOn(ProductionCalendarService, 'createOrder').mockResolvedValue({
                _id: '678100000000000000000011',
                ...payload,
                status: 'ACTIVE',
                completed_at: null
            } as any);

            const res = await request(app)
                .post('/api/production-calendar/orders')
                .set(createTestAuthHeader())
                .send(payload);

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.customer_name).toBe('Shree Krishna Foods');
        });

        it('returns 400 when validation fails', async () => {
            vi.spyOn(ProductionCalendarService, 'createOrder').mockRejectedValue(
                new BadRequestError('Expected Completion Date cannot be earlier than Start Date')
            );

            const res = await request(app)
                .post('/api/production-calendar/orders')
                .set(createTestAuthHeader())
                .send({
                    customer_name: 'Test Customer',
                    start_date: '2026-04-15',
                    expected_completion_date: '2026-04-10'
                });

            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe('BAD_REQUEST');
        });
    });

    describe('PATCH /api/production-calendar/orders/:id', () => {
        it('updates an order status to COMPLETED', async () => {
            vi.spyOn(ProductionCalendarService, 'updateOrder').mockResolvedValue({
                _id: '678100000000000000000011',
                customer_name: 'Shree Krishna Foods',
                status: 'COMPLETED'
            } as any);

            const res = await request(app)
                .patch('/api/production-calendar/orders/678100000000000000000011')
                .set(createTestAuthHeader())
                .send({ status: 'COMPLETED' });

            expect(res.status).toBe(200);
            expect(res.body.data.status).toBe('COMPLETED');
        });

        it('returns 404 when order does not exist', async () => {
            vi.spyOn(ProductionCalendarService, 'updateOrder').mockRejectedValue(
                new NotFoundError('Production order not found')
            );

            const res = await request(app)
                .patch('/api/production-calendar/orders/678100000000000000000099')
                .set(createTestAuthHeader())
                .send({ status: 'COMPLETED' });

            expect(res.status).toBe(404);
            expect(res.body.error.code).toBe('NOT_FOUND');
        });
    });

    describe('DELETE /api/production-calendar/orders/:id', () => {
        it('deletes an order and returns 200', async () => {
            vi.spyOn(ProductionCalendarService, 'deleteOrder').mockResolvedValue(undefined);

            const res = await request(app)
                .delete('/api/production-calendar/orders/678100000000000000000011')
                .set(createTestAuthHeader());

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });
    });

    describe('POST & DELETE /api/production-calendar/holidays', () => {
        it('creates a custom factory holiday and returns 201', async () => {
            vi.spyOn(ProductionCalendarService, 'createHoliday').mockResolvedValue({
                _id: '678100000000000000000021',
                date: '2026-08-20',
                name: 'Factory Cleaning Shutdown',
                notes: ''
            } as any);

            const res = await request(app)
                .post('/api/production-calendar/holidays')
                .set(createTestAuthHeader())
                .send({ date: '2026-08-20', name: 'Factory Cleaning Shutdown' });

            expect(res.status).toBe(201);
            expect(res.body.data.name).toBe('Factory Cleaning Shutdown');
        });

        it('returns 409 when custom holiday date already exists', async () => {
            vi.spyOn(ProductionCalendarService, 'createHoliday').mockRejectedValue(
                new ConflictError('A custom holiday already exists on 2026-08-20')
            );

            const res = await request(app)
                .post('/api/production-calendar/holidays')
                .set(createTestAuthHeader())
                .send({ date: '2026-08-20', name: 'Duplicate Shutdown' });

            expect(res.status).toBe(409);
            expect(res.body.error.code).toBe('CONFLICT');
        });

        it('deletes a custom factory holiday and returns 200', async () => {
            vi.spyOn(ProductionCalendarService, 'deleteHoliday').mockResolvedValue(undefined);

            const res = await request(app)
                .delete('/api/production-calendar/holidays/678100000000000000000021')
                .set(createTestAuthHeader());

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });
    });
});
