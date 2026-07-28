import Attendance, { IAttendance } from '../../models/Attendance';
import Employee from '../../models/Employee';

export class BiometricService {
  /**
   * Process raw ADMS log push data from eSSL AiFace Mars device.
   * eSSL ADMS payload format (plain text lines):
   * USER_ID \t TIMESTAMP \t STATUS \t VERIFY_TYPE
   * Example:
   * 101	2026-07-28 19:30:00	0	1	0	0
   */
  async processAdmsLogPush(rawBody: string, deviceSn?: string): Promise<number> {
    if (!rawBody || typeof rawBody !== 'string') {
      return 0;
    }

    const lines = rawBody.split(/\r?\n/).filter(line => line.trim().length > 0);
    let processedCount = 0;

    for (const line of lines) {
      // Split by tab or multiple spaces
      const parts = line.trim().split(/[\t\s]+/);
      if (parts.length < 2) continue;

      const bioUserId = parts[0];
      const datePart = parts[1];
      const timePart = parts[2];

      // Validate date and time parts
      if (!datePart || !timePart || !datePart.includes('-') || !timePart.includes(':')) {
        continue;
      }

      const timestampStr = `${datePart}T${timePart}+05:30`;
      const punchDate = new Date(timestampStr);
      if (isNaN(punchDate.getTime())) continue;

      // Status code: 0=IN, 1=OUT (if provided by hardware keys)
      const rawStatus = parts[3];

      // Find employee by biometric_id
      const employee = await Employee.findOne({
        biometric_id: bioUserId,
        status: { $ne: 'RESIGNED' },
        deleted_at: null
      });

      if (!employee) {
        console.warn(`[Biometric Sync] Device ${deviceSn || 'UNKNOWN'}: No active employee found for Biometric ID: "${bioUserId}"`);
        continue;
      }

      // De-duplication: skip accidental double-scans within 30 seconds
      const thirtySecsBefore = new Date(punchDate.getTime() - 30 * 1000);
      const thirtySecsAfter = new Date(punchDate.getTime() + 30 * 1000);

      const existingDuplicate = await Attendance.findOne({
        employeeId: employee._id,
        timestamp: { $gte: thirtySecsBefore, $lte: thirtySecsAfter }
      });

      if (existingDuplicate) {
        continue; // Skip duplicate double-scan
      }

      // Determine IN vs OUT type
      let punchType: 'IN' | 'OUT' = 'IN';
      if (rawStatus === '1') {
        punchType = 'OUT';
      } else if (rawStatus === '0') {
        punchType = 'IN';
      } else {
        // Auto-detect based on today's logs for this employee
        const startOfDay = new Date(punchDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(punchDate);
        endOfDay.setHours(23, 59, 59, 999);

        const todayPunches = await Attendance.find({
          employeeId: employee._id,
          timestamp: { $gte: startOfDay, $lte: endOfDay }
        }).sort({ timestamp: 1 });

        const latestPunch = todayPunches[todayPunches.length - 1];
        if (latestPunch && latestPunch.type === 'IN') {
          punchType = 'OUT';
        } else {
          punchType = 'IN';
        }
      }

      await Attendance.create({
        employeeId: employee._id,
        type: punchType,
        timestamp: punchDate,
        photoUrl: null,
        source: 'BIOMETRIC'
      });

      processedCount++;
    }

    return processedCount;
  }
}

export const biometricService = new BiometricService();
