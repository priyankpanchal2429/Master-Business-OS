import Attendance, { IAttendance } from '../../models/Attendance';
import Employee from '../../models/Employee';
import { PayrollRecord } from '../../models/Payroll';

export class AttendanceService {
  async clockPunch(
    employeeId: string,
    type: 'IN' | 'OUT',
    timestamp: Date,
    photoUrl: string | null,
    source: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL' = 'MOBILE'
  ): Promise<IAttendance> {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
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

    // Sync punch to PayrollRecord timesheet for Single Source of Truth on Web & Mobile
    try {
      const istTime = new Date(timestamp.getTime() + (5.5 * 3600 * 1000));
      const dateStr = istTime.toISOString().split('T')[0];
      const hours = String(istTime.getUTCHours()).padStart(2, '0');
      const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${mins}`;

      const records = await PayrollRecord.find({ employee_id: employeeId });
      for (const rec of records) {
        if (rec.timesheet && rec.timesheet.length > 0) {
          let updated = false;
          rec.timesheet = rec.timesheet.map((day: any) => {
            if (day.date === dateStr) {
              updated = true;
              if (type === 'IN') {
                return { ...day, startTime: timeStr };
              } else if (type === 'OUT') {
                return { ...day, endTime: timeStr };
              }
            }
            return day;
          });
          if (updated) {
            rec.markModified('timesheet');
            await rec.save();
          }
        }
      }
    } catch (e) {
      console.error('[Attendance Sync] Failed to sync punch to PayrollRecord timesheet:', e);
    }

    return saved;
  }

  async getLogs(startDate?: string, endDate?: string): Promise<IAttendance[]> {
    const query: any = {};
    if (startDate && endDate) {
      // Set endDate to end-of-day to include all records on the last day
      const endOfDay = new Date(endDate);
      endOfDay.setHours(23, 59, 59, 999);
      query.timestamp = {
        $gte: new Date(startDate),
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
    // Returns logs for a specific employee on a specific date (no auth required, used by Kiosk app)
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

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
    attendance.timestamp = newTimestamp;
    if (source) {
      attendance.source = source;
    }
    const saved = await attendance.save();

    // Sync edit with any PayrollRecord.timesheet rows for this employee
    try {
      const istTime = new Date(newTimestamp.getTime() + (5.5 * 3600 * 1000));
      const dateStr = istTime.toISOString().split('T')[0];
      const hours = String(istTime.getUTCHours()).padStart(2, '0');
      const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${mins}`;

      const records = await PayrollRecord.find({ employee_id: attendance.employeeId });
      for (const rec of records) {
        if (rec.timesheet && rec.timesheet.length > 0) {
          let updated = false;
          rec.timesheet = rec.timesheet.map((day: any) => {
            if (day.date === dateStr) {
              updated = true;
              if (attendance.type === 'IN') {
                return { ...day, startTime: timeStr };
              } else if (attendance.type === 'OUT') {
                return { ...day, endTime: timeStr };
              }
            }
            return day;
          });
          if (updated) {
            rec.markModified('timesheet');
            await rec.save();
          }
        }
      }
    } catch (e) {
      console.error('Failed to sync editPunch with PayrollRecord timesheet:', e);
    }

    return saved;
  }

  async deletePunch(id: string): Promise<boolean> {
    const attendance = await Attendance.findById(id);
    if (!attendance) return false;

    const empId = attendance.employeeId;
    const punchType = attendance.type;
    const istTime = new Date(attendance.timestamp.getTime() + (5.5 * 3600 * 1000));
    const dateStr = istTime.toISOString().split('T')[0];

    const result = await Attendance.findByIdAndDelete(id);

    // Sync deletion with any PayrollRecord.timesheet rows for this employee
    try {
      const records = await PayrollRecord.find({ employee_id: empId });
      for (const rec of records) {
        if (rec.timesheet && rec.timesheet.length > 0) {
          let updated = false;
          rec.timesheet = rec.timesheet.map((day: any) => {
            if (day.date === dateStr) {
              updated = true;
              if (punchType === 'IN') {
                return { ...day, startTime: '' };
              } else if (punchType === 'OUT') {
                return { ...day, endTime: '' };
              }
            }
            return day;
          });
          if (updated) {
            rec.markModified('timesheet');
            await rec.save();
          }
        }
      }
    } catch (e) {
      console.error('Failed to sync deletePunch with PayrollRecord timesheet:', e);
    }

    return !!result;
  }
}

export const attendanceService = new AttendanceService();
