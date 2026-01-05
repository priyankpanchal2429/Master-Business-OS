export interface DateRangeDto {
    startDate?: string; // ISO Date 2025-01-01
    endDate?: string;   // ISO Date
}

export interface PaginationDto {
    page?: number;
    limit?: number;
}

export interface EmployeeReportParams extends PaginationDto {
    department?: string;
    status?: string; // Active/Inactive (via User)
}

export interface AuditReportParams extends PaginationDto, DateRangeDto {
    target_table?: string;
    action_type?: string;
    actor_id?: string;
}

export interface PayrollReportParams extends DateRangeDto {
    period_id?: string;
}

// Response Types
export interface PaginatedResult<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
}
