import type { ChipColor } from '@/components/base/badges/chip';
import type { Employee } from './employee.service';
import { formatTime12Hour } from '../../utils/dateUtils';

export type EmployeeStatus = 'Active' | 'Inactive' | 'Resigned';

/** Shared semantic badge and status-dot tokens across Employee table and card views. */
export const EMPLOYEE_STATUS_STYLE: Record<
    EmployeeStatus,
    { chipColor: ChipColor; dotColor: 'green' | 'yellow' | 'indigo' }
> = {
    Active: { chipColor: 'lime', dotColor: 'green' },
    Inactive: { chipColor: 'yellow', dotColor: 'yellow' },
    Resigned: { chipColor: 'rose', dotColor: 'indigo' },
};

export interface UIEmployee {
    id: string;
    first_name: string;
    last_name: string;
    name: string;
    role: string;
    status: EmployeeStatus;
    department: string;
    email: string;
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: string;
    per_day_salary?: string;
    salary_history?: unknown[];
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    hasActiveLoan?: boolean;
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}

export interface BackendEmployee {
    id?: string;
    _id?: string;
    first_name: string;
    last_name: string;
    job_title?: string;
    role?: string;
    status: string;
    department?: string;
    email: string;
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    per_day_salary?: number;
    salary_history?: unknown[];
    emergency_contact?: {
        name: string;
        phone: string;
    };
    loan_active?: boolean;
    loan_balance_amount?: number;
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}

/** Normalizes backend employee payloads into the UI model. */
export const mapEmployees = (
    data: BackendEmployee[] | { data?: BackendEmployee[] } | null | undefined,
): UIEmployee[] => {
    const list = Array.isArray(data) ? data : (data?.data ?? []);
    return list.map((e) => {
        const firstName = e.first_name || '';
        const lastName = e.last_name || '';
        const status: EmployeeStatus =
            e.status === 'ACTIVE'
                ? 'Active'
                : e.status === 'RESIGNED'
                  ? 'Resigned'
                  : 'Inactive';

        return {
            id: e.id || e._id || '',
            first_name: firstName,
            last_name: lastName,
            name: `${firstName} ${lastName}`.trim(),
            role: e.job_title || e.role || '',
            status,
            department: e.department || 'General',
            email: e.email || '',
            profile_picture: e.profile_picture,
            biometric_id: e.biometric_id,
            mobile_number: e.mobile_number,
            address: e.address,
            date_of_birth: e.date_of_birth,
            shift_start_time: e.shift_start_time,
            shift_end_time: e.shift_end_time,
            break_time: e.break_time?.toString(),
            per_day_salary: e.per_day_salary?.toString(),
            salary_history: e.salary_history,
            emergency_contact_name: e.emergency_contact?.name,
            emergency_contact_phone: e.emergency_contact?.phone,
            hasActiveLoan: e.loan_active === true || (e.loan_balance_amount || 0) > 0,
            resign_date: e.resign_date,
            last_working_day: e.last_working_day,
            resignation_reason: e.resignation_reason,
        };
    });
};

/** Converts a UIEmployee into the initialData shape expected by HireEmployeeModal. */
export const toEmployeeFormData = (emp: UIEmployee): Partial<Employee> => {
    const nameParts = emp.name.trim().split(/\s+/).filter(Boolean);
    const first_name = emp.first_name || nameParts[0] || '';
    const last_name = emp.last_name || nameParts.slice(1).join(' ') || '';

    return {
        id: emp.id,
        first_name,
        last_name,
        role: emp.role,
        status: emp.status === 'Active' ? 'ACTIVE' : emp.status === 'Resigned' ? 'RESIGNED' : 'INACTIVE',
        department: emp.department,
        email: emp.email,
        profile_picture: emp.profile_picture,
        biometric_id: emp.biometric_id,
        mobile_number: emp.mobile_number,
        address: emp.address,
        date_of_birth: emp.date_of_birth,
        shift_start_time: emp.shift_start_time,
        shift_end_time: emp.shift_end_time,
        break_time: emp.break_time ? Number(emp.break_time) : 60,
        per_day_salary: emp.per_day_salary ? Number(emp.per_day_salary) : 0,
        salary_history: emp.salary_history as Employee['salary_history'],
        emergency_contact: {
            name: emp.emergency_contact_name || '',
            phone: emp.emergency_contact_phone || '',
        },
    };
};

/** Formats a 24h HH:mm string into 12-hour AM/PM time. */
export const formatTo12Hour = (time?: string): string => formatTime12Hour(time, '');

/** Formats shift start/end times into a display range. */
export const formatShiftRange = (start?: string, end?: string, emptyLabel = '—'): string => {
    if (!start) return emptyLabel;
    return `${formatTo12Hour(start)} – ${end ? formatTo12Hour(end) : '?'}`;
};

/** Formats per-day salary in INR locale. */
export const formatPerDayPay = (amount?: string, emptyLabel = '—'): string => {
    if (!amount) return emptyLabel;
    const num = Number(amount);
    if (Number.isNaN(num)) return emptyLabel;
    return `₹${num.toLocaleString('en-IN')}`;
};

/** Extracts up to 2 uppercase initials for avatar fallbacks. */
export const getEmployeeInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

/** Collects sorted unique department names from employees. */
export const getDepartmentOptions = (employees: UIEmployee[]): string[] => {
    const unique = new Set<string>();
    for (const emp of employees) {
        if (emp.department) unique.add(emp.department);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
};
