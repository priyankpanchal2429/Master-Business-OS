import Attendance, { IAttendance } from '../../models/Attendance';
import Employee from '../../models/Employee';
import { PayrollService } from '../payroll/payroll.service';

export class AttendanceService {
  /**
   * Computes IST (+05:30) day boundaries [startOfDay, endOfDay] and YYYY-MM-DD key
   * from either a Date instance or a YYYY-MM-DD string.
   */
  private getIstDayBounds(dateOrIso: Date | string): { dateStr: string; startOfDay: Date; endOfDay: Date } {
    const dateStr = typeof dateOrIso === 'string'
      ? dateOrIso
      : new Date(dateOrIso.getTime() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
    const [y, m, d] = dateStr.split('-').map(Number);
    const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - 5.5 * 3600 * 1000);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 3600 * 1000 - 1);
    return { dateStr, startOfDay, endOfDay };
  }

  async clockPunch(
    employeeId: string,
    type: 'IN' | 'OUT',
    timestamp: Date,
    photoUrl: string | null,
    source: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL' = 'MOBILE'
  ): Promise<IAttendance> {
    const employeeExists = await Employee.exists({ _id: employeeId });
    if (!employeeExists) {
      throw new Error('Employee not found');
    }

    const attendance = new Attendance({
      employeeId,
      type,
      timestamp,
      photoUrl,
      source
    });

    const saved = await attendance.save();

    // Sync punch to PayrollRecord timesheet and live recalculate bonus
    try {
      await PayrollService.syncPunchToTimesheet(employeeId, type, timestamp);
    } catch (e) {
      console.error('[Attendance Sync] Failed to sync punch to PayrollRecord timesheet:', e);
    }

    return saved;
  }

  /**
   * Atomically creates today's boundary punch (earliest IN or latest OUT) or updates
   * the existing boundary punch for that IST day, and syncs PayrollRecord timesheet in one pass.
   */
  private async upsertDailyPunch(
    employeeId: string,
    type: 'IN' | 'OUT',
    timestamp: Date,
    source: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL' = 'WEB'
  ): Promise<{ mode: 'created' | 'updated'; attendance: IAttendance }> {
    const { startOfDay, endOfDay } = this.getIstDayBounds(timestamp);
    const sortOrder = type === 'IN' ? 1 : -1;

    const [employeeExists, existingBoundary] = await Promise.all([
      Employee.exists({ _id: employeeId }),
      Attendance.findOne({
        employeeId,
        type,
        timestamp: { $gte: startOfDay, $lte: endOfDay }
      }).sort({ timestamp: sortOrder })
    ]);

    if (!employeeExists) {
      throw new Error('Employee not found');
    }

    let mode: 'created' | 'updated' = 'created';
    let saved: IAttendance;

    if (existingBoundary) {
      mode = 'updated';
      existingBoundary.timestamp = timestamp;
      existingBoundary.source = source;
      saved = await existingBoundary.save();
    } else {
      const attendance = new Attendance({
        employeeId,
        type,
        timestamp,
        photoUrl: null,
        source
      });
      saved = await attendance.save();
    }

    try {
      let effectiveTimestamp = timestamp;
      if (mode === 'updated') {
        const boundaryAfterEdit = await Attendance.findOne({
          employeeId,
          type,
          timestamp: { $gte: startOfDay, $lte: endOfDay }
        })
          .sort({ timestamp: sortOrder })
          .select('timestamp')
          .lean();
        if (boundaryAfterEdit?.timestamp) {
          effectiveTimestamp = boundaryAfterEdit.timestamp;
        }
      }
      await PayrollService.syncPunchToTimesheet(employeeId, type, effectiveTimestamp, {
        replaceExisting: mode === 'updated'
      });
    } catch (e) {
      console.error(`[Attendance Sync] Failed to sync clock-${type.toLowerCase()} to PayrollRecord timesheet:`, e);
    }

    return { mode, attendance: saved };
  }

  /**
   * Atomically creates today's IN punch or updates the earliest existing IN punch for that IST day.
   */
  async upsertClockIn(
    employeeId: string,
    timestamp: Date,
    source: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL' = 'WEB'
  ): Promise<{ mode: 'created' | 'updated'; attendance: IAttendance }> {
    return this.upsertDailyPunch(employeeId, 'IN', timestamp, source);
  }

  /**
   * Atomically creates today's OUT punch or updates the latest existing OUT punch for that IST day.
   */
  async upsertClockOut(
    employeeId: string,
    timestamp: Date,
    source: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL' = 'WEB'
  ): Promise<{ mode: 'created' | 'updated'; attendance: IAttendance }> {
    return this.upsertDailyPunch(employeeId, 'OUT', timestamp, source);
  }

  async getLogs(startDate?: string, endDate?: string): Promise<IAttendance[]> {
    const query: any = {};
    if (startDate && endDate) {
      // Calculate IST boundaries (+05:30) so all punches on the selected dates are included
      const [sY, sM, sD] = startDate.split('-').map(Number);
      const startOfDay = new Date(Date.UTC(sY, sM - 1, sD, 0, 0, 0, 0) - (5.5 * 3600 * 1000));

      const [eY, eM, eD] = endDate.split('-').map(Number);
      const endOfDay = new Date(Date.UTC(eY, eM - 1, eD, 23, 59, 59, 999) - (5.5 * 3600 * 1000));

      query.timestamp = {
        $gte: startOfDay,
        $lte: endOfDay
      };
    }

    return await Attendance.find(query)
      .populate('employeeId', 'first_name last_name _id')
      .sort({ timestamp: -1 })
      .exec();
  }

  async getKioskEmployees(): Promise<any[]> {
    // Exclude profile_picture (huge base64 blobs) for fast loading; avatars loaded lazily
    return await Employee.find({ status: { $ne: 'RESIGNED' }, deleted_at: null })
      .select('first_name last_name biometric_id sequence _id')
      .sort({ first_name: 1 })
      .exec();
  }

  async getKioskAvatar(employeeId: string): Promise<string | null> {
    const emp = await Employee.findById(employeeId).select('profile_picture').lean().exec();
    return emp?.profile_picture || null;
  }

  async getKioskLogs(employeeId: string, date: string): Promise<IAttendance[]> {
    // Returns logs for a specific employee on a specific date using IST boundaries (+05:30)
    const { startOfDay, endOfDay } = this.getIstDayBounds(date);

    return await Attendance.find({
      employeeId,
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    })
      .sort({ timestamp: -1 })
      .exec();
  }

  async getKioskDashboard(date: string, timezoneOffsetMins: number = -330): Promise<{ date: string; clockedIn: any[]; notClockedIn: any[] }> {
    // 1. Get all active employees (no profile_picture for speed)
    const allEmployees = await Employee.find({ status: { $ne: 'RESIGNED' }, deleted_at: null })
      .select('first_name last_name biometric_id sequence _id')
      .sort({ first_name: 1 })
      .lean()
      .exec();

    // 2. Get today's attendance logs using timezone-aware bounds
    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);

    // getTimezoneOffset() returns minutes to subtract from UTC to get local time (e.g. -330 for IST +5:30)
    const startOfDay = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) + (timezoneOffsetMins * 60 * 1000));
    const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

    const logs = await Attendance.find({
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    })
      .sort({ timestamp: 1 }) // ascending to get earliest IN first
      .lean()
      .exec();

    // 3. Group logs by employee: earliest IN, latest OUT
    const employeeLogMap = new Map<string, { inId: string | null; outId: string | null; inTime: string | null; outTime: string | null; inPhoto: string | null; outPhoto: string | null }>();

    logs.forEach((log: any) => {
      const empId = log.employeeId.toString();
      if (!employeeLogMap.has(empId)) {
        employeeLogMap.set(empId, { inId: null, outId: null, inTime: null, outTime: null, inPhoto: null, outPhoto: null });
      }
      const entry = employeeLogMap.get(empId)!;

      if (log.type === 'IN') {
        // Keep earliest IN
        if (!entry.inTime) {
          entry.inId = log._id.toString();
          entry.inTime = log.timestamp.toISOString();
          entry.inPhoto = log.photoUrl;
        }
      } else if (log.type === 'OUT') {
        // Keep latest OUT (overwrite)
        entry.outId = log._id.toString();
        entry.outTime = log.timestamp.toISOString();
        entry.outPhoto = log.photoUrl;
      }
    });

    // 4. Split into clockedIn and notClockedIn
    const clockedIn: any[] = [];
    const notClockedIn: any[] = [];

    allEmployees.forEach((emp: any) => {
      const empId = emp._id.toString();
      const logEntry = employeeLogMap.get(empId);

      if (logEntry) {
        clockedIn.push({
          _id: emp._id,
          first_name: emp.first_name,
          last_name: emp.last_name,
          biometric_id: emp.biometric_id,
          sequence: emp.sequence,
          profile_picture: emp.profile_picture,
          inId: logEntry.inId,
          outId: logEntry.outId,
          inTime: logEntry.inTime,
          outTime: logEntry.outTime,
          inPhoto: logEntry.inPhoto,
          outPhoto: logEntry.outPhoto
        });
      } else {
        notClockedIn.push({
          _id: emp._id,
          first_name: emp.first_name,
          last_name: emp.last_name,
          biometric_id: emp.biometric_id,
          sequence: emp.sequence,
          profile_picture: emp.profile_picture
        });
      }
    });

    return { date, clockedIn, notClockedIn };
  }

  async editPunch(id: string, newTimestamp: Date, source?: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL'): Promise<IAttendance | null> {
    const attendance = await Attendance.findById(id);
    if (!attendance) {
      throw new Error('Punch not found');
    }
    const oldTimestamp = attendance.timestamp;
    attendance.timestamp = newTimestamp;
    if (source) {
      attendance.source = source;
    }
    const saved = await attendance.save();

    // Sync edit with PayrollRecord timesheet using a single pass when the day hasn't changed
    try {
      const oldDay = this.getIstDayBounds(oldTimestamp);
      const newDay = this.getIstDayBounds(newTimestamp);
      if (oldDay.dateStr === newDay.dateStr) {
        const sortOrder = attendance.type === 'IN' ? 1 : -1;
        const resolved = await Attendance.findOne({
          employeeId: attendance.employeeId,
          type: attendance.type,
          timestamp: { $gte: newDay.startOfDay, $lte: newDay.endOfDay }
        })
          .sort({ timestamp: sortOrder })
          .select('timestamp')
          .lean();
        if (resolved?.timestamp) {
          await PayrollService.syncPunchToTimesheet(
            attendance.employeeId.toString(),
            attendance.type,
            resolved.timestamp,
            { replaceExisting: true }
          );
        }
      } else {
        await PayrollService.syncDeletePunchFromTimesheet(attendance.employeeId.toString(), attendance.type, oldTimestamp);
        await PayrollService.syncPunchToTimesheet(attendance.employeeId.toString(), attendance.type, newTimestamp);
      }
    } catch (e) {
      console.error('Failed to sync editPunch with PayrollRecord timesheet:', e);
    }

    return saved;
  }

  async deletePunch(id: string): Promise<boolean> {
    const attendance = await Attendance.findById(id);
    if (!attendance) return false;

    const empId = attendance.employeeId.toString();
    const punchType = attendance.type;
    const punchTimestamp = attendance.timestamp;

    const result = await Attendance.findByIdAndDelete(id);

    // Sync deletion with PayrollRecord timesheet and recalculate bonus
    try {
      await PayrollService.syncDeletePunchFromTimesheet(empId, punchType, punchTimestamp);
    } catch (e) {
      console.error('Failed to sync deletePunch with PayrollRecord timesheet:', e);
    }

    return !!result;
  }
}

export const attendanceService = new AttendanceService();
