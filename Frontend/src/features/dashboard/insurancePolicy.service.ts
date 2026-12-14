import api from '../../services/api';
import { getTodayIstDateIso } from '../../utils/dateUtils';
import {
    calculateInsuranceStatus,
    extractApiErrorMessage,
    YoYComparisonResult,
} from './vehicleInsurance.service';

export type BusinessPolicyCategory =
    | 'FIRE'
    | 'MACHINERY'
    | 'STOCK'
    | 'HEALTH'
    | 'MARINE'
    | 'LIABILITY'
    | 'OTHER';

export const POLICY_CATEGORY_LABELS: Record<BusinessPolicyCategory, string> = {
    FIRE: 'Fire & Property',
    MACHINERY: 'Machinery Breakdown',
    STOCK: 'Stock & Inventory',
    HEALTH: 'Staff Health / WC',
    MARINE: 'Marine & Transit',
    LIABILITY: 'Liability & Cyber',
    OTHER: 'General Policy',
};

export interface IInsurancePolicyTerm {
    _id?: string;
    policy_number: string;
    insurance_company: string;
    start_date: string; // YYYY-MM-DD
    expiry_date: string; // YYYY-MM-DD
    premium_paid: number;
    coverage_amount?: number;
    notes?: string;
    recorded_at?: string;
}

export interface IInsurancePolicy {
    _id: string;
    policy_name: string;
    category: BusinessPolicyCategory;
    covered_asset?: string;
    current_policy?: IInsurancePolicyTerm | null;
    renewal_history: IInsurancePolicyTerm[];
    createdAt?: string;
    updatedAt?: string;
}

export interface InsurancePolicyFormData {
    policy_name: string;
    category: BusinessPolicyCategory;
    covered_asset?: string;
    initial_policy_number?: string;
    initial_insurance_company?: string;
    initial_start_date?: string;
    initial_expiry_date: string;
    initial_premium_paid?: number;
    initial_coverage_amount?: number;
    prior_year_premium_paid?: number;
    initial_notes?: string;
}

export interface PolicyRenewalFormData {
    policy_number: string;
    insurance_company: string;
    start_date: string;
    expiry_date: string;
    premium_paid: number;
    coverage_amount?: number;
    notes?: string;
}

export interface BusinessPolicyAlert {
    id: string;
    policy: IInsurancePolicy;
    severity: 'CRITICAL' | 'WARNING';
    daysLeft: number;
    message: string;
}

export const getInsurancePolicies = async (): Promise<IInsurancePolicy[]> => {
    const res = await api.get('/insurance-policies');
    return res.data.data;
};

export const createInsurancePolicy = async (
    data: InsurancePolicyFormData,
): Promise<IInsurancePolicy> => {
    const currentPolicy: IInsurancePolicyTerm = {
        policy_number: (data.initial_policy_number || '').trim(),
        insurance_company: (data.initial_insurance_company || '').trim(),
        start_date: data.initial_start_date || getTodayIstDateIso(),
        expiry_date: data.initial_expiry_date,
        premium_paid: Number(data.initial_premium_paid || 0),
        coverage_amount: Number(data.initial_coverage_amount || 0),
        notes: (data.initial_notes || '').trim(),
    };

    const payload: {
        policy_name: string;
        category: BusinessPolicyCategory;
        covered_asset: string;
        current_policy: IInsurancePolicyTerm;
        renewal_history?: IInsurancePolicyTerm[];
    } = {
        policy_name: data.policy_name.trim(),
        category: data.category,
        covered_asset: (data.covered_asset || '').trim(),
        current_policy: currentPolicy,
    };

    if (data.prior_year_premium_paid && Number(data.prior_year_premium_paid) > 0) {
        const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.initial_expiry_date);
        const [y, m, d] = isoMatch
            ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
            : [new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()];
        const priorExp = `${y - 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const priorStart = `${y - 2}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        payload.renewal_history = [
            {
                policy_number: 'PRIOR-YEAR',
                insurance_company: (data.initial_insurance_company || '').trim(),
                start_date: priorStart,
                expiry_date: priorExp,
                premium_paid: Number(data.prior_year_premium_paid),
                coverage_amount: Number(data.initial_coverage_amount || 0),
                notes: 'Prior year recorded baseline',
            },
            currentPolicy,
        ];
    }

    const res = await api.post('/insurance-policies', payload);
    return res.data.data;
};

export const updateInsurancePolicy = async (
    id: string,
    data: Partial<IInsurancePolicy>,
): Promise<IInsurancePolicy> => {
    const res = await api.put(`/insurance-policies/${id}`, data);
    return res.data.data;
};

export const logInsurancePolicyRenewal = async (
    id: string,
    renewal: PolicyRenewalFormData,
): Promise<IInsurancePolicy> => {
    const res = await api.post(`/insurance-policies/${id}/renew`, renewal);
    return res.data.data;
};

export const deleteInsurancePolicy = async (id: string): Promise<void> => {
    await api.delete(`/insurance-policies/${id}`);
};

export { extractApiErrorMessage };

/**
 * Generates prioritized actionable renewal alerts for business policies expiring within 30 days or lapsed.
 */
export const getBusinessPolicyAlerts = (
    policies: IInsurancePolicy[],
): BusinessPolicyAlert[] => {
    const alerts: BusinessPolicyAlert[] = [];

    for (const p of policies) {
        const statusInfo = calculateInsuranceStatus(p.current_policy?.expiry_date);
        const name = p.policy_name.trim();

        if (statusInfo.status === 'EXPIRING_SOON') {
            alerts.push({
                id: `${p._id}-policy`,
                policy: p,
                severity: 'WARNING',
                daysLeft: statusInfo.daysLeft,
                message:
                    statusInfo.daysLeft === 0
                        ? `${name} policy expires today — renew immediately to avoid a gap in coverage.`
                        : `${name} policy expires in ${statusInfo.daysLeft} days — schedule renewal soon.`,
            });
        } else if (statusInfo.status === 'EXPIRED') {
            const lapsedDays = Math.abs(statusInfo.daysLeft);
            alerts.push({
                id: `${p._id}-policy`,
                policy: p,
                severity: 'CRITICAL',
                daysLeft: statusInfo.daysLeft,
                message: `${name} policy lapsed ${lapsedDays}d ago — renew immediately to restore business coverage.`,
            });
        }
    }

    return alerts.sort((a, b) => {
        if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
        return a.daysLeft - b.daysLeft;
    });
};

/**
 * Computes YoY premium comparison between active policy term and prior recorded term.
 */
export const getPolicyYoYComparison = (
    policy: IInsurancePolicy,
): YoYComparisonResult => {
    const history = (policy.renewal_history || [])
        .slice()
        .sort(
            (a, b) =>
                new Date(b.expiry_date).getTime() - new Date(a.expiry_date).getTime(),
        );

    const current = policy.current_policy;
    const thisYearPaid = current ? current.premium_paid : history[0]?.premium_paid || 0;

    const prevRecord =
        history.find((h) => {
            if (!current) return false;
            return (
                h.policy_number !== current.policy_number ||
                h.expiry_date !== current.expiry_date
            );
        }) || (history.length > 1 ? history[1] : null);

    if (!prevRecord) {
        return {
            thisYearPaid,
            lastYearPaid: null,
            diffAmount: null,
            diffPercent: null,
            hasPriorHistory: false,
        };
    }

    const lastYearPaid = prevRecord.premium_paid;
    const diffAmount = thisYearPaid - lastYearPaid;
    const diffPercent = lastYearPaid > 0 ? (diffAmount / lastYearPaid) * 100 : 0;

    return {
        thisYearPaid,
        lastYearPaid,
        diffAmount,
        diffPercent,
        hasPriorHistory: true,
    };
};
