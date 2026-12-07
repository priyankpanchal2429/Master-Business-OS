import api from '../../services/api';
import { IMachine, IMachineModel, IInventoryPartRef } from './types';

export interface BOMPartPayload {
    part_id: string;
    quantity_required: number;
    manual_price?: number;
    manual_size?: string;
    notes?: string;
}

/**
 * Extracts a clean user-facing error message from Axios or standard errors.
 */
export function extractMachinesError(error: unknown, fallback: string): string {
    const err = error as {
        response?: { data?: { error?: string; message?: string } };
        message?: string;
    };
    return err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;
}

/**
 * Dedicated API service for the Machine Fleet & Model BOM domain.
 */
export class MachinesService {
    static async getMachines(): Promise<IMachine[]> {
        const res = await api.get('/machines');
        return res.data?.data || [];
    }

    static async createMachine(name: string): Promise<IMachine> {
        const res = await api.post('/machines', { name: name.trim() });
        return res.data?.data;
    }

    static async updateMachine(id: string, name: string): Promise<IMachine> {
        const res = await api.put(`/machines/${id}`, { name: name.trim() });
        return res.data?.data;
    }

    static async deleteMachine(id: string): Promise<void> {
        await api.delete(`/machines/${id}`);
    }

    static async reorderMachines(items: { id: string; sort_order: number }[]): Promise<void> {
        await api.put('/machines/reorder', { items });
    }

    static async getMachineModels(machineId: string): Promise<IMachineModel[]> {
        const res = await api.get(`/machines/${machineId}/models`);
        return res.data?.data || [];
    }

    static async createModel(machineId: string, modelNumber: string): Promise<IMachineModel> {
        const res = await api.post(`/machines/${machineId}/models`, {
            model_number: modelNumber.trim(),
        });
        return res.data?.data;
    }

    static async updateModelNumber(modelId: string, modelNumber: string): Promise<IMachineModel> {
        const res = await api.put(`/machines/models/${modelId}`, {
            model_number: modelNumber.trim(),
        });
        return res.data?.data;
    }

    static async updateModelParts(
        modelId: string,
        parts: BOMPartPayload[]
    ): Promise<IMachineModel> {
        const res = await api.put(`/machines/models/${modelId}`, { parts });
        return res.data?.data;
    }

    static async deleteModel(modelId: string): Promise<void> {
        await api.delete(`/machines/models/${modelId}`);
    }

    static async reorderModels(
        machineId: string,
        items: { id: string; sort_order: number }[]
    ): Promise<void> {
        await api.put(`/machines/${machineId}/models/reorder`, { items });
    }

    static async getCompactInventoryParts(): Promise<IInventoryPartRef[]> {
        const res = await api.get('/inventory/items?compact=1');
        return res.data?.data || [];
    }
}
