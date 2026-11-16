import api from '../../services/api';

export interface Employee {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    job_title?: string;
    department?: string;
    date_of_joining: string;
    base_salary: number;
    currency?: string;
    salary_frequency?: 'BI-WEEKLY' | 'MONTHLY';
    status: 'ACTIVE' | 'INACTIVE' | 'RESIGNED';
    role?: string;
    sequence?: number;
    // Extended properties
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    emergency_contact?: {
        name: string;
        phone: string;
    };
    shift_start_time?: string;
    shift_end_time?: string;

    per_day_salary?: number;
    salary_history?: {
        amount: number;
        effective_date: string;
        created_at: string;
    }[];
    date_of_birth?: string;
    break_time?: number; // minutes

    // Resignation Fields
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;

    // Loan Fields
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    loan_active?: boolean;
    loan_start_date?: string;
}

export const getEmployees = async () => {
    const response = await api.get('/employees');
    return response.data.data;
};

export const getEmployeeById = async (id: string) => {
    const response = await api.get(`/employees/${id}`);
    return response.data.data;
};

export const createEmployee = async (data: Partial<Employee>) => {
    const response = await api.post('/employees', data);
    try {
        localStorage.setItem('payroll_emp_cache_version', Date.now().toString());
    } catch { /* ignore */ }
    return response.data.data;
};

export const updateEmployee = async (id: string, data: Partial<Employee>) => {
    const response = await api.put(`/employees/${id}`, data);
    try {
        localStorage.setItem('payroll_emp_cache_version', Date.now().toString());
    } catch { /* ignore */ }
    return response.data.data;
};

export const deleteEmployee = async (id: string) => {
    const response = await api.delete(`/employees/${id}`);
    return response.data;
};

export const reorderEmployees = async (orderedIds: string[]) => {
    const response = await api.put('/employees/reorder', { orderedIds });
    return response.data;
};
