import { Request, Response, NextFunction } from 'express';
import { PayrollService } from './payroll.service';

export const createPeriod = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const period = await PayrollService.createPeriod(req.user!.id, req.body);
        res.status(201).json({ success: true, data: period });
    } catch (error) {
        next(error);
    }
};

export const calculateRun = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { periodId } = req.body;
        if (!periodId) return res.status(400).json({ error: 'periodId required' });

        const result = await PayrollService.calculatePayrollRun(req.user!.id, periodId);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const updatePayslip = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const updated = await PayrollService.updatePayslip(req.user!.id, id, req.body);
        res.status(200).json({ success: true, data: updated });
    } catch (error) {
        next(error);
    }
};

export const ensureRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { periodId, employeeId } = req.body;
        const record = await PayrollService.ensureRecord(req.user!.id, periodId, employeeId);
        res.status(200).json({ success: true, data: record });
    } catch (error) {
        next(error);
    }
};

export const saveTimesheet = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { timesheet, advance_entries, stats, manual_additions, manual_deductions, manual_reason } = req.body;
        const updated = await PayrollService.saveTimesheet(req.user!.id, id, { timesheet, advance_entries, stats, manual_additions, manual_deductions, manual_reason });
        res.status(200).json({ success: true, data: updated });
    } catch (error) {
        next(error);
    }
};

export const finalizeRun = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params; // Period ID
        const result = await PayrollService.finalizeRun(req.user!.id, id);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const getPeriods = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const periods = await PayrollService.getPeriods();
        res.status(200).json({ success: true, data: periods });
    } catch (error) {
        next(error);
    }
};

export const getPayslips = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { periodId } = req.params;

        const slips = await PayrollService.getPayslips(periodId);
        res.status(200).json({ success: true, data: slips });
    } catch (error) {
        next(error);
    }
};

export const getDraft = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const draft = await PayrollService.getPayrollDraft();
        res.status(200).json(draft);
    } catch (error) {
        next(error);
    }
};

export const getDashboardStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const stats = await PayrollService.getDashboardStats();
        res.status(200).json({ success: true, data: stats });
    } catch (error) {
        next(error);
    }
};

export const getPayrollEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Optional: periodStartDate for effective salary calculation
        const periodStartDate = req.query.periodStartDate ? String(req.query.periodStartDate) : undefined;
        const employees = await PayrollService.getPayrollEmployees(periodStartDate);
        res.status(200).json({ success: true, data: employees });
    } catch (error) {
        next(error)
    }
};

export const getAttendanceLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { periodId } = req.query;
        if (!periodId) return res.status(400).json({ error: 'periodId query param required' });

        const logs = await PayrollService.getAttendanceLogs(String(periodId));
        res.status(200).json({ success: true, data: logs });
    } catch (error) {
        next(error);
    }
};



// getUnpaidObligations removed as per cleanup task

export const getEmployeeAttendanceHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const history = await PayrollService.getEmployeeAttendanceHistory(id);
        res.status(200).json({ success: true, data: history });
    } catch (error) {
        next(error);
    }
};

export const getEmployeePayslipsHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const history = await PayrollService.getEmployeePayslips(id);
        res.status(200).json({ success: true, data: history });
    } catch (error) {
        next(error);
    }
};

export const getPayrollRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const record = await PayrollService.getPayrollRecord(id);
        res.status(200).json({ success: true, data: record });
    } catch (error) {
        next(error);
    }
};
