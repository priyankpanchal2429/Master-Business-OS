import Attendance, { IAttendance } from '../../models/Attendance';
import Employee from '../../models/Employee';
import { PayrollRecord } from '../../models/Payroll';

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

      // eSSL device sends local time (e.g. "2026-07-28 20:07:00")
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute, second] = timePart.split(':').map(Number);

      // Construct UTC Date representing local IST time (+05:30)
      const punchDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second) - (5.5 * 3600 * 1000));
      if (isNaN(punchDate.getTime())) continue;

      // Find employee by biometric_id or sequence ID fallback
      const cleanBioId = bioUserId.trim();
      const bioIdNum = parseInt(cleanBioId, 10);
      const employee = await Employee.findOne({
        $or: [
          { biometric_id: cleanBioId },
          { biometric_id: bioUserId },
          ...(!isNaN(bioIdNum) ? [{ biometric_id: String(bioIdNum) }, { sequence: bioIdNum }] : [])
        ],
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

      // Calculate exact local IST start and end of day in UTC
      // 00:00:00 IST = (00:00:00 UTC - 5.5 hours) of that year/month/day
      const startOfDay = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
      const endOfDay = new Date(startOfDay.getTime() + (24 * 3600 * 1000) - 1);

      const todayPunches = await Attendance.find({
        employeeId: employee._id,
        timestamp: { $gte: startOfDay, $lte: endOfDay }
      }).sort({ timestamp: 1 });

      // Auto-detect punch type:
      // If 1st scan of the day -> IN
      // If 2nd scan of the day -> OUT
      let punchType: 'IN' | 'OUT' = 'IN';
      const lastPunch = todayPunches[todayPunches.length - 1];

      if (lastPunch && lastPunch.type === 'IN') {
        punchType = 'OUT';
      } else {
        punchType = 'IN';
      }

      await Attendance.create({
        employeeId: employee._id,
        type: punchType,
        timestamp: punchDate,
        photoUrl: null,
        source: 'BIOMETRIC'
      });

      // Sync punch to PayrollRecord timesheet for Single Source of Truth on Web & Mobile
      try {
        const istTime = new Date(punchDate.getTime() + (5.5 * 3600 * 1000));
        const dateStr = istTime.toISOString().split('T')[0];
        const hours = String(istTime.getUTCHours()).padStart(2, '0');
        const mins = String(istTime.getUTCMinutes()).padStart(2, '0');
        const timeStr = `${hours}:${mins}`;

        const records = await PayrollRecord.find({ employee_id: employee._id });
        for (const rec of records) {
          if (rec.timesheet && rec.timesheet.length > 0) {
            let updated = false;
            rec.timesheet = rec.timesheet.map((day: any) => {
              if (day.date === dateStr) {
                updated = true;
                if (punchType === 'IN') {
                  return { ...day, startTime: timeStr };
                } else if (punchType === 'OUT') {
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
        console.error('[Biometric Sync] Failed to sync punch to PayrollRecord timesheet:', e);
      }

      processedCount++;
    }

    return processedCount;
  }
}

export const biometricService = new BiometricService();
