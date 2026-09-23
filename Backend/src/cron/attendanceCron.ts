import cron from 'node-cron';
import fs from 'fs';
import path from 'path';
import Attendance from '../models/Attendance';
import logger from '../utils/logger';

export const startAttendanceCron = () => {
  // Run every night at 2:00 AM
  cron.schedule('0 2 * * *', async () => {
    logger.info('[CRON] Running attendance photo cleanup...');
    try {
      // Calculate date 7 days ago
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      // Find attendance records older than 7 days that still have a photoUrl
      const oldRecords = await Attendance.find({
        timestamp: { $lt: sevenDaysAgo },
        photoUrl: { $ne: null }
      });

      logger.info(`[CRON] Found ${oldRecords.length} old attendance records to clean up.`);

      for (const record of oldRecords) {
        if (record.photoUrl) {
          // Extract filename from the URL (e.g., /public/uploads/attendance/filename.jpg -> filename.jpg)
          const filename = path.basename(record.photoUrl);
          const filePath = path.join(__dirname, '../../../public/uploads/attendance', filename);

          // Delete the physical file if it exists
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            logger.info(`[CRON] Deleted photo: ${filename}`);
          }

          // Nullify the photoUrl in the database
          record.photoUrl = null;
          await record.save();
        }
      }

      logger.info('[CRON] Attendance photo cleanup finished successfully.');
    } catch (error) {
      logger.error('[CRON] Error during attendance photo cleanup:', error);
    }
  });
};
