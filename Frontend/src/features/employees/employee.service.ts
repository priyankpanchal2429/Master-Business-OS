import api from '../../services/api';

export interface Employee {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: 'OWNER' | 'ADMIN' | 'STAFF';
    job_title?: string;
    department?: string;
    date_of_joining: string;
    base_salary: number;
    status: 'ACTIVE' | 'INACTIVE';
}

export const getEmployees = async () => {
    const response = await api.get('/employees');
    return response.data; // Assumes backend returns { data: [...] } or [...]
};

export const getEmployeeById = async (id: string) => {
    const response = await api.get(`/employees/${id}`);
    return response.data;
};

export const createEmployee = async (data: Partial<Employee>) => {
    const response = await api.post('/employees', data);
    return response.data;
};

export const updateEmployee = async (id: string, data: Partial<Employee>) => {
    const response = await api.put(`/employees/${id}`, data);
    return response.data;
};
