export interface BirthdayMatch<T> {
    employee: T;
    daysLeft: number;
    formattedDate: string;
    countdownLabel: string;
    shortBadgeLabel: string;
}

export interface BirthdayScheduleSummary<T> {
    birthdaysToday: BirthdayMatch<T>[];
    nearestUpcoming: BirthdayMatch<T>[];
    nearestDaysLeft: number | null;
}

const SHORT_MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Extracts calendar month (0-11) and day (1-31) from a DOB string or Date
 * while avoiding UTC off-by-one shifts on plain YYYY-MM-DD values.
 */
function extractBirthMonthDay(dob?: string | Date | null): { month: number; day: number } | null {
    if (!dob) return null;

    if (typeof dob === 'string') {
        const clean = dob.trim();
        if (!clean) return null;
        const plainMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
        if (plainMatch) {
            const month = Number(plainMatch[2]) - 1;
            const day = Number(plainMatch[3]);
            if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
                return { month, day };
            }
            return null;
        }
        const parsed = new Date(clean);
        if (Number.isNaN(parsed.getTime())) return null;
        return { month: parsed.getMonth(), day: parsed.getDate() };
    }

    if (Number.isNaN(dob.getTime())) return null;
    return { month: dob.getMonth(), day: dob.getDate() };
}

/**
 * Resolves the calendar birthday in a given year, clamping Feb 29 to Mar 1 in non-leap years.
 */
function buildBirthdayDateForYear(year: number, month: number, day: number): Date {
    const dt = new Date(year, month, day);
    if (month === 1 && day === 29 && dt.getMonth() !== 1) {
        return new Date(year, 2, 1);
    }
    return dt;
}

/**
 * Computes human-readable countdown text ("Today", "Tomorrow", "In X days")
 * and compact badge label ("Today", "1d", "Xd").
 */
export function formatBirthdayCountdown(daysLeft: number): {
    longLabel: string;
    shortLabel: string;
} {
    if (daysLeft <= 0) {
        return { longLabel: 'Today', shortLabel: 'Today' };
    }
    if (daysLeft === 1) {
        return { longLabel: 'Tomorrow', shortLabel: '1d' };
    }
    return { longLabel: `In ${daysLeft} days`, shortLabel: `${daysLeft}d` };
}

/**
 * Calculates days remaining until an employee's next birthday relative to the given local date.
 */
export function getDaysUntilNextBirthday(
    dob: string | Date | undefined | null,
    referenceNow: Date = new Date()
): { daysLeft: number; formattedDate: string } | null {
    const md = extractBirthMonthDay(dob);
    if (!md) return null;

    const todayReset = new Date(
        referenceNow.getFullYear(),
        referenceNow.getMonth(),
        referenceNow.getDate()
    );

    let nextDate = buildBirthdayDateForYear(todayReset.getFullYear(), md.month, md.day);
    if (nextDate.getTime() < todayReset.getTime()) {
        nextDate = buildBirthdayDateForYear(todayReset.getFullYear() + 1, md.month, md.day);
    }

    const msPerDay = 24 * 60 * 60 * 1000;
    const daysLeft = Math.round((nextDate.getTime() - todayReset.getTime()) / msPerDay);
    const formattedDate = `${String(md.day).padStart(2, '0')} ${SHORT_MONTHS[md.month]}`;

    return { daysLeft, formattedDate };
}

/**
 * Groups employees into birthdays happening today and the nearest upcoming birthday group
 * (preserving ties so coworkers sharing the nearest birthday date are all shown).
 */
export function findNearestUpcomingBirthdays<T extends { date_of_birth?: string | Date | null; name?: string }>(
    employees: T[],
    referenceNow: Date = new Date()
): BirthdayScheduleSummary<T> {
    const birthdaysToday: BirthdayMatch<T>[] = [];
    const upcoming: BirthdayMatch<T>[] = [];

    for (const emp of employees) {
        const info = getDaysUntilNextBirthday(emp.date_of_birth, referenceNow);
        if (!info) continue;

        const { longLabel, shortLabel } = formatBirthdayCountdown(info.daysLeft);
        const entry: BirthdayMatch<T> = {
            employee: emp,
            daysLeft: info.daysLeft,
            formattedDate: info.formattedDate,
            countdownLabel: longLabel,
            shortBadgeLabel: shortLabel,
        };

        if (info.daysLeft === 0) {
            birthdaysToday.push(entry);
        } else {
            upcoming.push(entry);
        }
    }

    upcoming.sort((a, b) => {
        if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
        return (a.employee.name || '').localeCompare(b.employee.name || '');
    });

    const nearestDaysLeft = upcoming.length > 0 ? upcoming[0].daysLeft : null;
    const nearestUpcoming =
        nearestDaysLeft !== null ? upcoming.filter(item => item.daysLeft === nearestDaysLeft) : [];

    return {
        birthdaysToday,
        nearestUpcoming,
        nearestDaysLeft,
    };
}
