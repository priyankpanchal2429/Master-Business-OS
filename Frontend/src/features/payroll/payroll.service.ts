import api from '../../services/api';

export interface PayrollPeriod {
    id: string;
    start_date: string;
    end_date: string;
    status: 'DRAFT' | 'PROCESSING' | 'PAID';
}

export interface PayrollRecord {
    id: string;
    employee_id: string;
    base_salary: number;
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    status: 'DRAFT' | 'APPROVED' | 'PAID';
}

export const getPayrollPeriods = async () => {
    const response = await api.get('/payroll');
    return response.data;
};

export const getPayrollPeriodById = async (id: string) => {
    const response = await api.get(`/payroll/${id}`);
    return response.data;
};

export const createPayrollPeriod = async (startDate: string, endDate: string) => {
    const response = await api.post('/payroll', { start_date: startDate, end_date: endDate });
    return response.data;
};

export const finalizePayroll = async (periodId: string) => {
    const response = await api.post(`/payroll/${periodId}/finalize`);
    return response.data;
};
