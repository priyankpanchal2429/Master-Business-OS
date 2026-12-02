import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import { PayrollService } from '../payroll.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';
import { NotFoundError, BadRequestError, ConflictError } from '../../../errors/AppError';

describe('Payroll Routes & Express Error Middleware (Integration)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        // Mock User.findById so auth middleware succeeds for valid test tokens
        vi.spyOn(User, 'findById').mockReturnValue({
            select: vi.fn().mockResolvedValue({
                _id: DEFAULT_TEST_USER.id,
                email: DEFAULT_TEST_USER.email,
                status: 'ACTIVE',
                deleted_at: null
            })
        } as any);
    });

    describe('GET /api/payroll/periods', () => {
        it('responds with 200 and period list when authenticated', async () => {
            const mockPeriods = [
                {
                    _id: '678100000000000000000001',
                    start_date: new Date('2026-01-05'),
                    end_date: new Date('2026-01-18'),
                    status: 'OPEN'
                }
            ];

            vi.spyOn(PayrollService, 'getPeriods').mockResolvedValue(mockPeriods as any);

            const res = await request(app)
                .get('/api/payroll/periods')
                .set(createTestAuthHeader());

            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body.data).toHaveLength(1);
            expect(res.body.data[0]._id).toBe('678100000000000000000001');
        });
    });

    describe('GET /api/payroll/draft', () => {
        it('responds with 200 and draft totals when authenticated', async () => {
            const mockDraft = {
                month: 'January 2026',
                employees: 15,
                total: 250000
            };

            vi.spyOn(PayrollService, 'getPayrollDraft').mockResolvedValue(mockDraft);

            const res = await request(app)
                .get('/api/payroll/draft')
                .set(createTestAuthHeader());

            expect(res.status).toBe(200);
            expect(res.body).toEqual(mockDraft);
        });
    });

    describe('Centralized AppError Handling Pipeline', () => {
        it('formats NotFoundError into unified 404 response structure', async () => {
            vi.spyOn(PayrollService, 'getPayrollRecord').mockRejectedValue(
                new NotFoundError('Payslip record not found')
            );

            const res = await request(app)
                .get('/api/payroll/record/678999999999999999999999')
                .set(createTestAuthHeader());

            expect(res.status).toBe(404);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Payslip record not found'
                }
            });
        });

        it('formats BadRequestError into unified 400 response structure', async () => {
            vi.spyOn(PayrollService, 'calculatePayrollRun').mockRejectedValue(
                new BadRequestError('Cannot recalculate a PAID period')
            );

            const res = await request(app)
                .post('/api/payroll/runs/calculate')
                .set(createTestAuthHeader())
                .send({ periodId: '678100000000000000000001' });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'BAD_REQUEST',
                    message: 'Cannot recalculate a PAID period'
                }
            });
        });

        it('formats ConflictError into unified 409 response structure on duplicate period', async () => {
            vi.spyOn(PayrollService, 'createPeriod').mockRejectedValue(
                new ConflictError('Payroll period already exists for this date range')
            );

            const res = await request(app)
                .post('/api/payroll/periods')
                .set(createTestAuthHeader())
                .send({ start_date: '2026-11-23', end_date: '2026-12-06' });

            expect(res.status).toBe(409);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'CONFLICT',
                    message: 'Payroll period already exists for this date range'
                }
            });
        });
    });
});
