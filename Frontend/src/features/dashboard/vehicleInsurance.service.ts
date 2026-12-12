import api from '../../services/api';
import { getTodayIstDateIso } from '../../utils/dateUtils';

export interface IInsuranceRenewal {
    _id?: string;
    policy_number: string;
    insurance_company: string;
    policy_type: 'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP';
    start_date: string; // YYYY-MM-DD
    expiry_date: string; // YYYY-MM-DD
    premium_paid: number;
    idv_value?: number;
    ncb_percentage?: number;
    notes?: string;
    recorded_at?: string;
}

export interface IVehicle {
    _id: string;
    registration_number: string;
    nickname: string;
    vehicle_type: 'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER';
    puc_expiry_date?: string;
    fitness_expiry_date?: string;
    current_insurance?: IInsuranceRenewal;
    renewal_history: IInsuranceRenewal[];
    createdAt?: string;
    updatedAt?: string;
}

export interface VehicleFormData {
    registration_number: string;
    nickname: string;
    vehicle_type: 'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER';
    puc_expiry_date?: string;
    fitness_expiry_date?: string;
    initial_policy_number?: string;
    initial_insurance_company?: string;
    initial_policy_type?: 'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP';
    initial_start_date?: string;
    initial_expiry_date?: string;
    initial_premium_paid?: number;
    prior_year_premium_paid?: number;
    initial_idv_value?: number;
    initial_ncb_percentage?: number;
    initial_notes?: string;
}

export interface RenewalFormData {
    policy_number: string;
    insurance_company: string;
    policy_type: 'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP';
    start_date: string;
    expiry_date: string;
    premium_paid: number;
    idv_value?: number;
    ncb_percentage?: number;
    notes?: string;
}

// API Functions
/**
 * Extracts a human-readable error message from Axios/API responses
 * across both { message } and { error: { message } } envelope formats.
 */
export const extractApiErrorMessage = (err: any, fallback: string): string => {
    return (
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        fallback
    );
};

export const getVehicles = async (): Promise<IVehicle[]> => {
    const res = await api.get('/vehicles');
    return res.data.data;
};

export const getVehicle = async (id: string): Promise<IVehicle> => {
    const res = await api.get(`/vehicles/${id}`);
    return res.data.data;
};

export const createVehicle = async (data: VehicleFormData): Promise<IVehicle> => {
    const payload: any = {
        registration_number: data.registration_number,
        nickname: data.nickname,
        vehicle_type: data.vehicle_type,
        puc_expiry_date: data.puc_expiry_date || '',
        fitness_expiry_date: data.fitness_expiry_date || '',
    };

    const hasInsuranceData = Boolean(
        data.initial_expiry_date ||
        data.initial_policy_number ||
        data.initial_insurance_company ||
        (data.initial_premium_paid && Number(data.initial_premium_paid) > 0)
    );

    if (hasInsuranceData && data.initial_expiry_date) {
        const currentIns = {
            policy_number: data.initial_policy_number || '',
            insurance_company: data.initial_insurance_company || '',
            policy_type: data.initial_policy_type || 'COMPREHENSIVE',
            start_date: data.initial_start_date || getTodayIstDateIso(),
            expiry_date: data.initial_expiry_date,
            premium_paid: Number(data.initial_premium_paid || 0),
            idv_value: Number(data.initial_idv_value || 0),
            ncb_percentage: Number(data.initial_ncb_percentage || 0),
            notes: data.initial_notes || ''
        };
        payload.current_insurance = currentIns;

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
                    insurance_company: data.initial_insurance_company || '',
                    policy_type: 'COMPREHENSIVE',
                    start_date: priorStart,
                    expiry_date: priorExp,
                    premium_paid: Number(data.prior_year_premium_paid),
                    notes: 'Prior year recorded baseline'
                },
                currentIns
            ];
        }
    }

    const res = await api.post('/vehicles', payload);
    return res.data.data;
};

export const updateVehicle = async (id: string, data: Partial<IVehicle>): Promise<IVehicle> => {
    const res = await api.put(`/vehicles/${id}`, data);
    return res.data.data;
};

export const logVehicleRenewal = async (id: string, renewal: RenewalFormData): Promise<IVehicle> => {
    const res = await api.post(`/vehicles/${id}/renew`, renewal);
    return res.data.data;
};

export const deleteVehicle = async (id: string): Promise<void> => {
    await api.delete(`/vehicles/${id}`);
};

// Utilities
/**
 * Computes exact calendar days left until a YYYY-MM-DD date relative to local midnight.
 * Returns null if missing or malformed.
 */
export const getDaysRemaining = (isoDate?: string): number | null => {
    if (!isoDate) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const exp = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    exp.setHours(0, 0, 0, 0);
    if (Number.isNaN(exp.getTime())) return null;

    const diffTime = exp.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export const calculateInsuranceStatus = (expiryDate?: string) => {
    const daysLeft = getDaysRemaining(expiryDate);
    if (daysLeft === null) {
        return { status: 'NO_POLICY' as const, daysLeft: 0, label: 'No Policy Recorded' };
    }

    if (daysLeft < 0) {
        return {
            status: 'EXPIRED' as const,
            daysLeft,
            label: `Lapsed (${Math.abs(daysLeft)}d ago)`
        };
    } else if (daysLeft === 0) {
        return {
            status: 'EXPIRING_SOON' as const,
            daysLeft: 0,
            label: 'Expires Today'
        };
    } else if (daysLeft <= 30) {
        return {
            status: 'EXPIRING_SOON' as const,
            daysLeft,
            label: `Expires in ${daysLeft}d`
        };
    } else {
        return {
            status: 'ACTIVE' as const,
            daysLeft,
            label: `Active (${daysLeft}d left)`
        };
    }
};

export interface PucStatusResult {
    status: 'NONE' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
    daysLeft: number;
    label: string;
}

export const calculatePucStatus = (pucExpiryDate?: string): PucStatusResult => {
    const daysLeft = getDaysRemaining(pucExpiryDate);
    if (daysLeft === null) {
        return { status: 'NONE', daysLeft: 0, label: '' };
    }
    if (daysLeft < 0) {
        return {
            status: 'EXPIRED',
            daysLeft,
            label: `PUC Expired (${Math.abs(daysLeft)}d ago)`
        };
    }
    if (daysLeft === 0) {
        return {
            status: 'EXPIRING_SOON',
            daysLeft: 0,
            label: 'PUC Expires Today'
        };
    }
    if (daysLeft <= 15) {
        return {
            status: 'EXPIRING_SOON',
            daysLeft,
            label: `PUC: ${daysLeft}d left`
        };
    }
    return {
        status: 'VALID',
        daysLeft,
        label: `PUC Valid (${daysLeft}d)`
    };
};

export interface VehicleComplianceAlert {
    id: string;
    vehicle: IVehicle;
    kind: 'INSURANCE' | 'PUC';
    severity: 'CRITICAL' | 'WARNING';
    daysLeft: number;
    message: string;
}

/**
 * Generates prioritized actionable renewal and PUC alerts for vehicles needing attention:
 * - Insurance <= 30 days left OR lapsed (with 90-day NCB grace window countdown)
 * - PUC <= 15 days left OR expired
 */
export const getVehicleComplianceAlerts = (vehicles: IVehicle[]): VehicleComplianceAlert[] => {
    const alerts: VehicleComplianceAlert[] = [];

    for (const v of vehicles) {
        const plate = v.registration_number;
        const name = (v.nickname || '').replace(/\s*\/\s*/g, ' ').trim();
        const ins = calculateInsuranceStatus(v.current_insurance?.expiry_date);

        if (ins.status === 'EXPIRING_SOON') {
            alerts.push({
                id: `${v._id}-ins`,
                vehicle: v,
                kind: 'INSURANCE',
                severity: 'WARNING',
                daysLeft: ins.daysLeft,
                message:
                    ins.daysLeft === 0
                        ? `${plate} (${name}) insurance expires today — renew immediately to keep coverage active.`
                        : `${plate} (${name}) insurance expires in ${ins.daysLeft} days — renew early to protect your NCB.`
            });
        } else if (ins.status === 'EXPIRED') {
            const lapsedDays = Math.abs(ins.daysLeft);
            const ncbGraceDaysLeft = 90 - lapsedDays;
            alerts.push({
                id: `${v._id}-ins`,
                vehicle: v,
                kind: 'INSURANCE',
                severity: 'CRITICAL',
                daysLeft: ins.daysLeft,
                message:
                    ncbGraceDaysLeft > 0
                        ? `${plate} (${name}) insurance lapsed ${lapsedDays}d ago — ${ncbGraceDaysLeft}d left in 90-day NCB protection window.`
                        : `${plate} (${name}) is uninsured (${lapsedDays}d lapsed — NCB grace expired, inspection required).`
            });
        }

        const puc = calculatePucStatus(v.puc_expiry_date);
        if (puc.status === 'EXPIRING_SOON' || puc.status === 'EXPIRED') {
            alerts.push({
                id: `${v._id}-puc`,
                vehicle: v,
                kind: 'PUC',
                severity: puc.status === 'EXPIRED' ? 'CRITICAL' : 'WARNING',
                daysLeft: puc.daysLeft,
                message:
                    puc.status === 'EXPIRED'
                        ? `${plate} (${name}) PUC expired ${Math.abs(puc.daysLeft)}d ago — renew to avoid traffic challan.`
                        : puc.daysLeft === 0
                        ? `${plate} (${name}) PUC expires today — renew to avoid traffic challan.`
                        : `${plate} (${name}) PUC expires in ${puc.daysLeft}d — schedule pollution check soon.`
            });
        }
    }

    return alerts.sort((a, b) => {
        if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
        return a.daysLeft - b.daysLeft;
    });
};

export interface YoYComparisonResult {
    thisYearPaid: number;
    lastYearPaid: number | null;
    diffAmount: number | null;
    diffPercent: number | null;
    hasPriorHistory: boolean;
}

export const getYoYComparison = (vehicle: IVehicle): YoYComparisonResult => {
    const history = (vehicle.renewal_history || []).slice().sort((a, b) => {
        return new Date(b.expiry_date).getTime() - new Date(a.expiry_date).getTime();
    });

    const current = vehicle.current_insurance;
    const thisYearPaid = current ? current.premium_paid : (history[0]?.premium_paid || 0);

    // Look for previous record in history that isn't the current policy number or same expiry
    const prevRecord = history.find(h => {
        if (!current) return false;
        return h.policy_number !== current.policy_number || h.expiry_date !== current.expiry_date;
    }) || (history.length > 1 ? history[1] : null);

    if (!prevRecord) {
        return {
            thisYearPaid,
            lastYearPaid: null,
            diffAmount: null,
            diffPercent: null,
            hasPriorHistory: false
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
        hasPriorHistory: true
    };
};
