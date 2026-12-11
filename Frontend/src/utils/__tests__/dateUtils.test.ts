import { describe, it, expect } from 'vitest';
import {
    formatIndianDate,
    formatDdMmmYyyy,
    formatToIndianDisplay,
    parseIndianDate,
    isValidIndianDate,
    formatIndianDateRange,
    toDateKey,
    isDateWithinRange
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
});
