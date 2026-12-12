/**
 * Date Utility for MasterOS
 * Enforces strict Indian standard date formatting (DD/MM/YYYY or DD-MM-YYYY)
 * across the entire application as the single source of truth.
 */

export interface DateFormatOptions {
    separator?: '/' | '-'; // Default is '/' -> DD/MM/YYYY
    shortYear?: boolean; // If true, outputs DD/MM/YY instead of DD/MM/YYYY
    withWeekday?: boolean; // e.g. "Mon, 16/11/2026"
    fallback?: string; // Fallback string if invalid or null, default '—'
}

const SHORT_MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
] as const;

/**
 * Parses Date objects, epoch timestamps, YYYY-MM-DD, DD/MM/YYYY, or ISO strings into a local Date
 * without UTC off-by-one shifts on plain calendar date strings.
 */
function parseFlexibleDateInput(dateInput?: string | number | Date | null): Date | null {
    if (!dateInput) return null;

    let d: Date;
    if (typeof dateInput === 'number') {
        d = new Date(dateInput);
    } else if (typeof dateInput === 'string') {
        const clean = dateInput.trim();
        if (!clean) return null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
            const [y, m, day] = clean.split('-').map(Number);
            d = new Date(y, m - 1, day);
        } else if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(clean)) {
            const parsedIso = parseIndianDate(clean);
            if (!parsedIso) return null;
            const [y, m, day] = parsedIso.split('-').map(Number);
            d = new Date(y, m - 1, day);
        } else {
            d = new Date(clean);
        }
    } else {
        d = dateInput;
    }

    return isNaN(d.getTime()) ? null : d;
}

/**
 * Formats any Date object, ISO string, timestamp number, or YYYY-MM-DD string into Indian format DD/MM/YYYY (default) or DD-MM-YYYY.
 * Handles edge cases, invalid dates, and timezone consistency.
 */
export const formatIndianDate = (
    dateInput?: string | number | Date | null,
    options?: DateFormatOptions
): string => {
    const fallback = options?.fallback ?? '—';
    const d = parseFlexibleDateInput(dateInput);
    if (!d) return fallback;

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const fullYear = d.getFullYear();
    const yearStr = options?.shortYear ? String(fullYear).slice(-2) : String(fullYear);
    const sep = options?.separator || '/';

    const formatted = `${day}${sep}${month}${sep}${yearStr}`;

    if (options?.withWeekday) {
        const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
        return `${weekday}, ${formatted}`;
    }

    return formatted;
};

/**
 * Formats any valid date input strictly into DD-MMM-YYYY (e.g. "08-Dec-2026").
 */
export const formatDdMmmYyyy = (
    dateInput?: string | number | Date | null,
    fallback = '—'
): string => {
    const d = parseFlexibleDateInput(dateInput);
    if (!d) return fallback;

    const day = String(d.getDate()).padStart(2, '0');
    const monthName = SHORT_MONTHS[d.getMonth()];
    return `${day}-${monthName}-${d.getFullYear()}`;
};

/**
 * Converts a standard YYYY-MM-DD string directly to DD/MM/YYYY display string
 */
export const formatToIndianDisplay = (
    dateInput?: string | number | Date | null,
    separator: '/' | '-' = '/'
): string => {
    return formatIndianDate(dateInput, { separator, fallback: '' });
};

/**
 * Parses user input in Indian format (DD/MM/YYYY, DD-MM-YYYY, or DDMMYYYY) into ISO YYYY-MM-DD.
 * Returns null if the date is invalid or incomplete.
 */
export const parseIndianDate = (input?: string | null): string | null => {
    if (!input || typeof input !== 'string') return null;
    const clean = input.trim();
    if (!clean) return null;

    let day = 0;
    let month = 0;
    let year = 0;

    // Match DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    const delimiterMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (delimiterMatch) {
        day = parseInt(delimiterMatch[1], 10);
        month = parseInt(delimiterMatch[2], 10);
        let rawYear = parseInt(delimiterMatch[3], 10);
        if (delimiterMatch[3].length === 2) {
            rawYear = rawYear < 70 ? 2000 + rawYear : 1900 + rawYear;
        }
        year = rawYear;
    } else {
        // Match raw 8 digits: DDMMYYYY
        const raw8Match = clean.match(/^(\d{2})(\d{2})(\d{4})$/);
        if (raw8Match) {
            day = parseInt(raw8Match[1], 10);
            month = parseInt(raw8Match[2], 10);
            year = parseInt(raw8Match[3], 10);
        } else {
            return null;
        }
    }

    if (month < 1 || month > 12) return null;
    if (year < 1900 || year > 2100) return null;

    // Check calendar days per month
    const daysInMonth = new Date(year, month, 0).getDate();
    if (day < 1 || day > daysInMonth) return null;

    const yStr = String(year);
    const mStr = String(month).padStart(2, '0');
    const dStr = String(day).padStart(2, '0');
    return `${yStr}-${mStr}-${dStr}`;
};

/**
 * Validates whether a given string is a valid Indian date (DD/MM/YYYY or DD-MM-YYYY)
 */
export const isValidIndianDate = (input?: string | null): boolean => {
    return parseIndianDate(input) !== null;
};

/**
 * Returns date range string in Indian format: e.g. "16/11/2026 to 26/10/2027"
 */
export const formatIndianDateRange = (
    startDate?: string | number | Date | null,
    endDate?: string | number | Date | null,
    options?: DateFormatOptions
): string => {
    const startStr = formatIndianDate(startDate, options);
    const endStr = endDate ? formatIndianDate(endDate, options) : 'Ongoing';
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

/**
 * Converts a 24h "HH:mm" (or "HH:mm:ss"), 12h "hh:mm AM/PM", Date object, or ISO timestamp
 * strictly into 12-hour "h:mm AM/PM" format (or "hh:mm AM/PM" when padHours = true).
 * Serves as the single source of truth for 12-hour time display across the app.
 */
export const formatTime12Hour = (
    timeInput?: string | number | Date | null,
    fallback = '',
    padHours = false
): string => {
    if (timeInput === null || timeInput === undefined) return fallback;

    let hours24: number | null = null;
    let minutes: number | null = null;

    if (typeof timeInput === 'string') {
        const clean = timeInput.trim();
        if (!clean || clean === '-' || clean === '—') return fallback;

        const match12h = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
        if (match12h) {
            const h12 = Number(match12h[1]);
            const m = Number(match12h[2]);
            const period = match12h[3].toUpperCase();
            if (h12 >= 1 && h12 <= 12 && m >= 0 && m <= 59) {
                hours24 = period === 'PM' ? (h12 === 12 ? 12 : h12 + 12) : (h12 === 12 ? 0 : h12);
                minutes = m;
            }
        } else {
            const match24h = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
            if (match24h) {
                const h = Number(match24h[1]);
                const m = Number(match24h[2]);
                if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
                    hours24 = h;
                    minutes = m;
                }
            } else {
                const parsed = new Date(clean);
                if (!Number.isNaN(parsed.getTime())) {
                    hours24 = parsed.getHours();
                    minutes = parsed.getMinutes();
                }
            }
        }
    } else {
        const parsed = timeInput instanceof Date ? timeInput : new Date(timeInput);
        if (!Number.isNaN(parsed.getTime())) {
            hours24 = parsed.getHours();
            minutes = parsed.getMinutes();
        }
    }

    if (hours24 === null || minutes === null) {
        return typeof timeInput === 'string' && timeInput.trim() ? timeInput.trim() : fallback;
    }

    const period = hours24 >= 12 ? 'PM' : 'AM';
    const hour12 = hours24 % 12 || 12;
    const hourStr = padHours ? String(hour12).padStart(2, '0') : String(hour12);
    const minStr = String(minutes).padStart(2, '0');
    return `${hourStr}:${minStr} ${period}`;
};

/**
 * Returns today's date string (YYYY-MM-DD) in IST (+05:30), matching backend attendance boundaries.
 */
export function getTodayIstDateIso(now: Date = new Date()): string {
    const istMs = now.getTime() + 5.5 * 3600 * 1000;
    return new Date(istMs).toISOString().split('T')[0];
}

/**
 * Parses a plain YYYY-MM-DD calendar key into local midnight (00:00:00) without UTC shifts.
 */
export function parseLocalDateKey(dateStr?: string | null): Date | null {
    if (!dateStr) return null;
    const clean = dateStr.trim().split('T')[0];
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(year, month - 1, day);
    if (
        Number.isNaN(dt.getTime()) ||
        dt.getFullYear() !== year ||
        dt.getMonth() !== month - 1 ||
        dt.getDate() !== day
    ) {
        return null;
    }
    return dt;
}

/**
 * Returns whole calendar days from `fromDate` (local date) to `targetDateStr` (YYYY-MM-DD).
 * Returns 0 on the target date itself without +5.5h UTC ceiling bias.
 */
export function getDaysUntilLocalDate(targetDateStr: string, fromDate: Date = new Date()): number | null {
    const target = parseLocalDateKey(targetDateStr);
    if (!target) return null;
    const fromMidnight = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    return Math.round((target.getTime() - fromMidnight.getTime()) / (1000 * 60 * 60 * 24));
}
