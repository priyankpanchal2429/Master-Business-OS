import api from '../../services/api';

export interface CourierRateResult {
    serviceable: boolean;
    courierName: string;
    pincode: string;
    nearestOffice?: string;
    city?: string;
    state?: string;
    weightKg?: number;
    rate?: number;
    total?: number;
    reason?: string;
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
    slabs: CourierSlab[];
    extraPerKgRate: number;
}

export interface CourierPincodeItem {
    _id?: string;
    pincode: string;
    nearestOffice: string;
    city: string;
    state: string;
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
