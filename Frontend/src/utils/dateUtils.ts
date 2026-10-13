/**
 * Date Utility for MasterOS
 * Enforces strict Indian standard date formatting (DD-MM-YYYY / DD-MM-YY)
 * across the entire application as the single source of truth.
 */

export interface DateFormatOptions {
    shortYear?: boolean; // If true, outputs DD-MM-YY instead of DD-MM-YYYY
    withWeekday?: boolean; // e.g. "Mon, 27-10-2025"
}

/**
 * Formats any Date object, ISO string, or YYYY-MM-DD string into Indian format DD-MM-YYYY or DD-MM-YY.
 * Handles edge cases, invalid dates, and timezone consistency.
 */
export const formatIndianDate = (
    dateInput?: string | Date | null,
    options?: DateFormatOptions
): string => {
    if (!dateInput) return '—';

    let d: Date;
    if (typeof dateInput === 'string') {
        // If string is YYYY-MM-DD, parse parts directly to avoid UTC offset shifting
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
            const [y, m, day] = dateInput.split('-').map(Number);
            d = new Date(y, m - 1, day);
        } else {
            d = new Date(dateInput);
        }
    } else {
        d = dateInput;
    }

    if (isNaN(d.getTime())) return '—';

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const fullYear = d.getFullYear();
    const yearStr = options?.shortYear ? String(fullYear).slice(-2) : String(fullYear);

    const formatted = `${day}-${month}-${yearStr}`;

    if (options?.withWeekday) {
        const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
        return `${weekday}, ${formatted}`;
    }

    return formatted;
};

/**
 * Returns date range string in Indian format: e.g. "27-10-2025 to 05-11-2026"
 */
export const formatIndianDateRange = (
    startDate?: string | Date | null,
    endDate?: string | Date | null
): string => {
    const startStr = formatIndianDate(startDate);
    const endStr = endDate ? formatIndianDate(endDate) : 'Ongoing';
    return `${startStr} to ${endStr}`;
};

/**
 * Standard YYYY-MM-DD storage key helper for database queries
 */
export const toDateKey = (date: Date = new Date()): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

/**
 * Checks if a given date falls strictly between start and end (inclusive)
 */
export const isDateWithinRange = (
    dateToCheck: Date | string,
    startDate?: Date | string | null,
    endDate?: Date | string | null
): boolean => {
    if (!dateToCheck || !startDate) return false;
    const target = new Date(dateToCheck).getTime();
    const start = new Date(startDate).getTime();
    if (target < start) return false;
    if (endDate) {
        const end = new Date(endDate).getTime();
        if (target > end) return false;
    }
    return true;
};
