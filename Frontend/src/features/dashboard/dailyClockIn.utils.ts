import { formatTime12Hour } from '../../utils/dateUtils';
import { normalizeTimeToHHmm } from '../payroll/payroll.service';

export type DailyPunchType = 'IN' | 'OUT';

export interface AttendanceEmployeeSummary {
    id: string;
    name: string;
    role: string;
    status: string;
    punchIn: string;
    punchOut?: string;
    profile_picture?: string;
    date_of_birth?: string;
}

/**
 * Picks the initial modal action: 1st tap on an Absent employee prompts Clock-In;
 * 2nd tap on an already Present employee prompts Clock-Out.
 */
export function resolveDefaultDailyPunchType(employee: AttendanceEmployeeSummary): DailyPunchType {
    const hasClockIn =
        employee.status === 'Present' &&
        Boolean(employee.punchIn) &&
        employee.punchIn !== '-';
    return hasClockIn ? 'OUT' : 'IN';
}

/**
 * Ensures Clock-Out happens strictly after Clock-In when an IN punch exists for today.
 * Returns null if valid, or a user-facing error message otherwise.
 */
export function validateClockOutAfterClockIn(
    clockInRaw: string | undefined,
    clockOutHHmm: string
): string | null {
    const cleanIn = normalizeTimeToHHmm(clockInRaw, '');
    if (!cleanIn) return null;
    if (clockOutHHmm <= cleanIn) {
        return `Clock-out time (${formatTime12Hour(clockOutHHmm)}) must be after clock-in time (${formatTime12Hour(cleanIn)}).`;
    }
    return null;
}
