import api from '../../services/api';
import { extractApiErrorMessage } from '../dashboard/vehicleInsurance.service';
import type {
    FactoryHoliday,
    FactoryHolidayInput,
    ProductionCalendarOverview,
    ProductionOrder,
    ProductionOrderInput,
    ProductionOrderStatus
} from './productionCalendar.types';

export { extractApiErrorMessage };

export const getProductionOverview = async (): Promise<ProductionCalendarOverview> => {
    const response = await api.get('/production-calendar/overview');
    return response.data.data;
};

export const createProductionOrder = async (
    payload: ProductionOrderInput
): Promise<ProductionOrder> => {
    const response = await api.post('/production-calendar/orders', payload);
    return response.data.data;
};

export const updateProductionOrder = async (
    id: string,
    payload: Partial<ProductionOrderInput> & { status?: ProductionOrderStatus }
): Promise<ProductionOrder> => {
    const response = await api.patch(`/production-calendar/orders/${id}`, payload);
    return response.data.data;
};

export const deleteProductionOrder = async (id: string): Promise<void> => {
    await api.delete(`/production-calendar/orders/${id}`);
};

export const createFactoryHoliday = async (
    payload: FactoryHolidayInput
): Promise<FactoryHoliday> => {
    const response = await api.post('/production-calendar/holidays', payload);
    return response.data.data;
};

export const deleteFactoryHoliday = async (id: string): Promise<void> => {
    await api.delete(`/production-calendar/holidays/${id}`);
};
