import api from '../../services/api';

export interface Vendor {
    _id: string;
    name: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    tax_id?: string;
    gstin?: string;
    pan_number?: string;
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

export const updateVendor = async (id: string, data: Partial<Vendor>) => {
    const response = await api.put(`/vendors/${id}`, data);
    return response.data.data;
};

export const deleteVendor = async (id: string) => {
    const response = await api.delete(`/vendors/${id}`);
    return response.data;
};
