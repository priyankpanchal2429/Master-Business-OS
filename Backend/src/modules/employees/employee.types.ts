import { ISalaryHistoryEntry } from '../../models/Employee';

export interface Employee {
    id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
    created_at: Date;
    updated_at: Date;
    deleted_at?: Date | null;

    // Loan Fields
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    loan_active?: boolean;
    loan_start_date?: Date;
}

export interface CreateEmployeeDTO {
    // Email removed (Auto-generated)
    password: string; // Linked User initial password
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
    // New Fields
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string; // Required by User, but mapped here
    address?: string;
    emergency_contact?: {
        name: string;
        phone: string;
    };
    shift_start_time?: string;
    shift_end_time?: string;

    per_day_salary?: number;
    date_of_birth?: string; // ISO Date String
    break_time?: number;
}

export interface UpdateEmployeeDTO {
    first_name?: string;
    last_name?: string;
    job_title?: string;
    department?: string;
    base_salary?: number;
    status?: 'ACTIVE' | 'INACTIVE' | 'RESIGNED';

    // Loan Update
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    loan_active?: boolean;
    loan_start_date?: Date;

    // Extended Fields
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
    date_of_birth?: string;
    break_time?: number;
    effective_date?: string | Date;
    salary_history?: ISalaryHistoryEntry[];

    // Resignation Fields
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}
