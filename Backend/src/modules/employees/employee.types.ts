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
}

export interface CreateEmployeeDTO {
    email: string; // Linked User
    password: string; // Linked User initial password
    role: 'OWNER' | 'ADMIN' | 'STAFF';
    first_name: string;
    last_name: string;
    job_title?: string;
    department?: string;
    base_salary: number;
}

export interface UpdateEmployeeDTO {
    first_name?: string;
    last_name?: string;
    job_title?: string;
    department?: string;
    base_salary?: number;
    // Status is on User table, handled separately or implicitly? 
    // Requirement says "Status changes recorded". We'll assume User status update if needed, but here focusing on Employee fields.
}
