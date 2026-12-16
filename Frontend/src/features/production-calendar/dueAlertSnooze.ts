import { useCallback, useEffect, useState } from 'react';

export const PRODUCTION_DUE_ALERT_SNOOZE_KEY = 'dashboard_productionDueAlert_dismissedUntil';
export const ELECTRICITY_ALERT_SNOOZE_KEY = 'dashboard_electricityAlert_dismissedUntil';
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

/**
 * Shared React hook managing a 1-hour localStorage-backed dismiss window
 * with automatic wakeup when the snooze expires or the tab regains focus.
 */
export function useAlertSnooze(storageKey: string): [boolean, () => void] {
    const [dismissed, setDismissed] = useState<boolean>(
        () => getDueAlertSnoozeRemainingMs(storageKey) > 0,
    );

    useEffect(() => {
        if (!dismissed) return;

        let timeoutId: number | undefined;
        const scheduleReopen = () => {
            if (timeoutId !== undefined) {
                window.clearTimeout(timeoutId);
            }
            const remaining = getDueAlertSnoozeRemainingMs(storageKey);
            if (remaining <= 0) {
                setDismissed(false);
                return;
            }
            timeoutId = window.setTimeout(() => {
                if (getDueAlertSnoozeRemainingMs(storageKey) <= 0) {
                    setDismissed(false);
                } else {
                    scheduleReopen();
                }
            }, remaining);
        };

        const syncSnooze = () => {
            if (document.visibilityState === 'visible') {
                scheduleReopen();
            }
        };

        scheduleReopen();
        document.addEventListener('visibilitychange', syncSnooze);
        window.addEventListener('focus', scheduleReopen);

        return () => {
            if (timeoutId !== undefined) {
                window.clearTimeout(timeoutId);
            }
            document.removeEventListener('visibilitychange', syncSnooze);
            window.removeEventListener('focus', scheduleReopen);
        };
    }, [dismissed, storageKey]);

    const dismissForOneHour = useCallback(() => {
        snoozeDueAlertForOneHour(storageKey);
        setDismissed(true);
    }, [storageKey]);

    return [dismissed, dismissForOneHour];
}
