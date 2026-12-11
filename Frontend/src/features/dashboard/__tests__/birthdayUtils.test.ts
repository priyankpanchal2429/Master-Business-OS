import { describe, it, expect } from 'vitest';
import {
    findNearestUpcomingBirthdays,
    formatBirthdayCountdown,
    getDaysUntilNextBirthday,
} from '../birthdayUtils';

describe('birthdayUtils - Nearest Employee Birthday & Countdown', () => {
    it('computes 0 days for today, 1 for tomorrow, and wraps cleanly across year end', () => {
        const ref = new Date(2026, 11, 20); // Dec 20, 2026

        expect(getDaysUntilNextBirthday('1995-12-20', ref)).toEqual({
            daysLeft: 0,
            formattedDate: '20 Dec',
        });
        expect(getDaysUntilNextBirthday('1998-12-21', ref)).toEqual({
            daysLeft: 1,
            formattedDate: '21 Dec',
        });
        expect(getDaysUntilNextBirthday('1992-01-04', ref)).toEqual({
            daysLeft: 15,
            formattedDate: '04 Jan',
        });
    });

    it('handles Feb 29 birthdays safely in non-leap years', () => {
        const ref = new Date(2026, 1, 28); // Feb 28, 2026 (not leap year -> Mar 1)
        expect(getDaysUntilNextBirthday('2000-02-29', ref)).toEqual({
            daysLeft: 1,
            formattedDate: '29 Feb',
        });
    });

    it('finds birthdaysToday and all employees tied for the nearest upcoming birthday', () => {
        const ref = new Date(2026, 11, 11); // Dec 11, 2026
        const summary = findNearestUpcomingBirthdays(
            [
                { name: 'Ramesh', date_of_birth: '1990-12-11' }, // Today
                { name: 'Suresh', date_of_birth: '1993-12-16' }, // 5d
                { name: 'Anita', date_of_birth: '1996-12-16' },  // 5d (tie)
                { name: 'Mahesh', date_of_birth: '1991-12-29' }, // 18d
                { name: 'NoDob', date_of_birth: undefined },
            ],
            ref
        );

        expect(summary.birthdaysToday).toHaveLength(1);
        expect(summary.birthdaysToday[0].employee.name).toBe('Ramesh');
        expect(summary.birthdaysToday[0].shortBadgeLabel).toBe('Today');

        expect(summary.nearestDaysLeft).toBe(5);
        expect(summary.nearestUpcoming.map(u => u.employee.name)).toEqual(['Anita', 'Suresh']);
        expect(summary.nearestUpcoming[0].countdownLabel).toBe('In 5 days');
        expect(summary.nearestUpcoming[0].shortBadgeLabel).toBe('5d');
    });

    it('formats long and short countdown labels cleanly', () => {
        expect(formatBirthdayCountdown(0)).toEqual({ longLabel: 'Today', shortLabel: 'Today' });
        expect(formatBirthdayCountdown(1)).toEqual({ longLabel: 'Tomorrow', shortLabel: '1d' });
        expect(formatBirthdayCountdown(12)).toEqual({ longLabel: 'In 12 days', shortLabel: '12d' });
    });
});
