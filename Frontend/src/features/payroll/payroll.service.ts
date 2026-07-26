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
    first_name: string;
    last_name: string;
    email: string;
    job_title: string;
    department: string;
    employee_status: string;
    base_salary: number;
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    status: 'DRAFT' | 'APPROVED' | 'PAID';
    opening_loan_balance?: number;
}

export const getPayrollPeriods = async () => {
    const response = await api.get('/payroll/periods');
    return response.data;
};

export const getPayrollPeriodById = async (id: string) => {
    // Maps to backend: getPayslips for a period (run details)
    const response = await api.get(`/payroll/runs/${id}`);
    return response.data;
};

export const createPayrollPeriod = async (startDate: string, endDate: string) => {
    const response = await api.post('/payroll/periods', { start_date: startDate, end_date: endDate });
    return response.data;
};

export const finalizePayroll = async (periodId: string) => {
    const response = await api.post(`/payroll/runs/${periodId}/finalize`);
    return response.data;
};

export const calculateRun = async (periodId: string) => {
    const response = await api.post('/payroll/runs/calculate', { periodId });
    return response.data;
};

import { DailyWorkRecord, AdvanceEntry } from './salary-utils';

export interface TimesheetStats {
    base: number;
    additions: number;
    deductions: number;
    net: number;
}

export const saveTimesheet = async (
    recordId: string,
    timesheet: DailyWorkRecord[],
    stats: TimesheetStats,
    advance_entries?: AdvanceEntry[],
    manualAdjustments?: { manual_additions: number; manual_deductions: number; manual_reason: string }
) => {
    const res = await api.post(`/payroll/payslip/${recordId}/timesheet`, {
        timesheet,
        stats,
        advance_entries,
        ...(manualAdjustments || {})
    });
    return res.data;
};

export const updatePayrollRecord = async (recordId: string, data: Partial<PayrollRecord>) => {
    const response = await api.put(`/payroll/payslip/${recordId}`, data);
    return response.data;
};

export const ensurePayrollRecord = async (periodId: string, employeeId: string) => {
    const response = await api.post('/payroll/record/ensure', { periodId, employeeId });
    return response.data;
};

export const getDashboardStats = async () => {
    const response = await api.get(`/payroll/dashboard-stats?_=${Date.now()}`);
    return response.data;
};
export const getPayrollEmployees = async (periodStartDate?: string) => {
    const params = periodStartDate ? `?periodStartDate=${periodStartDate}` : '';
    const response = await api.get(`/payroll/employees${params}`);
    return response.data;
};

export const getAttendanceLogs = async (periodId: string) => {
    const response = await api.get(`/payroll/attendance?periodId=${periodId}`);
    return response.data;
};

export const fetchKioskAttendanceLogs = async (employeeId: string, startDate: string, endDate: string) => {
    // We already have GET /api/attendance/logs which takes ?startDate & endDate
    // We can filter by employee on the frontend or backend
    const response = await api.get(`/attendance/logs?startDate=${startDate}&endDate=${endDate}`);
    // We will filter by employeeId in the UI since the current endpoint returns all logs for the date range
    return response.data.filter((log: any) => log.employeeId?._id === employeeId || log.employeeId === employeeId);
};

export const getEmployeeAvatarUrl = (id: string) => `/employees/${id}/avatar`; // Direct API call for fetching

// getUnpaidObligations removed as per cleanup task

export const getSettlement = async (employeeId: string) => {
    const response = await api.get(`/payroll/settlement/${employeeId}`);
    return response.data;
};

export const getArchiveStats = async (employeeId: string) => {
    const response = await api.get(`/employees/${employeeId}/archive/stats`);
    return response.data;
};

export const logArchiveDownload = async (employeeId: string) => {
    const response = await api.post(`/employees/${employeeId}/archive/log`);
    return response.data;
};

export const getEmployeeAttendanceHistory = async (employeeId: string) => {
    const response = await api.get(`/payroll/employees/${employeeId}/attendance-history`);
    return response.data;
};

export const getEmployeePayslipsHistory = async (employeeId: string) => {
    const response = await api.get(`/payroll/employees/${employeeId}/payslips-history`);
    return response.data;
};

export const getPayrollRecord = async (recordId: string) => {
    const response = await api.get(`/payroll/record/${recordId}`);
    return response.data;
};
