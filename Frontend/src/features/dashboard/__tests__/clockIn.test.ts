import { describe, it, expect } from 'vitest';
import { getTodayIstDateIso, normalizeTimeToHHmm } from '../../payroll/payroll.service';

describe('daily attendance clock-in helpers', () => {
    it('normalizes 24h and 12h time strings to HH:mm', () => {
        expect(normalizeTimeToHHmm('08:30')).toBe('08:30');
        expect(normalizeTimeToHHmm('8:05')).toBe('08:05');
        expect(normalizeTimeToHHmm('08:45 AM')).toBe('08:45');
        expect(normalizeTimeToHHmm('02:15 PM')).toBe('14:15');
        expect(normalizeTimeToHHmm('12:00 AM')).toBe('00:00');
        expect(normalizeTimeToHHmm('12:30 PM')).toBe('12:30');
    });

    it('falls back cleanly for empty or invalid values', () => {
        expect(normalizeTimeToHHmm('-', '09:00')).toBe('09:00');
        expect(normalizeTimeToHHmm('', '09:00')).toBe('09:00');
        expect(normalizeTimeToHHmm('invalid', '09:00')).toBe('09:00');
    });

    it('computes today IST date string across UTC boundaries', () => {
        // 2026-12-05T20:00:00Z is 2026-12-06 01:30 IST
        const utcEvening = new Date('2026-12-05T20:00:00Z');
        expect(getTodayIstDateIso(utcEvening)).toBe('2026-12-06');
    });
});
