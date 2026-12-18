import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    getTodayIstDateIso,
    normalizeTimeToHHmm,
    upsertEmployeeClockOut
} from '../../payroll/payroll.service';
import {
    getEmployeeAttendanceState,
    resolveDefaultDailyPunchType,
    sortAttendanceEmployees,
    summarizeAttendanceCounts,
    validateClockOutAfterClockIn
} from '../dailyClockIn.utils';
import api from '../../../services/api';

describe('daily attendance clock-in & clock-out helpers', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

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

    it('defaults 1st tap to Clock-In (IN) when absent and 2nd tap to Clock-Out (OUT) once clocked in', () => {
        expect(
            resolveDefaultDailyPunchType({
                id: 'e1',
                name: 'Ramesh',
                role: 'Operator',
                status: 'Absent',
                punchIn: '-'
            })
        ).toBe('IN');

        expect(
            resolveDefaultDailyPunchType({
                id: 'e1',
                name: 'Ramesh',
                role: 'Operator',
                status: 'Present',
                punchIn: '09:00'
            })
        ).toBe('OUT');
    });

    it('validates that Clock-Out is strictly after Clock-In using 12h labels', () => {
        expect(validateClockOutAfterClockIn('09:00', '18:00')).toBeNull();
        expect(validateClockOutAfterClockIn('09:00', '08:30')).toContain(
            'Clock-out time (8:30 AM) must be after clock-in time (9:00 AM).'
        );
        expect(validateClockOutAfterClockIn('-', '18:00')).toBeNull();
    });

    it('calls PUT /attendance/clock-out when saving Clock-Out punch', async () => {
        const putSpy = vi.spyOn(api, 'put').mockResolvedValue({
            data: { mode: 'created' }
        });

        const res = await upsertEmployeeClockOut('emp-1', '18:15', '2026-12-11');
        expect(res.mode).toBe('created');
        expect(putSpy).toHaveBeenCalledWith('/attendance/clock-out', {
            employeeId: 'emp-1',
            timestamp: new Date('2026-12-11T18:15:00+05:30').toISOString(),
            source: 'WEB'
        });
    });

    it('marks clocked-out employees as CLOCK_OUT, dims them behind active staff, and computes counts', () => {
        const employees = [
            { id: '3', name: 'Piyush', role: 'Helper', status: 'Absent', punchIn: '-', punchOut: '-' },
            { id: '2', name: 'Kiran', role: 'Fitter', status: 'Present', punchIn: '09:00', punchOut: '18:00' },
            { id: '1', name: 'Atul', role: 'Operator', status: 'Present', punchIn: '09:00', punchOut: '-' }
        ];

        expect(getEmployeeAttendanceState(employees[0])).toBe('ABSENT');
        expect(getEmployeeAttendanceState(employees[1])).toBe('CLOCK_OUT');
        expect(getEmployeeAttendanceState(employees[2])).toBe('PRESENT');

        const sorted = sortAttendanceEmployees(employees);
        expect(sorted.map(e => e.name)).toEqual(['Atul', 'Kiran', 'Piyush']);

        expect(summarizeAttendanceCounts(employees)).toEqual({
            onFloor: 1,
            clockedOut: 1,
            absent: 1,
            presentTotal: 2
        });
    });
});
