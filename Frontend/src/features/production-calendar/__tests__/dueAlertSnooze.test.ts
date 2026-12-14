import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    clearDueAlertSnooze,
    getDueAlertSnoozeRemainingMs,
    PRODUCTION_DUE_ALERT_SNOOZE_KEY,
    PRODUCTION_DUE_ALERT_SNOOZE_MS,
    snoozeDueAlertForOneHour,
} from '../dueAlertSnooze';

describe('dueAlertSnooze', () => {
    let store: Record<string, string>;

    beforeEach(() => {
        store = {};
        vi.stubGlobal('window', {
            localStorage: {
                getItem: (key: string) => (key in store ? store[key] : null),
                setItem: (key: string, val: string) => {
                    store[key] = val;
                },
                removeItem: (key: string) => {
                    delete store[key];
                },
                clear: () => {
                    store = {};
                },
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('returns 0 remaining ms when no snooze is persisted', () => {
        expect(getDueAlertSnoozeRemainingMs(PRODUCTION_DUE_ALERT_SNOOZE_KEY, 1_000_000)).toBe(0);
    });

    it('persists a 1-hour dismiss window and expires exactly after 60 minutes', () => {
        const startMs = 1_700_000_000_000;
        const duration = snoozeDueAlertForOneHour(PRODUCTION_DUE_ALERT_SNOOZE_KEY, startMs);
        expect(duration).toBe(PRODUCTION_DUE_ALERT_SNOOZE_MS);
        expect(duration).toBe(3_600_000);

        // 30 minutes later: still hidden with 30 minutes left
        expect(
            getDueAlertSnoozeRemainingMs(PRODUCTION_DUE_ALERT_SNOOZE_KEY, startMs + 30 * 60 * 1000),
        ).toBe(30 * 60 * 1000);

        // Exactly 1 hour later: expired and auto-cleared
        expect(
            getDueAlertSnoozeRemainingMs(
                PRODUCTION_DUE_ALERT_SNOOZE_KEY,
                startMs + PRODUCTION_DUE_ALERT_SNOOZE_MS,
            ),
        ).toBe(0);
        expect(store[PRODUCTION_DUE_ALERT_SNOOZE_KEY]).toBeUndefined();
    });

    it('clears malformed storage values safely', () => {
        store[PRODUCTION_DUE_ALERT_SNOOZE_KEY] = 'not-a-timestamp';
        expect(getDueAlertSnoozeRemainingMs(PRODUCTION_DUE_ALERT_SNOOZE_KEY, 1_000)).toBe(0);
        expect(store[PRODUCTION_DUE_ALERT_SNOOZE_KEY]).toBeUndefined();
    });

    it('supports explicit snooze clearing', () => {
        snoozeDueAlertForOneHour(PRODUCTION_DUE_ALERT_SNOOZE_KEY, 5_000);
        expect(getDueAlertSnoozeRemainingMs(PRODUCTION_DUE_ALERT_SNOOZE_KEY, 5_500)).toBeGreaterThan(0);

        clearDueAlertSnooze(PRODUCTION_DUE_ALERT_SNOOZE_KEY);
        expect(getDueAlertSnoozeRemainingMs(PRODUCTION_DUE_ALERT_SNOOZE_KEY, 5_500)).toBe(0);
    });
});
