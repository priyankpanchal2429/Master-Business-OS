import { describe, it, expect } from 'vitest';
import { calculateInsuranceStatus, getYoYComparison, IVehicle } from '../vehicleInsurance.service';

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
});
