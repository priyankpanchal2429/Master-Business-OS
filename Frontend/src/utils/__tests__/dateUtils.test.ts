import { describe, it, expect } from 'vitest';
import {
    formatIndianDate,
    formatDdMmmYyyy,
    formatTime12Hour,
    formatToIndianDisplay,
    parseIndianDate,
    isValidIndianDate,
    formatIndianDateRange,
    toDateKey,
    isDateWithinRange,
    getTodayIstDateIso,
    parseLocalDateKey,
    getDaysUntilLocalDate
} from '../dateUtils';

describe('dateUtils - Indian Date Format & Parser Engine', () => {
    describe('formatIndianDate', () => {
        it('formats ISO YYYY-MM-DD string into DD/MM/YYYY by default', () => {
            expect(formatIndianDate('2026-11-16')).toBe('16/11/2026');
            expect(formatIndianDate('2027-10-26')).toBe('26/10/2027');
            expect(formatIndianDate('2025-01-05')).toBe('05/01/2025');
        });

        it('supports hyphen separator when explicitly specified', () => {
            expect(formatIndianDate('2026-11-16', { separator: '-' })).toBe('16-11-2026');
        });

        it('supports shortYear option', () => {
            expect(formatIndianDate('2026-11-16', { shortYear: true })).toBe('16/11/26');
            expect(formatIndianDate('2026-11-16', { shortYear: true, separator: '-' })).toBe('16-11-26');
        });

        it('supports withWeekday option', () => {
            const formatted = formatIndianDate('2026-11-16', { withWeekday: true });
            expect(formatted).toContain('16/11/2026');
            expect(formatted).toMatch(/^[A-Z][a-z]{2}, 16\/11\/2026$/);
        });

        it('handles Date objects correctly without UTC drift', () => {
            const d = new Date(2026, 10, 16); // November 16, 2026 local time
            expect(formatIndianDate(d)).toBe('16/11/2026');
        });

        it('returns fallback for null, undefined, or empty values', () => {
            expect(formatIndianDate(null)).toBe('—');
            expect(formatIndianDate(undefined)).toBe('—');
            expect(formatIndianDate('')).toBe('—');
            expect(formatIndianDate(null, { fallback: 'N/A' })).toBe('N/A');
        });
    });

    describe('formatToIndianDisplay', () => {
        it('returns empty string fallback for empty input', () => {
            expect(formatToIndianDisplay('')).toBe('');
            expect(formatToIndianDisplay(null)).toBe('');
            expect(formatToIndianDisplay('2026-11-16')).toBe('16/11/2026');
        });
    });

    describe('parseIndianDate', () => {
        it('parses DD/MM/YYYY into YYYY-MM-DD', () => {
            expect(parseIndianDate('16/11/2026')).toBe('2026-11-16');
            expect(parseIndianDate('26/10/2027')).toBe('2027-10-26');
            expect(parseIndianDate('05/01/2025')).toBe('2025-01-05');
        });

        it('parses DD-MM-YYYY and DD.MM.YYYY into YYYY-MM-DD', () => {
            expect(parseIndianDate('16-11-2026')).toBe('2026-11-16');
            expect(parseIndianDate('16.11.2026')).toBe('2026-11-16');
        });

        it('parses raw 8-digit strings: DDMMYYYY', () => {
            expect(parseIndianDate('16112026')).toBe('2026-11-16');
        });

        it('correctly handles leap years', () => {
            expect(parseIndianDate('29/02/2024')).toBe('2024-02-29'); // 2024 is a leap year
            expect(parseIndianDate('29/02/2025')).toBeNull(); // 2025 is not a leap year
            expect(parseIndianDate('29/02/2026')).toBeNull(); // 2026 is not a leap year
        });

        it('rejects invalid months or days', () => {
            expect(parseIndianDate('32/01/2026')).toBeNull(); // Invalid day
            expect(parseIndianDate('16/13/2026')).toBeNull(); // Invalid month
            expect(parseIndianDate('31/04/2026')).toBeNull(); // April has 30 days
            expect(parseIndianDate('00/01/2026')).toBeNull(); // Day zero
            expect(parseIndianDate('random-string')).toBeNull();
            expect(parseIndianDate(null)).toBeNull();
        });
    });

    describe('isValidIndianDate', () => {
        it('validates correct dates', () => {
            expect(isValidIndianDate('16/11/2026')).toBe(true);
            expect(isValidIndianDate('31/12/2025')).toBe(true);
            expect(isValidIndianDate('29/02/2024')).toBe(true);
        });

        it('invalidates erroneous dates', () => {
            expect(isValidIndianDate('31/04/2026')).toBe(false);
            expect(isValidIndianDate('29/02/2025')).toBe(false);
            expect(isValidIndianDate('abc')).toBe(false);
        });
    });

    describe('formatIndianDateRange', () => {
        it('formats date ranges in strict Indian format', () => {
            expect(formatIndianDateRange('2026-11-16', '2027-10-26')).toBe('16/11/2026 to 26/10/2027');
        });

        it('handles ongoing end date', () => {
            expect(formatIndianDateRange('2026-11-16', null)).toBe('16/11/2026 to Ongoing');
        });
    });

    describe('toDateKey & isDateWithinRange', () => {
        it('produces YYYY-MM-DD from Date', () => {
            const d = new Date(2026, 10, 16);
            expect(toDateKey(d)).toBe('2026-11-16');
        });

        it('checks range inclusion accurately', () => {
            expect(isDateWithinRange('2026-11-20', '2026-11-16', '2026-11-25')).toBe(true);
            expect(isDateWithinRange('2026-11-15', '2026-11-16', '2026-11-25')).toBe(false);
            expect(isDateWithinRange('2026-11-26', '2026-11-16', '2026-11-25')).toBe(false);
        });
    });

    describe('formatDdMmmYyyy', () => {
        it('formats ISO YYYY-MM-DD and timestamps into DD-MMM-YYYY', () => {
            expect(formatDdMmmYyyy('2026-12-08')).toBe('08-Dec-2026');
            expect(formatDdMmmYyyy('2026-01-05')).toBe('05-Jan-2026');
            expect(formatDdMmmYyyy(new Date(2026, 3, 19))).toBe('19-Apr-2026');
            expect(formatDdMmmYyyy('')).toBe('—');
        });
    });

    describe('formatTime12Hour', () => {
        it('formats 24h HH:mm strings, 12h strings, and Dates strictly in 12h AM/PM', () => {
            expect(formatTime12Hour('09:00')).toBe('9:00 AM');
            expect(formatTime12Hour('00:15')).toBe('12:15 AM');
            expect(formatTime12Hour('12:30')).toBe('12:30 PM');
            expect(formatTime12Hour('18:45')).toBe('6:45 PM');
            expect(formatTime12Hour('18:45', '', true)).toBe('06:45 PM');
            expect(formatTime12Hour('9:05 pm')).toBe('9:05 PM');
            expect(formatTime12Hour(new Date(2026, 11, 11, 14, 5))).toBe('2:05 PM');
            expect(formatTime12Hour('-', '—')).toBe('—');
        });
    });

    describe('IST and local calendar date helpers', () => {
        it('returns IST YYYY-MM-DD even between 00:00 and 05:29 IST', () => {
            // 2026-12-11T19:00:00Z is 2026-12-12 00:30:00 IST
            expect(getTodayIstDateIso(new Date('2026-12-11T19:00:00.000Z'))).toBe('2026-12-12');
        });

        it('parses YYYY-MM-DD as local midnight without UTC drift', () => {
            const parsed = parseLocalDateKey('2026-08-15');
            expect(parsed?.getFullYear()).toBe(2026);
            expect(parsed?.getMonth()).toBe(7);
            expect(parsed?.getDate()).toBe(15);
            expect(parsed?.getHours()).toBe(0);
            expect(parseLocalDateKey('2026-02-30')).toBeNull();
        });

        it('computes exact days until target date without +1 day ceiling bug', () => {
            const holidayMorning = new Date(2026, 7, 15, 0, 10, 0);
            expect(getDaysUntilLocalDate('2026-08-15', holidayMorning)).toBe(0);
            const eve = new Date(2026, 7, 14, 23, 50, 0);
            expect(getDaysUntilLocalDate('2026-08-15', eve)).toBe(1);
        });
    });
});
