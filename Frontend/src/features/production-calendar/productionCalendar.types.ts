import type { IndianHolidayEntry } from '../payroll/holiday-utils';

export type ProductionOrderStatus = 'ACTIVE' | 'COMPLETED';

export interface ProductionOrder {
    _id: string;
    customer_name: string;
    phone_number: string;
    location: string;
    start_date: string; // YYYY-MM-DD
    expected_completion_date: string; // YYYY-MM-DD
    notes: string;
    status: ProductionOrderStatus;
    completed_at: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export interface ProductionOrderInput {
    customer_name: string;
    phone_number: string;
    location: string;
    start_date: string;
    expected_completion_date: string;
    notes: string;
}

export interface FactoryHoliday {
    _id: string;
    date: string; // YYYY-MM-DD
    name: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface FactoryHolidayInput {
    date: string;
    name: string;
    notes?: string;
}

export interface ProductionCalendarOverview {
    orders: ProductionOrder[];
    holidays: FactoryHoliday[];
}

export type OrderUrgencyLevel = 'COMPLETED' | 'OVERDUE' | 'DUE_TODAY' | 'APPROACHING' | 'SCHEDULED';

export interface OrderCountdownInfo {
    workingDaysRemaining: number;
    paddedCountdown: string;
    urgency: OrderUrgencyLevel;
    badgeLabel: string;
}

export interface OrderWithCountdown {
    order: ProductionOrder;
    countdown: OrderCountdownInfo;
}

export interface DayHolidayInfo {
    dateStr: string;
    isSunday: boolean;
    statutoryHolidays: IndianHolidayEntry[];
    nationalHoliday: IndianHolidayEntry | null;
    gujaratHoliday: IndianHolidayEntry | null;
    customHoliday: FactoryHoliday | null;
    isHoliday: boolean;
    isNonWorking: boolean;
    labels: string[];
}

export interface CalendarGridCell {
    dateStr: string;
    dayNumber: number;
    inCurrentMonth: boolean;
    isSunday: boolean;
}

export interface ProductionCalendarSummary {
    dueThisWeekCount: number;
    overdueCount: number;
    completedCount: number;
    activeCount: number;
    dueTodayCount: number;
    approachingOrders: OrderWithCountdown[];
    overdueOrders: OrderWithCountdown[];
    upcomingDeadlines: OrderWithCountdown[];
}
