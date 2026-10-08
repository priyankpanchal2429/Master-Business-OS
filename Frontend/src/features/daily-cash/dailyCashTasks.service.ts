/**
 * Daily Cash Tasks & Checklist Service
 * Handles persistence and lifecycle of Cash Desk daily checklists and routine audits.
 */

export type CashTaskCategory = 'AUDIT' | 'COLLECTION' | 'PAYOUT' | 'CUSTOM';

export interface CashTaskItem {
    id: string;
    title: string;
    completed: boolean;
    category: CashTaskCategory;
    createdAt: string;
    completedAt?: string;
}

export interface TaskCategoryConfig {
    label: string;
    badgeClass: string;
    iconColor: string;
}

export const CASH_TASK_CATEGORIES: Record<CashTaskCategory, TaskCategoryConfig> = {
    AUDIT: {
        label: 'Audit',
        badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
        iconColor: 'text-emerald-500',
    },
    COLLECTION: {
        label: 'Vouchers',
        badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
        iconColor: 'text-sky-500',
    },
    PAYOUT: {
        label: 'Payout',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
        iconColor: 'text-amber-500',
    },
    CUSTOM: {
        label: 'Custom',
        badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20',
        iconColor: 'text-purple-500',
    },
};

const STORAGE_PREFIX = 'daily_cash_tasks_';

const getStorageKey = (dateKey: string): string => `${STORAGE_PREFIX}${dateKey}`;

const generateId = (): string => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Standard daily operational checklist items for cash drawer management
 */
export const DEFAULT_CASH_TASKS: Array<{ title: string; category: CashTaskCategory }> = [
    {
        title: 'Verify Opening Cash & Note Count',
        category: 'AUDIT',
    },
    {
        title: 'Collect & Match Petty Cash Vouchers',
        category: 'COLLECTION',
    },
    {
        title: 'Reconcile Vendor Payout Receipts',
        category: 'PAYOUT',
    },
    {
        title: 'Count Physical Cash for Evening Closing',
        category: 'AUDIT',
    },
    {
        title: 'Lock Safe & Complete Day End Handover',
        category: 'AUDIT',
    },
];

/**
 * Creates default checklist instances with unique IDs and timestamps
 */
export const createDefaultTasks = (): CashTaskItem[] => {
    const now = new Date().toISOString();
    return DEFAULT_CASH_TASKS.map((item) => ({
        id: generateId(),
        title: item.title,
        completed: false,
        category: item.category,
        createdAt: now,
    }));
};

/**
 * Save tasks list to local storage
 */
const saveTasks = (dateKey: string, tasks: CashTaskItem[]): void => {
    try {
        localStorage.setItem(getStorageKey(dateKey), JSON.stringify(tasks));
    } catch (err) {
        console.error(`[DailyCashTasks] Failed to save tasks for ${dateKey}:`, err);
    }
};

/**
 * Retrieve tasks for a specific date (YYYY-MM-DD).
 * If no entry exists for that date, initializes and returns default operational tasks.
 */
export const getTasksForDate = (dateKey: string): CashTaskItem[] => {
    try {
        const raw = localStorage.getItem(getStorageKey(dateKey));
        if (raw !== null) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed;
            }
        }
    } catch (err) {
        console.error(`[DailyCashTasks] Failed to read tasks for ${dateKey}:`, err);
    }

    // Default initialization when no stored data exists
    const initialTasks = createDefaultTasks();
    saveTasks(dateKey, initialTasks);
    return initialTasks;
};

/**
 * Adds a new task for the given date
 */
export const addTask = (
    dateKey: string,
    title: string,
    category: CashTaskCategory = 'CUSTOM'
): CashTaskItem[] => {
    const trimmed = title.trim();
    if (!trimmed) return getTasksForDate(dateKey);

    const current = getTasksForDate(dateKey);
    const newTask: CashTaskItem = {
        id: generateId(),
        title: trimmed,
        completed: false,
        category,
        createdAt: new Date().toISOString(),
    };

    const updated = [...current, newTask];
    saveTasks(dateKey, updated);
    return updated;
};

/**
 * Toggles the completed state of a task
 */
export const toggleTask = (dateKey: string, taskId: string): CashTaskItem[] => {
    const current = getTasksForDate(dateKey);
    const now = new Date().toISOString();

    const updated = current.map((task) => {
        if (task.id === taskId) {
            const nextCompleted = !task.completed;
            return {
                ...task,
                completed: nextCompleted,
                completedAt: nextCompleted ? now : undefined,
            };
        }
        return task;
    });

    saveTasks(dateKey, updated);
    return updated;
};

/**
 * Deletes a single task by ID
 */
export const deleteTask = (dateKey: string, taskId: string): CashTaskItem[] => {
    const current = getTasksForDate(dateKey);
    const updated = current.filter((task) => task.id !== taskId);
    saveTasks(dateKey, updated);
    return updated;
};

/**
 * Resets or re-seeds default operational tasks for the date
 */
export const resetToDefaults = (dateKey: string): CashTaskItem[] => {
    const defaults = createDefaultTasks();
    saveTasks(dateKey, defaults);
    return defaults;
};

/**
 * Clears all tasks for the date
 */
export const clearTasks = (dateKey: string): CashTaskItem[] => {
    const empty: CashTaskItem[] = [];
    saveTasks(dateKey, empty);
    return empty;
};

/**
 * Updates task title or category
 */
export const updateTask = (
    dateKey: string,
    taskId: string,
    updates: Partial<Pick<CashTaskItem, 'title' | 'category'>>
): CashTaskItem[] => {
    const current = getTasksForDate(dateKey);
    const updated = current.map((task) => {
        if (task.id === taskId) {
            return {
                ...task,
                ...updates,
                title: updates.title !== undefined ? updates.title.trim() : task.title,
            };
        }
        return task;
    });
    saveTasks(dateKey, updated);
    return updated;
};
