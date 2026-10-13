import api from './api';

export type BusinessYearStatus = 'ACTIVE' | 'CLOSED' | 'UPCOMING';

export interface BusinessYearItem {
    _id: string;
    name: string;
    startDate: string;
    endDate: string | null;
    status: BusinessYearStatus;
    freezeStartDate?: string | null;
    freezeEndDate?: string | null;
    isCurrent: boolean;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface FreezeStatus {
    isFrozen: boolean;
    freezeName?: string;
    resumeDate?: string | null;
}

export interface BusinessYearResponse {
    years: BusinessYearItem[];
    activeYear: BusinessYearItem | null;
    freezeStatus: FreezeStatus;
}

export const businessYearService = {
    /**
     * Get all business years, the active year, and freeze status
     */
    async getAllYears(): Promise<BusinessYearResponse> {
        const response = await api.get('/business-years');
        return response.data.data;
    },

    /**
     * Get active year and freeze status
     */
    async getActiveYear(): Promise<{ activeYear: BusinessYearItem | null; freezeStatus: FreezeStatus }> {
        const response = await api.get('/business-years/active');
        return response.data.data;
    },

    /**
     * Create a new business year
     */
    async createYear(data: {
        name: string;
        startDate: string;
        endDate?: string | null;
        freezeStartDate?: string | null;
        freezeEndDate?: string | null;
        notes?: string;
    }): Promise<BusinessYearItem> {
        const response = await api.post('/business-years', data);
        return response.data.data;
    },

    /**
     * Update an existing business year
     */
    async updateYear(
        id: string,
        data: {
            name?: string;
            startDate?: string;
            endDate?: string | null;
            freezeStartDate?: string | null;
            freezeEndDate?: string | null;
            notes?: string;
            status?: BusinessYearStatus;
        }
    ): Promise<BusinessYearItem> {
        const response = await api.put(`/business-years/${id}`, data);
        return response.data.data;
    },

    /**
     * Switch the currently active operational year
     */
    async activateYear(id: string): Promise<BusinessYearItem> {
        const response = await api.post(`/business-years/${id}/activate`);
        return response.data.data;
    },

    /**
     * Check if a specific date or today is in a freeze window
     */
    async checkFreeze(dateStr?: string): Promise<FreezeStatus> {
        const params = dateStr ? { date: dateStr } : {};
        const response = await api.get('/business-years/freeze-status', { params });
        return response.data.data;
    },
};
