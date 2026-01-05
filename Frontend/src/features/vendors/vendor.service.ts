import api from '../../services/api';

export interface Vendor {
    id: number;
    name: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    tax_id?: string;
}

export const getVendors = async () => {
    const response = await api.get('/vendors');
    return response.data.data;
};

export const createVendor = async (data: Partial<Vendor>) => {
    const response = await api.post('/vendors', data);
    return response.data.data;
};

export const lookupGST = async (gstIn: string) => {
    const response = await api.get(`/vendors/lookup/${gstIn}`);
    return response.data.data;
};
