import { formatTime12Hour } from '../../utils/dateUtils';
import { normalizeTimeToHHmm } from '../payroll/payroll.service';

export type DailyPunchType = 'IN' | 'OUT';
export type EmployeeAttendanceVisualState = 'PRESENT' | 'CLOCK_OUT' | 'ABSENT';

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

const ATTENDANCE_SORT_ORDER: Record<EmployeeAttendanceVisualState, number> = {
    PRESENT: 0,
    CLOCK_OUT: 1,
    ABSENT: 2
};

/**
 * Resolves the UI state of an employee attendance card:
 * - PRESENT: clocked in today and still active on the floor
 * - CLOCK_OUT: clocked in and logged clock-out today
 * - ABSENT: not clocked in today
 */
export function getEmployeeAttendanceState(
    employee: Pick<AttendanceEmployeeSummary, 'status' | 'punchOut'>
): EmployeeAttendanceVisualState {
    if (employee.status !== 'Present') return 'ABSENT';
    if (employee.punchOut && employee.punchOut !== '-') return 'CLOCK_OUT';
    return 'PRESENT';
}

/**
 * Orders Daily Attendance cards so active floor staff appear first,
 * clocked-out staff sit in the absent/dimmed group right after active staff,
 * and absent staff follow alphabetically within each group.
 */
export function sortAttendanceEmployees<
    T extends Pick<AttendanceEmployeeSummary, 'status' | 'punchOut' | 'name'>
>(details: readonly T[]): T[] {
    return [...details].sort((a, b) => {
        const aRank = ATTENDANCE_SORT_ORDER[getEmployeeAttendanceState(a)];
        const bRank = ATTENDANCE_SORT_ORDER[getEmployeeAttendanceState(b)];
        if (aRank !== bRank) return aRank - bRank;
        return (a.name || '').localeCompare(b.name || '');
    });
}

/**
 * Computes active on-floor, clocked-out, and absent headcounts while keeping total present for Payroll sync.
 */
export function summarizeAttendanceCounts(
    details: ReadonlyArray<Pick<AttendanceEmployeeSummary, 'status' | 'punchOut'>>
): { onFloor: number; clockedOut: number; absent: number; presentTotal: number } {
    let onFloor = 0;
    let clockedOut = 0;
    let absent = 0;

    for (const emp of details) {
        const state = getEmployeeAttendanceState(emp);
        if (state === 'PRESENT') onFloor += 1;
        else if (state === 'CLOCK_OUT') clockedOut += 1;
        else absent += 1;
    }

    return {
        onFloor,
        clockedOut,
        absent,
        presentTotal: onFloor + clockedOut
    };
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
