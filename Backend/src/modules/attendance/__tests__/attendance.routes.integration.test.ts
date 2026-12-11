import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import Employee from '../../../models/Employee';
import Attendance from '../../../models/Attendance';
import { PayrollService } from '../../payroll/payroll.service';
import { attendanceService } from '../attendance.service';

describe('Attendance Atomic Clock-In Endpoint (PUT /api/attendance/clock-in)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('returns 400 when required fields are missing or timestamp is invalid', async () => {
        const missingRes = await request(app)
            .put('/api/attendance/clock-in')
            .send({ employeeId: '678200000000000000000001' });
        expect(missingRes.status).toBe(400);

        const invalidRes = await request(app)
            .put('/api/attendance/clock-in')
            .send({ employeeId: '678200000000000000000001', timestamp: 'not-a-date' });
        expect(invalidRes.status).toBe(400);
    });

    it('returns 201 with mode=created when creating first IN punch of the day', async () => {
        const fakeAttendance = {
            _id: '678200000000000000000099',
            employeeId: '678200000000000000000001',
            type: 'IN',
            timestamp: new Date('2026-12-08T03:30:00.000Z'),
            source: 'WEB'
        };

        const spy = vi.spyOn(attendanceService, 'upsertClockIn').mockResolvedValue({
            mode: 'created',
            attendance: fakeAttendance as any
        });

        const res = await request(app)
            .put('/api/attendance/clock-in')
            .send({
                employeeId: '678200000000000000000001',
                timestamp: '2026-12-08T03:30:00.000Z',
                source: 'WEB'
            });

        expect(res.status).toBe(201);
        expect(res.body.mode).toBe('created');
        expect(res.body.attendance._id).toBe('678200000000000000000099');
        expect(spy).toHaveBeenCalledTimes(1);
    });

    it('returns 200 with mode=updated when updating existing IN punch', async () => {
        const fakeAttendance = {
            _id: '678200000000000000000099',
            employeeId: '678200000000000000000001',
            type: 'IN',
            timestamp: new Date('2026-12-08T03:00:00.000Z'),
            source: 'WEB'
        };

        vi.spyOn(attendanceService, 'upsertClockIn').mockResolvedValue({
            mode: 'updated',
            attendance: fakeAttendance as any
        });

        const res = await request(app)
            .put('/api/attendance/clock-in')
            .send({
                employeeId: '678200000000000000000001',
                timestamp: '2026-12-08T03:00:00.000Z',
                source: 'WEB'
            });

        expect(res.status).toBe(200);
        expect(res.body.mode).toBe('updated');
    });

    it('service upsertClockIn updates existing IN punch and runs single-pass Payroll sync', async () => {
        const empId = '678200000000000000000001';
        const newTs = new Date('2026-12-08T03:15:00.000Z');
        const saveMock = vi.fn().mockResolvedValue({
            _id: 'punch-1',
            employeeId: empId,
            type: 'IN',
            timestamp: newTs,
            source: 'WEB'
        });

        vi.spyOn(Employee, 'exists').mockResolvedValue({ _id: empId } as any);
        vi.spyOn(Attendance, 'findOne')
            .mockReturnValueOnce({
                sort: vi.fn().mockResolvedValue({
                    _id: 'punch-1',
                    employeeId: empId,
                    type: 'IN',
                    timestamp: new Date('2026-12-08T03:30:00.000Z'),
                    save: saveMock
                })
            } as any)
            .mockReturnValueOnce({
                sort: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                        lean: vi.fn().mockResolvedValue({ timestamp: newTs })
                    })
                })
            } as any);

        const syncSpy = vi.spyOn(PayrollService, 'syncPunchToTimesheet').mockResolvedValue();
        const deleteSpy = vi.spyOn(PayrollService, 'syncDeletePunchFromTimesheet').mockResolvedValue();

        const result = await attendanceService.upsertClockIn(empId, newTs, 'WEB');

        expect(result.mode).toBe('updated');
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(deleteSpy).not.toHaveBeenCalled();
        expect(syncSpy).toHaveBeenCalledTimes(1);
        expect(syncSpy).toHaveBeenCalledWith(empId, 'IN', newTs, { replaceExisting: true });
    });

    it('PUT /api/attendance/clock-out creates/updates latest OUT punch and syncs Payroll', async () => {
        const missingRes = await request(app)
            .put('/api/attendance/clock-out')
            .send({ employeeId: '678200000000000000000001' });
        expect(missingRes.status).toBe(400);

        const fakeOut = {
            _id: '678200000000000000000199',
            employeeId: '678200000000000000000001',
            type: 'OUT',
            timestamp: new Date('2026-12-08T12:30:00.000Z'),
            source: 'WEB'
        };
        const outSpy = vi.spyOn(attendanceService, 'upsertClockOut').mockResolvedValueOnce({
            mode: 'created',
            attendance: fakeOut as any
        });

        const createdRes = await request(app)
            .put('/api/attendance/clock-out')
            .send({
                employeeId: '678200000000000000000001',
                timestamp: '2026-12-08T12:30:00.000Z',
                source: 'WEB'
            });
        expect(createdRes.status).toBe(201);
        expect(createdRes.body.mode).toBe('created');
        expect(outSpy).toHaveBeenCalledTimes(1);
        vi.restoreAllMocks();

        const empId = '678200000000000000000001';
        const newTs = new Date('2026-12-08T13:00:00.000Z');
        const saveMock = vi.fn().mockResolvedValue({
            _id: 'punch-out-1',
            employeeId: empId,
            type: 'OUT',
            timestamp: newTs,
            source: 'WEB'
        });

        vi.spyOn(Employee, 'exists').mockResolvedValue({ _id: empId } as any);
        vi.spyOn(Attendance, 'findOne')
            .mockReturnValueOnce({
                sort: vi.fn().mockResolvedValue({
                    _id: 'punch-out-1',
                    employeeId: empId,
                    type: 'OUT',
                    timestamp: new Date('2026-12-08T12:30:00.000Z'),
                    save: saveMock
                })
            } as any)
            .mockReturnValueOnce({
                sort: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                        lean: vi.fn().mockResolvedValue({ timestamp: newTs })
                    })
                })
            } as any);

        const syncSpy = vi.spyOn(PayrollService, 'syncPunchToTimesheet').mockResolvedValue();
        const result = await attendanceService.upsertClockOut(empId, newTs, 'WEB');

        expect(result.mode).toBe('updated');
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(syncSpy).toHaveBeenCalledWith(empId, 'OUT', newTs, { replaceExisting: true });
    });
});
