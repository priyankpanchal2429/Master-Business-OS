export interface PayrollPeriod {
    id: string;
    start_date: string; // ISO Date
    end_date: string;   // ISO Date
    status: 'OPEN' | 'LOCKED' | 'PAID';
    created_at: Date;
    updated_at: Date;
}

export interface PayrollRecord {
    id: string;
    payroll_period_id: string;
    employee_id: string;
    base_salary: string; // Decimal string from PG
    total_additions: string;
    total_deductions: string;
    net_pay: string;
    status: 'DRAFT' | 'APPROVED' | 'PAID';
    created_at: Date;
    updated_at: Date;
}

export interface CreatePeriodDTO {
    start_date: string;
    end_date: string;
}

export interface UpdateRecordDTO {
    total_additions?: number;
    total_deductions?: number;
    status?: 'DRAFT' | 'APPROVED' | 'PAID';
}
