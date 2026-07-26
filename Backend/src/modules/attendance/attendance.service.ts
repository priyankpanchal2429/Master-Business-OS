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
      query.timestamp = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    return await Attendance.find(query)
      .populate('employeeId', 'firstName lastName employeeId profilePicture')
      .sort({ timestamp: -1 })
      .exec();
  }

  async getKioskEmployees(): Promise<any[]> {
    // Return only non-sensitive data required for the Kiosk dropdown
    return await Employee.find({ status: { $ne: 'RESIGNED' } })
      .select('firstName lastName employeeId _id')
      .sort({ firstName: 1 })
      .exec();
  }
}

export const attendanceService = new AttendanceService();
