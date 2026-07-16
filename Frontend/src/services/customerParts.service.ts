import api from './api';

export interface ISelectedPart {
    part_id: string;
    part_name: string;
    quantity: number;
    manual_size?: string;
    notes?: string;
    machine_id?: string;
    machine_name?: string;
    model_id?: string;
    model_name?: string;
}

export interface ICustomerPartsSheet {
    _id?: string;
    job_card_no?: string;
    customer_name: string;
    contact_person: string;
    phone_number: string;
    location_name: string;
    machine_id?: string | any;
    model_id?: string | any;
    parts: ISelectedPart[];
    createdAt?: string;
    updatedAt?: string;
}

export const getSheets = async () => {
    const response = await api.get('/customer-parts');
    return response.data;
};

export const getSheetById = async (id: string) => {
    const response = await api.get(`/customer-parts/${id}`);
    return response.data;
};

export const createSheet = async (data: Partial<ICustomerPartsSheet>) => {
    const response = await api.post('/customer-parts', data);
    return response.data;
};

export const updateSheet = async (id: string, data: Partial<ICustomerPartsSheet>) => {
    const response = await api.put(`/customer-parts/${id}`, data);
    return response.data;
};

export const deleteSheet = async (id: string) => {
    const response = await api.delete(`/customer-parts/${id}`);
    return response.data;
};
