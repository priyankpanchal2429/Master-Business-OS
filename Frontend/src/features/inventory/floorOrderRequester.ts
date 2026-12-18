export const FLOOR_ORDER_REQUESTER_STORAGE_KEY = 'floor_order_requester_name_v1';

interface RawEmployeeLike {
    name?: string;
    first_name?: string;
    last_name?: string;
    status?: string;
    deleted_at?: string | null;
}

/**
 * Extracts clean, deduplicated, sorted active employee names from either raw backend
 * records (`first_name` / `last_name`) or mapped UI employee rows (`name`).
 */
export function extractActiveEmployeeNames(rawList: unknown): string[] {
    if (!Array.isArray(rawList)) return [];

    const deduped = new Map<string, string>();
    for (const entry of rawList) {
        if (!entry || typeof entry !== 'object') continue;
        const emp = entry as RawEmployeeLike;
        if (emp.deleted_at) continue;

        const status = (emp.status || 'ACTIVE').trim().toUpperCase();
        if (status !== 'ACTIVE') continue;

        const fullName = (
            emp.name ||
            [emp.first_name, emp.last_name].filter(Boolean).join(' ')
        )
            .trim()
            .replace(/\s+/g, ' ');
        if (!fullName) continue;

        const key = fullName.toLowerCase();
        if (!deduped.has(key)) {
            deduped.set(key, fullName);
        }
    }

    return Array.from(deduped.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Replaces blank strings or email addresses with `'Unknown'` so company login emails
 * never leak onto floor order cards or lock-screen notifications.
 */
export function sanitizeRequesterLabel(value?: string | null): string {
    const cleaned = (value || '').trim().replace(/\s+/g, ' ');
    if (!cleaned || cleaned.includes('@')) {
        return 'Unknown';
    }
    return cleaned;
}

export function readSavedRequesterName(): string {
    if (typeof window === 'undefined') return '';
    try {
        const raw = (window.localStorage.getItem(FLOOR_ORDER_REQUESTER_STORAGE_KEY) || '').trim();
        if (!raw || raw.includes('@') || raw.toLowerCase() === 'unknown') {
            return '';
        }
        return raw;
    } catch {
        return '';
    }
}

export function writeSavedRequesterName(name: string): void {
    if (typeof window === 'undefined') return;
    const cleaned = name.trim().replace(/\s+/g, ' ');
    try {
        if (cleaned && !cleaned.includes('@') && cleaned.toLowerCase() !== 'unknown') {
            window.localStorage.setItem(FLOOR_ORDER_REQUESTER_STORAGE_KEY, cleaned);
        } else {
            window.localStorage.removeItem(FLOOR_ORDER_REQUESTER_STORAGE_KEY);
        }
    } catch {
        // Ignore storage quota/privacy mode errors
    }
}

export function resolveFallbackRequesterName(savedName?: string | null): string {
    return sanitizeRequesterLabel(savedName);
}
