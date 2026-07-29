import { Request, Response } from 'express';
import { attendanceService } from './attendance.service';

export class AttendanceController {
  async clockPunch(req: Request, res: Response): Promise<void> {
    try {
      const { employeeId, type, timestamp, source } = req.body;
      
      let photoUrl = null;
      if (req.file) {
        // Construct the URL path for the saved file
        // req.file.path is typically something like "public/uploads/attendance/filename.jpg"
        // We want to serve it as "/public/uploads/attendance/filename.jpg"
        photoUrl = `/public/uploads/attendance/${req.file.filename}`;
      }

      if (!employeeId || !type || !timestamp) {
        res.status(400).json({ message: 'Missing required fields: employeeId, type, or timestamp' });
        return;
      }

      const attendance = await attendanceService.clockPunch(
        employeeId,
        type,
        new Date(timestamp),
        photoUrl,
        source || 'MOBILE'
      );

      res.status(201).json({ message: 'Punch logged successfully', attendance });
    } catch (error: any) {
      console.error('Error logging punch:', error);
      res.status(500).json({ message: error.message || 'Server Error' });
    }
  }

  async getLogs(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query;
      const logs = await attendanceService.getLogs(
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.status(200).json(logs);
    } catch (error: any) {
      console.error('Error fetching logs:', error);
      res.status(500).json({ message: 'Server Error' });
    }
  }

  async getKioskEmployees(req: Request, res: Response): Promise<void> {
    try {
      const employees = await attendanceService.getKioskEmployees();
      res.status(200).json(employees);
    } catch (error: any) {
      console.error('Error fetching kiosk employees:', error);
      res.status(500).json({ message: 'Server Error' });
    }
  }
  async getKioskLogs(req: Request, res: Response): Promise<void> {
    try {
      const { employeeId, date } = req.query;
      if (!employeeId || !date) {
        res.status(400).json({ message: 'Missing required query params: employeeId, date' });
        return;
      }
      const logs = await attendanceService.getKioskLogs(
        employeeId as string,
        date as string
      );
      res.status(200).json(logs);
    } catch (error: any) {
      console.error('Error fetching kiosk logs:', error);
      res.status(500).json({ message: 'Server Error' });
    }
  }

  async getKioskDashboard(req: Request, res: Response): Promise<void> {
    try {
      const { date, offset } = req.query;
      if (!date) {
        res.status(400).json({ message: 'Missing required query param: date' });
        return;
      }
      const tzOffset = offset ? parseInt(offset as string, 10) : -330;
      const dashboard = await attendanceService.getKioskDashboard(date as string, tzOffset);
      res.status(200).json(dashboard);
    } catch (error: any) {
      console.error('Error fetching kiosk dashboard:', error);
      res.status(500).json({ message: 'Server Error' });
    }
  }

  async getKioskAvatar(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const avatar = await attendanceService.getKioskAvatar(id);
      // Return as JSON with long cache header since avatars rarely change
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.status(200).json({ avatar });
    } catch (error: any) {
      console.error('Error fetching avatar:', error);
      res.status(500).json({ message: 'Server Error' });
    }
  }

  async editPunch(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { timestamp, source } = req.body;
      if (!timestamp) {
        res.status(400).json({ message: 'Missing required field: timestamp' });
        return;
      }
      const updated = await attendanceService.editPunch(id, new Date(timestamp), source);
      res.status(200).json({ message: 'Punch updated successfully', attendance: updated });
    } catch (error: any) {
      console.error('Error editing punch:', error);
      res.status(500).json({ message: error.message || 'Server Error' });
    }
  }

  async deletePunch(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const success = await attendanceService.deletePunch(id);
      if (success) {
        res.status(200).json({ message: 'Punch deleted successfully' });
      } else {
        res.status(404).json({ message: 'Punch not found' });
      }
    } catch (error: any) {
      console.error('Error deleting punch:', error);
      res.status(500).json({ message: error.message || 'Server Error' });
    }
  }
}

export const attendanceController = new AttendanceController();
