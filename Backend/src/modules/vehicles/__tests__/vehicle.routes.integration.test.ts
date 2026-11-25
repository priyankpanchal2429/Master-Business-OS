import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import User from '../../../models/User';
import { VehicleService } from '../vehicle.service';
import { createTestAuthHeader, DEFAULT_TEST_USER } from '../../../tests/helpers/auth.helper';

describe('Vehicle Insurance Routes (Integration via app.ts)', () => {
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

    it('rejects unauthenticated access to GET /api/vehicles', async () => {
        const res = await request(app).get('/api/vehicles');
        expect(res.status).toBe(401);
    });

    it('GET /api/vehicles responds with 200 and vehicle list when authenticated', async () => {
        const mockVehicles = [
            {
                _id: '678200000000000000000001',
                registration_number: 'GJ05AB1234',
                nickname: 'Bolero Pickup',
                vehicle_type: 'TEMPO',
                current_insurance: {
                    policy_number: 'POL-123',
                    insurance_company: 'ICICI Lombard',
                    policy_type: 'COMPREHENSIVE',
                    start_date: '2026-01-01',
                    expiry_date: '2027-01-01',
                    premium_paid: 12450
                },
                renewal_history: []
            }
        ];

        vi.spyOn(VehicleService, 'getAllVehicles').mockResolvedValue(mockVehicles as any);

        const res = await request(app)
            .get('/api/vehicles')
            .set(createTestAuthHeader());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].registration_number).toBe('GJ05AB1234');
    });

    it('POST /api/vehicles creates a vehicle and returns 201', async () => {
        const createdVehicle = {
            _id: '678200000000000000000002',
            registration_number: 'GJ05CD5678',
            nickname: 'Owner Creta',
            vehicle_type: 'CAR',
            current_insurance: {
                policy_number: '',
                insurance_company: 'Acko',
                policy_type: 'COMPREHENSIVE',
                start_date: '2026-11-25',
                expiry_date: '2027-11-25',
                premium_paid: 14500
            },
            renewal_history: []
        };

        const createSpy = vi.spyOn(VehicleService, 'createVehicle').mockResolvedValue(createdVehicle as any);

        const res = await request(app)
            .post('/api/vehicles')
            .set(createTestAuthHeader())
            .send({
                registration_number: 'GJ05CD5678',
                nickname: 'Owner Creta',
                vehicle_type: 'CAR',
                current_insurance: createdVehicle.current_insurance
            });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.registration_number).toBe('GJ05CD5678');
        expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('POST /api/vehicles returns 400 when registration_number or nickname is missing', async () => {
        const res = await request(app)
            .post('/api/vehicles')
            .set(createTestAuthHeader())
            .send({ registration_number: 'GJ05CD5678' });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });
});
