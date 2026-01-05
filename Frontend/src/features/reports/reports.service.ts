import api from '../../services/api';

export const getEmployeeReport = async (params?: any) => {
    const response = await api.get('/reports/employees', { params });
    return response.data;
};

export const getPayrollReport = async (params?: any) => {
    const response = await api.get('/reports/payroll', { params });
    return response.data;
};

export const getInventoryReport = async () => {
    const response = await api.get('/reports/inventory');
    return response.data;
};

export const getAuditLogs = async (params?: any) => {
    const response = await api.get('/reports/audit', { params });
    return response.data;
};

export const getDashboardStats = async () => {
    const response = await api.get('/reports/dashboard');
    return response.data.data;
};
