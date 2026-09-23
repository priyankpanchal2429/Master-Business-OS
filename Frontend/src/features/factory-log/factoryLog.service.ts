import api from '../../services/api';

// --- Type Definitions (mirrors backend model) ---

export type FactoryLogCategory = 'TASK' | 'REMINDER' | 'VISITOR' | 'LABOUR' | 'EVENT';
export type FactoryLogStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type FactoryLogPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface FactoryLogEntry {
    _id: string;
    category: FactoryLogCategory;
    title: string;
    description?: string;
    date: string;
    dueDate?: string;
    status: FactoryLogStatus;
    priority: FactoryLogPriority;

    // Visitor fields
    visitorName?: string;
    visitorPhone?: string;
    visitorCompany?: string;
    visitPurpose?: string;

    // Labour fields
    labourName?: string;
    labourPhone?: string;
    workDescription?: string;
    labourCount?: number;
    amount?: number;
    paymentStatus?: PaymentStatus;
    paymentDate?: string;

    tags: string[];
    createdBy: string;
    createdAt: string;
    updatedAt: string;
}

export interface FactoryLogStats {
    totalEntries: number;
    pendingTasks: number;
    overdueCount: number;
    dueTodayCount: number;
    visitorsThisMonth: number;
    categoryBreakdown: Record<string, number>;
}

export interface FactoryLogFilters {
    category?: FactoryLogCategory;
    status?: FactoryLogStatus;
    priority?: FactoryLogPriority;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

// --- Constants ---
export const CATEGORIES: { value: FactoryLogCategory; label: string }[] = [
    { value: 'TASK', label: 'Task' },
    { value: 'REMINDER', label: 'Reminder' },
    { value: 'VISITOR', label: 'Visitor' },
    { value: 'LABOUR', label: 'Labour' },
    { value: 'EVENT', label: 'Event' },
];

export const STATUSES: { value: FactoryLogStatus; label: string }[] = [
    { value: 'PENDING', label: 'Pending' },
    { value: 'IN_PROGRESS', label: 'In Progress' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'CANCELLED', label: 'Cancelled' },
];

export const PRIORITIES: { value: FactoryLogPriority; label: string }[] = [
    { value: 'LOW', label: 'Low' },
    { value: 'MEDIUM', label: 'Medium' },
    { value: 'HIGH', label: 'High' },
    { value: 'URGENT', label: 'Urgent' },
];

export const PAYMENT_STATUSES: { value: PaymentStatus; label: string }[] = [
    { value: 'UNPAID', label: 'Unpaid' },
    { value: 'PARTIAL', label: 'Partial' },
    { value: 'PAID', label: 'Paid' },
];

// --- API Functions ---

/** Fetch paginated & filtered factory log entries */
export const getEntries = async (filters: FactoryLogFilters = {}): Promise<PaginatedResponse<FactoryLogEntry>> => {
    // Strip undefined/empty values from query params
    const params: Record<string, string> = {};
    Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== '' && value !== null) {
            params[key] = String(value);
        }
    });

    const response = await api.get('/factory-log', { params });
    return { data: response.data.data, pagination: response.data.pagination };
};

/** Fetch dashboard statistics */
export const getStats = async (): Promise<FactoryLogStats> => {
    const response = await api.get('/factory-log/stats');
    return response.data.data;
};

/** Fetch overdue + due-today reminders (for nav badge) */
export const getReminders = async (): Promise<{ data: FactoryLogEntry[]; count: number }> => {
    const response = await api.get('/factory-log/reminders');
    return { data: response.data.data, count: response.data.count };
};

/** Fetch a single entry by ID */
export const getEntryById = async (id: string): Promise<FactoryLogEntry> => {
    const response = await api.get(`/factory-log/${id}`);
    return response.data.data;
};

/** Create a new factory log entry */
export const createEntry = async (data: Partial<FactoryLogEntry>): Promise<FactoryLogEntry> => {
    const response = await api.post('/factory-log', data);
    return response.data.data;
};

/** Update an existing factory log entry */
export const updateEntry = async (id: string, data: Partial<FactoryLogEntry>): Promise<FactoryLogEntry> => {
    const response = await api.put(`/factory-log/${id}`, data);
    return response.data.data;
};

/** Quick status toggle */
export const updateStatus = async (id: string, status: FactoryLogStatus): Promise<FactoryLogEntry> => {
    const response = await api.patch(`/factory-log/${id}/status`, { status });
    return response.data.data;
};

/** Delete an entry */
export const deleteEntry = async (id: string): Promise<void> => {
    await api.delete(`/factory-log/${id}`);
};
