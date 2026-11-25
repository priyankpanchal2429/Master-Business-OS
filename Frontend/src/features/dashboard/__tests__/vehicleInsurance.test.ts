import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    calculateInsuranceStatus,
    getYoYComparison,
    extractApiErrorMessage,
    createVehicle,
    IVehicle
} from '../vehicleInsurance.service';
import {
    formatIndianPlate,
    cleanVehicleDisplayName,
    resolveVehicleAsset,
    resolveInsurerLogo
} from '../vehicleAssets';
import api from '../../../services/api';

describe('Vehicle Insurance Service & YoY Logic', () => {
    describe('calculateInsuranceStatus', () => {
        it('returns NO_POLICY when expiry date is missing', () => {
            const res = calculateInsuranceStatus();
            expect(res.status).toBe('NO_POLICY');
        });

        it('identifies ACTIVE policies with >30 days remaining', () => {
            const future = new Date();
            future.setDate(future.getDate() + 90);
            const dateStr = future.toISOString().split('T')[0];

            const res = calculateInsuranceStatus(dateStr);
            expect(res.status).toBe('ACTIVE');
            expect(res.daysLeft).toBeGreaterThan(30);
            expect(res.label).toContain('Active');
        });

        it('identifies EXPIRING_SOON policies with <=30 days remaining', () => {
            const nearFuture = new Date();
            nearFuture.setDate(nearFuture.getDate() + 15);
            const dateStr = nearFuture.toISOString().split('T')[0];

            const res = calculateInsuranceStatus(dateStr);
            expect(res.status).toBe('EXPIRING_SOON');
            expect(res.daysLeft).toBeLessThanOrEqual(30);
            expect(res.daysLeft).toBeGreaterThan(0);
            expect(res.label).toContain('Expires in');
        });

        it('identifies EXPIRED / lapsed policies', () => {
            const past = new Date();
            past.setDate(past.getDate() - 10);
            const dateStr = past.toISOString().split('T')[0];

            const res = calculateInsuranceStatus(dateStr);
            expect(res.status).toBe('EXPIRED');
            expect(res.daysLeft).toBeLessThan(0);
            expect(res.label).toContain('Lapsed');
        });
    });

    describe('getYoYComparison', () => {
        it('handles single year policy without prior history', () => {
            const vehicle: IVehicle = {
                _id: '1',
                registration_number: 'GJ05AB1234',
                nickname: 'Bolero',
                vehicle_type: 'TEMPO',
                current_insurance: {
                    policy_number: 'POL-001',
                    insurance_company: 'ICICI Lombard',
                    policy_type: 'COMPREHENSIVE',
                    start_date: '2026-01-01',
                    expiry_date: '2027-01-01',
                    premium_paid: 12500,
                    recorded_at: '2026-01-01'
                },
                renewal_history: []
            };

            const yoy = getYoYComparison(vehicle);
            expect(yoy.thisYearPaid).toBe(12500);
            expect(yoy.hasPriorHistory).toBe(false);
            expect(yoy.lastYearPaid).toBeNull();
            expect(yoy.diffAmount).toBeNull();
        });

        it('calculates YoY price increase correctly', () => {
            const vehicle: IVehicle = {
                _id: '2',
                registration_number: 'GJ05CD5678',
                nickname: 'Creta',
                vehicle_type: 'CAR',
                current_insurance: {
                    policy_number: 'POL-2026',
                    insurance_company: 'HDFC ERGO',
                    policy_type: 'ZERO_DEP',
                    start_date: '2026-05-01',
                    expiry_date: '2027-05-01',
                    premium_paid: 15000,
                    recorded_at: '2026-05-01'
                },
                renewal_history: [
                    {
                        policy_number: 'POL-2025',
                        insurance_company: 'Bajaj Allianz',
                        policy_type: 'COMPREHENSIVE',
                        start_date: '2025-05-01',
                        expiry_date: '2026-05-01',
                        premium_paid: 12000,
                        recorded_at: '2025-05-01'
                    },
                    {
                        policy_number: 'POL-2026',
                        insurance_company: 'HDFC ERGO',
                        policy_type: 'ZERO_DEP',
                        start_date: '2026-05-01',
                        expiry_date: '2027-05-01',
                        premium_paid: 15000,
                        recorded_at: '2026-05-01'
                    }
                ]
            };

            const yoy = getYoYComparison(vehicle);
            expect(yoy.hasPriorHistory).toBe(true);
            expect(yoy.thisYearPaid).toBe(15000);
            expect(yoy.lastYearPaid).toBe(12000);
            expect(yoy.diffAmount).toBe(3000);
            expect(yoy.diffPercent).toBe(25); // +25%
        });

        it('calculates YoY price decrease (e.g. NCB discount) correctly', () => {
            const vehicle: IVehicle = {
                _id: '3',
                registration_number: 'GJ05EF9012',
                nickname: 'Activa',
                vehicle_type: 'BIKE',
                current_insurance: {
                    policy_number: 'POL-2026',
                    insurance_company: 'Acko',
                    policy_type: 'COMPREHENSIVE',
                    start_date: '2026-08-01',
                    expiry_date: '2027-08-01',
                    premium_paid: 1800,
                    recorded_at: '2026-08-01'
                },
                renewal_history: [
                    {
                        policy_number: 'POL-2025',
                        insurance_company: 'Acko',
                        policy_type: 'COMPREHENSIVE',
                        start_date: '2025-08-01',
                        expiry_date: '2026-08-01',
                        premium_paid: 2000,
                        recorded_at: '2025-08-01'
                    }
                ]
            };

            const yoy = getYoYComparison(vehicle);
            expect(yoy.hasPriorHistory).toBe(true);
            expect(yoy.thisYearPaid).toBe(1800);
            expect(yoy.lastYearPaid).toBe(2000);
            expect(yoy.diffAmount).toBe(-200);
            expect(yoy.diffPercent).toBe(-10); // -10%
        });
    });

    describe('extractApiErrorMessage', () => {
        it('extracts nested error.message from app.ts 404/AppError envelope', () => {
            const err = { response: { data: { success: false, error: { message: 'Route not found: POST /api/vehicles' } } } };
            expect(extractApiErrorMessage(err, 'Fallback')).toBe('Route not found: POST /api/vehicles');
        });

        it('extracts flat message from controller responses', () => {
            const err = { response: { data: { success: false, message: 'Vehicle already exists' } } };
            expect(extractApiErrorMessage(err, 'Fallback')).toBe('Vehicle already exists');
        });
    });

    describe('createVehicle payload construction', () => {
        beforeEach(() => {
            vi.restoreAllMocks();
        });

        it('preserves current_insurance when policy number is omitted but expiry date and premium are given', async () => {
            const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
                data: { success: true, data: { _id: 'v1', registration_number: 'GJ05AB1234', nickname: 'Creta' } }
            });

            await createVehicle({
                registration_number: 'GJ05AB1234',
                nickname: 'Creta',
                vehicle_type: 'CAR',
                initial_expiry_date: '2027-08-15',
                initial_premium_paid: 12450
            });

            expect(postSpy).toHaveBeenCalledTimes(1);
            const sentPayload = postSpy.mock.calls[0][1] as any;
            expect(sentPayload.current_insurance).toBeDefined();
            expect(sentPayload.current_insurance.expiry_date).toBe('2027-08-15');
            expect(sentPayload.current_insurance.premium_paid).toBe(12450);
            expect(sentPayload.current_insurance.policy_number).toBe('');
        });
    });

    describe('vehicleAssets resolvers', () => {
        it('formats standard Indian registration plates cleanly', () => {
            expect(formatIndianPlate('GJ19BA6427')).toBe('GJ 19 BA 6427');
            expect(formatIndianPlate('gj05ab123')).toBe('GJ 05 AB 123');
        });

        it('cleans slash-separated RTO vehicle names', () => {
            expect(cleanVehicleDisplayName('KIA/ SONET/GTX PLUS 1.5 AT')).toBe('KIA SONET GTX PLUS 1.5 AT');
        });

        it('matches Kia Sonet model photo and falls back gracefully for unknown models', () => {
            const sonet = resolveVehicleAsset('KIA/ SONET/GTX PLUS 1.5 AT', 'CAR');
            expect(sonet.imageUrl).toBe('/vehicles/kia-sonet.jpg');
            expect(sonet.modelLabel).toBe('Kia Sonet');

            const other = resolveVehicleAsset('Custom Truck', 'TEMPO');
            expect(other.imageUrl).toBeNull();
            expect(other.modelLabel).toBe('Commercial Tempo');
        });

        it('matches Tata AIG and other Indian insurer logos with monogram fallback', () => {
            const tata = resolveInsurerLogo('Tata AIG');
            expect(tata.logoUrl).toBe('/insurers/tata-aig.png');

            const hdfc = resolveInsurerLogo('HDFC ERGO General');
            expect(hdfc.logoUrl).toBe('/insurers/hdfc-ergo.png');

            const custom = resolveInsurerLogo('Some Local Broker');
            expect(custom.logoUrl).toBeNull();
            expect(custom.initials).toBe('SL');
        });
    });
});
