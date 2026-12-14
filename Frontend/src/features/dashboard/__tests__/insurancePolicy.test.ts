import { describe, it, expect, vi, afterEach } from 'vitest';
import {
    getBusinessPolicyAlerts,
    getPolicyYoYComparison,
    IInsurancePolicy,
} from '../insurancePolicy.service';

const makePolicy = (
    overrides: Partial<IInsurancePolicy> & { expiryDate?: string },
): IInsurancePolicy => ({
    _id: overrides._id || 'pol-1',
    policy_name: overrides.policy_name || 'Factory Fire & Burglary',
    category: overrides.category || 'FIRE',
    covered_asset: overrides.covered_asset || 'Unit 1 Shed',
    current_policy:
        overrides.current_policy !== undefined
            ? overrides.current_policy
            : {
                  policy_number: 'FIRE-001',
                  insurance_company: 'New India Assurance',
                  start_date: '2026-01-01',
                  expiry_date: overrides.expiryDate || '2026-12-31',
                  premium_paid: 28500,
                  coverage_amount: 5000000,
              },
    renewal_history: overrides.renewal_history || [],
});

describe('Business Insurance Policy Service Utilities', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('prioritizes critical lapsed alerts before expiring warnings sorted by daysLeft', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 14, 10, 0, 0)); // 14 Dec 2026

        const policies: IInsurancePolicy[] = [
            makePolicy({
                _id: 'healthy',
                policy_name: 'Marine Transit',
                expiryDate: '2027-06-01',
            }),
            makePolicy({
                _id: 'soon',
                policy_name: 'CNC Machinery Policy',
                expiryDate: '2026-12-24', // +10d
            }),
            makePolicy({
                _id: 'lapsed',
                policy_name: 'Factory Fire Policy',
                expiryDate: '2026-12-09', // -5d
            }),
        ];

        const alerts = getBusinessPolicyAlerts(policies);
        expect(alerts).toHaveLength(2);
        expect(alerts[0].severity).toBe('CRITICAL');
        expect(alerts[0].policy._id).toBe('lapsed');
        expect(alerts[0].message).toContain('lapsed 5d ago');

        expect(alerts[1].severity).toBe('WARNING');
        expect(alerts[1].policy._id).toBe('soon');
        expect(alerts[1].message).toContain('expires in 10 days');
    });

    it('computes YoY premium difference when prior term exists', () => {
        const policy = makePolicy({
            current_policy: {
                policy_number: 'FIRE-2027',
                insurance_company: 'New India Assurance',
                start_date: '2026-04-01',
                expiry_date: '2027-03-31',
                premium_paid: 30000,
                coverage_amount: 6000000,
            },
            renewal_history: [
                {
                    policy_number: 'FIRE-2026',
                    insurance_company: 'New India Assurance',
                    start_date: '2025-04-01',
                    expiry_date: '2026-03-31',
                    premium_paid: 25000,
                    coverage_amount: 5000000,
                },
                {
                    policy_number: 'FIRE-2027',
                    insurance_company: 'New India Assurance',
                    start_date: '2026-04-01',
                    expiry_date: '2027-03-31',
                    premium_paid: 30000,
                    coverage_amount: 6000000,
                },
            ],
        });

        const yoy = getPolicyYoYComparison(policy);
        expect(yoy.hasPriorHistory).toBe(true);
        expect(yoy.thisYearPaid).toBe(30000);
        expect(yoy.lastYearPaid).toBe(25000);
        expect(yoy.diffAmount).toBe(5000);
        expect(yoy.diffPercent).toBe(20);
    });
});
