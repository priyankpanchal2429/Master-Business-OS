import { Request, Response, NextFunction } from 'express';
import { attendanceService } from './attendance.service';

export class AttendanceController {
  async clockPunch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { employeeId, type, timestamp, source } = req.body;
      
      let photoUrl = null;
      if (req.file) {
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
    } catch (error) {
      next(error);
    }
  }

  async getLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { startDate, endDate } = req.query;
      const logs = await attendanceService.getLogs(
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.status(200).json(logs);
    } catch (error) {
      next(error);
    }
  }

  async getKioskEmployees(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const employees = await attendanceService.getKioskEmployees();
      res.status(200).json(employees);
    } catch (error) {
      next(error);
    }
  }

  async getKioskLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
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
    } catch (error) {
      next(error);
    }
  }

  async getKioskDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { date, offset } = req.query;
      if (!date) {
        res.status(400).json({ message: 'Missing required query param: date' });
        return;
      }
      const tzOffset = offset ? parseInt(offset as string, 10) : -330;
      const dashboard = await attendanceService.getKioskDashboard(date as string, tzOffset);
      res.status(200).json(dashboard);
    } catch (error) {
      next(error);
    }
  }

  async getKioskAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const avatar = await attendanceService.getKioskAvatar(id);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.status(200).json({ avatar });
    } catch (error) {
      next(error);
    }
  }

  private async handleUpsertDailyPunch(
    req: Request,
    res: Response,
    next: NextFunction,
    punchType: 'IN' | 'OUT'
  ): Promise<void> {
    try {
      const { employeeId, timestamp, source } = req.body;
      if (!employeeId || !timestamp) {
        res.status(400).json({ message: 'Missing required fields: employeeId, timestamp' });
        return;
      }
      const parsedTimestamp = new Date(timestamp);
      if (isNaN(parsedTimestamp.getTime())) {
        res.status(400).json({ message: 'Invalid timestamp format' });
        return;
      }
      const result =
        punchType === 'IN'
          ? await attendanceService.upsertClockIn(employeeId, parsedTimestamp, source || 'WEB')
          : await attendanceService.upsertClockOut(employeeId, parsedTimestamp, source || 'WEB');
      const label = punchType === 'IN' ? 'Clock-in' : 'Clock-out';
      res.status(result.mode === 'created' ? 201 : 200).json({
        message: result.mode === 'created' ? `${label} logged successfully` : `${label} updated successfully`,
        mode: result.mode,
        attendance: result.attendance
      });
    } catch (error) {
      next(error);
    }
  }

  upsertClockIn = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.handleUpsertDailyPunch(req, res, next, 'IN');

  upsertClockOut = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.handleUpsertDailyPunch(req, res, next, 'OUT');

  async editPunch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { timestamp, source } = req.body;
      if (!timestamp) {
        res.status(400).json({ message: 'Missing required field: timestamp' });
        return;
      }
      const updated = await attendanceService.editPunch(id, new Date(timestamp), source);
      res.status(200).json({ message: 'Punch updated successfully', attendance: updated });
    } catch (error) {
      next(error);
    }
  }

  async deletePunch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const success = await attendanceService.deletePunch(id);
      if (success) {
        res.status(200).json({ message: 'Punch deleted successfully' });
      } else {
        res.status(404).json({ message: 'Punch not found' });
      }
    } catch (error) {
      next(error);
    }
  }
}

export const attendanceController = new AttendanceController();
