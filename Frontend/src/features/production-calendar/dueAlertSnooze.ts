export const PRODUCTION_DUE_ALERT_SNOOZE_KEY = 'dashboard_productionDueAlert_dismissedUntil';
export const PRODUCTION_DUE_ALERT_SNOOZE_MS = 60 * 60 * 1000;

/**
 * Returns milliseconds remaining in the 1-hour dismiss window, or 0 if not snoozed or expired.
 */
export function getDueAlertSnoozeRemainingMs(
    storageKey: string = PRODUCTION_DUE_ALERT_SNOOZE_KEY,
    nowMs: number = Date.now(),
): number {
    if (typeof window === 'undefined') return 0;
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return 0;
        const dismissedUntil = Number(raw);
        if (!Number.isFinite(dismissedUntil) || dismissedUntil <= nowMs) {
            window.localStorage.removeItem(storageKey);
            return 0;
        }
        return dismissedUntil - nowMs;
    } catch {
        return 0;
    }
}

/**
 * Persists a 1-hour dismiss deadline from `nowMs` and returns the snooze duration in milliseconds.
 */
export function snoozeDueAlertForOneHour(
    storageKey: string = PRODUCTION_DUE_ALERT_SNOOZE_KEY,
    nowMs: number = Date.now(),
): number {
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(storageKey, String(nowMs + PRODUCTION_DUE_ALERT_SNOOZE_MS));
        } catch {
            // Ignore storage quota / privacy mode errors
        }
    }
    return PRODUCTION_DUE_ALERT_SNOOZE_MS;
}

/**
 * Clears any persisted due-alert dismiss timestamp.
 */
export function clearDueAlertSnooze(
    storageKey: string = PRODUCTION_DUE_ALERT_SNOOZE_KEY,
): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(storageKey);
    } catch {
        // Ignore storage errors
    }
}
