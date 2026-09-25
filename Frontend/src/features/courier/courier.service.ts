import api from '../../services/api';

export interface CourierOfficeDetails {
    officeName: string;
    officePincode: string;
    agencyName?: string;
    address: string;
    phone?: string;
    mobile?: string;
    email?: string;
    city: string;
    state: string;
    zone: string;
    deliveryAreas?: string[];
    regionalOffice?: {
        name?: string;
        address?: string;
        email?: string;
    };
}

export interface NearestOfficeResponse {
    office: CourierOfficeDetails | null;
    offices: CourierOfficeDetails[];
}

export interface CourierRateResult {
    serviceable: boolean;
    courierName: string;
    pincode: string;
    zone?: string;
    nearestOffice?: string;
    nearestOfficePincode?: string;
    officeDetails?: CourierOfficeDetails | null;
    offices?: CourierOfficeDetails[];
    city?: string;
    state?: string;
    actualWeightKg?: number;
    chargeableWeightKg?: number;
    weightKg?: number;
    ratePerKg?: number;
    rate?: number;
    gstPercent?: number;
    gstAmount?: number;
    total?: number;
    reason?: string;
}

export interface CourierZoneRates {
    gujarat: number;
    saurashtra: number;
    kutch: number;
    mumbai: number;
    restOfIndia: number;
}

export interface CourierSlab {
    minKg: number;
    maxKg: number;
    rate: number;
}

export interface CourierSettings {
    _id?: string;
    courierName: string;
    defaultOriginOffice: string;
    zoneRates?: CourierZoneRates;
    slabs: CourierSlab[];
    extraPerKgRate: number;
    gstPercent?: number;
}

export interface CourierPincodeItem {
    _id?: string;
    pincode: string;
    nearestOffice: string;
    city: string;
    state: string;
    zone?: string;
    serviceable: boolean;
}

export const checkCourierRate = async (pincode: string, weight: number): Promise<CourierRateResult> => {
    const response = await api.get('/courier/check', {
        params: { pincode, weight },
    });
    return response.data.data;
};

export const getCourierSettings = async (): Promise<CourierSettings> => {
    const response = await api.get('/courier/settings');
    return response.data.data;
};

export const updateCourierSettings = async (settings: Partial<CourierSettings>): Promise<CourierSettings> => {
    const response = await api.put('/courier/settings', settings);
    return response.data.data;
};

export const getCourierPincodes = async (search?: string): Promise<CourierPincodeItem[]> => {
    const response = await api.get('/courier/pincodes', {
        params: { search },
    });
    return response.data.data;
};

export const saveCourierPincode = async (data: Partial<CourierPincodeItem>): Promise<CourierPincodeItem> => {
    const response = await api.post('/courier/pincodes', data);
    return response.data.data;
};

export const getNearestCourierOffice = async (pincode: string): Promise<NearestOfficeResponse> => {
    const response = await api.get('/courier/nearest-office', {
        params: { pincode },
    });
    const data = response.data.data;
    if (data && typeof data === 'object') {
        if ('offices' in data && Array.isArray(data.offices)) {
            return {
                office: data.office || (data.offices[0] ?? null),
                offices: data.offices,
            };
        }
        return {
            office: data as CourierOfficeDetails,
            offices: data ? [data as CourierOfficeDetails] : [],
        };
    }
    return { office: null, offices: [] };
};

export const getCourierOffices = async (search?: string, zone?: string): Promise<CourierOfficeDetails[]> => {
    const response = await api.get('/courier/offices', {
        params: { search, zone },
    });
    return response.data.data;
};

