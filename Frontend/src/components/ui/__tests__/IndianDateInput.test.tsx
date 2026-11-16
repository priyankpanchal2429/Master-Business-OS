import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { IndianDateInput } from '../IndianDateInput';
import { IndianDateRangePicker } from '../IndianDateRangePicker';
import { formatToIndianDisplay, parseIndianDate } from '../../../utils/dateUtils';

describe('IndianDateInput & RangePicker structure and logic', () => {
    describe('date conversion helpers', () => {
        it('converts ISO YYYY-MM-DD to DD/MM/YYYY display string', () => {
            expect(formatToIndianDisplay('2026-11-16')).toBe('16/11/2026');
            expect(formatToIndianDisplay('2027-10-26')).toBe('26/10/2027');
            expect(formatToIndianDisplay('')).toBe('');
            expect(formatToIndianDisplay(null)).toBe('');
        });

        it('parses DD/MM/YYYY into ISO YYYY-MM-DD string', () => {
            expect(parseIndianDate('16/11/2026')).toBe('2026-11-16');
            expect(parseIndianDate('26/10/2027')).toBe('2027-10-26');
        });
    });

    describe('IndianDateInput SSR HTML rendering', () => {
        it('renders visible input with DD/MM/YYYY and hidden date picker', () => {
            const html = renderToString(<IndianDateInput value="2026-11-16" />);
            expect(html).toContain('value="16/11/2026"');
            expect(html).toContain('type="text"');
            expect(html).toContain('placeholder="DD/MM/YYYY"');
            expect(html).toContain('type="date"');
            expect(html).toContain('sr-only');
        });

        it('renders empty when value is empty', () => {
            const html = renderToString(<IndianDateInput value="" />);
            expect(html).toContain('value=""');
            expect(html).toContain('placeholder="DD/MM/YYYY"');
        });
    });

    describe('IndianDateRangePicker SSR HTML rendering', () => {
        it('renders dual inputs with "to" separator in DD/MM/YYYY format', () => {
            const html = renderToString(
                <IndianDateRangePicker
                    startDate="2026-11-16"
                    endDate="2027-10-26"
                    onStartDateChange={() => {}}
                    onEndDateChange={() => {}}
                />
            );
            expect(html).toContain('value="16/11/2026"');
            expect(html).toContain('value="26/10/2027"');
            expect(html).toContain('>to<');
        });
    });
});
