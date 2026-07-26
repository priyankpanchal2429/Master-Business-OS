import Attendance, { IAttendance } from '../../models/Attendance';
import Employee from '../../models/Employee';

export class AttendanceService {
  async clockPunch(
    employeeId: string,
    type: 'IN' | 'OUT',
    timestamp: Date,
    photoUrl: string | null
  ): Promise<IAttendance> {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new Error('Employee not found');
    }

    const attendance = new Attendance({
      employeeId,
      type,
      timestamp,
      photoUrl
    });

    return await attendance.save();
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
    // Return only non-sensitive data required for the Kiosk dropdown (includes profile_picture for avatar)
    return await Employee.find({ status: { $ne: 'RESIGNED' } })
      .select('first_name last_name profile_picture _id')
      .sort({ first_name: 1 })
      .exec();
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
}

export const attendanceService = new AttendanceService();
