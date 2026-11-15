import api from './api';
import { MachineSection } from '../features/utility/types/priceList.types';

export interface ISavedPriceList {
    _id?: string;
    price_list_no: string;
    customer_name: string;
    location?: string;
    date: string;
    sections?: MachineSection[];
    totalItemsCount?: number;
    createdAt?: string;
    updatedAt?: string;
}

export const getPriceLists = async (): Promise<ISavedPriceList[]> => {
    const res = await api.get('/price-lists');
    return res.data;
};

export const getPriceListById = async (id: string): Promise<ISavedPriceList> => {
    const res = await api.get(`/price-lists/${id}`);
    return res.data;
};

export const createPriceList = async (data: Partial<ISavedPriceList>): Promise<ISavedPriceList> => {
    const res = await api.post('/price-lists', data);
    return res.data;
};

export const updatePriceList = async (id: string, data: Partial<ISavedPriceList>): Promise<ISavedPriceList> => {
    const res = await api.put(`/price-lists/${id}`, data);
    return res.data;
};

export const deletePriceList = async (id: string): Promise<{ message: string }> => {
    const res = await api.delete(`/price-lists/${id}`);
    return res.data;
};
