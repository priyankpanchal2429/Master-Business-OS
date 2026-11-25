import api from '../../services/api';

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
            start_date: data.initial_start_date || new Date().toISOString().split('T')[0],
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
export const calculateInsuranceStatus = (expiryDate?: string) => {
    if (!expiryDate) {
        return { status: 'NO_POLICY' as const, daysLeft: 0, label: 'No Policy Recorded' };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [y, m, d] = expiryDate.split('-').map(Number);
    const exp = new Date(y, m - 1, d);
    exp.setHours(0, 0, 0, 0);

    const diffTime = exp.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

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
