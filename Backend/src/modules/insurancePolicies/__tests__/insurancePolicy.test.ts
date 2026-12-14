import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import InsurancePolicy from '../../../models/InsurancePolicy';
import { InsurancePolicyService } from '../insurancePolicy.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';

describe('Business Insurance Policies Routes & Service', () => {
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

    it('rejects unauthenticated access to GET /api/insurance-policies', async () => {
        const res = await request(app).get('/api/insurance-policies');
        expect(res.status).toBe(401);
    });

    it('GET /api/insurance-policies returns policies when authenticated', async () => {
        const mockPolicies = [
            {
                _id: '678200000000000000000101',
                policy_name: 'Factory Fire & Burglary',
                category: 'FIRE',
                covered_asset: 'Main Shed Unit 1',
                current_policy: {
                    policy_number: 'FIRE-2026-88',
                    insurance_company: 'New India Assurance',
                    start_date: '2026-04-01',
                    expiry_date: '2027-03-31',
                    premium_paid: 28500,
                    coverage_amount: 7500000,
                },
                renewal_history: [],
            },
        ];

        vi.spyOn(InsurancePolicyService, 'getAllPolicies').mockResolvedValue(mockPolicies as any);

        const res = await request(app)
            .get('/api/insurance-policies')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].policy_name).toBe('Factory Fire & Burglary');
    });

    it('POST /api/insurance-policies creates a policy and returns 201', async () => {
        const createdPolicy = {
            _id: '678200000000000000000102',
            policy_name: 'CNC Machinery Breakdown',
            category: 'MACHINERY',
            covered_asset: 'VMC & Lathe Floor',
            current_policy: {
                policy_number: 'MBD-7712',
                insurance_company: 'HDFC ERGO',
                start_date: '2026-12-01',
                expiry_date: '2027-11-30',
                premium_paid: 18900,
                coverage_amount: 4500000,
            },
            renewal_history: [],
        };

        const createSpy = vi
            .spyOn(InsurancePolicyService, 'createPolicy')
            .mockResolvedValue(createdPolicy as any);

        const res = await request(app)
            .post('/api/insurance-policies')
            .set(createTestAuthHeader())
            .send({
                policy_name: 'CNC Machinery Breakdown',
                category: 'MACHINERY',
                covered_asset: 'VMC & Lathe Floor',
                current_policy: createdPolicy.current_policy,
            });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.category).toBe('MACHINERY');
        expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('POST /api/insurance-policies returns 400 when policy_name is missing', async () => {
        const res = await request(app)
            .post('/api/insurance-policies')
            .set(createTestAuthHeader())
            .send({ category: 'FIRE' });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('POST /api/insurance-policies/:id/renew rejects negative premium', async () => {
        const res = await request(app)
            .post('/api/insurance-policies/678200000000000000000101/renew')
            .set(createTestAuthHeader())
            .send({
                policy_number: 'FIRE-2027-01',
                insurance_company: 'New India Assurance',
                expiry_date: '2028-03-31',
                premium_paid: -500,
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('logRenewal archives prior active term once and updates current_policy', async () => {
        const saveMock = vi.fn().mockResolvedValue(undefined);
        const doc: any = {
            _id: 'pol-1',
            policy_name: 'Stock Floater',
            current_policy: {
                policy_number: 'OLD-101',
                insurance_company: 'ICICI Lombard',
                start_date: '2025-01-01',
                expiry_date: '2026-01-01',
                premium_paid: 15000,
            },
            renewal_history: [],
            save: saveMock,
        };
        saveMock.mockResolvedValue(doc);
        vi.spyOn(InsurancePolicy, 'findById').mockResolvedValue(doc);

        const nextTerm = {
            policy_number: 'NEW-202',
            insurance_company: 'ICICI Lombard',
            start_date: '2026-01-01',
            expiry_date: '2027-01-01',
            premium_paid: 16500,
            coverage_amount: 3000000,
            notes: 'Renewed with 10% higher stock cover',
            recorded_at: new Date(),
        };

        await InsurancePolicyService.logRenewal('pol-1', nextTerm);

        expect(doc.renewal_history).toHaveLength(2);
        expect(doc.renewal_history[0].policy_number).toBe('OLD-101');
        expect(doc.renewal_history[1].policy_number).toBe('NEW-202');
        expect(doc.current_policy.policy_number).toBe('NEW-202');
        expect(saveMock).toHaveBeenCalledTimes(1);
    });
});
