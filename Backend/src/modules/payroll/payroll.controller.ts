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
        // Basic RBAC: ADMIN sees all, STAFF sees ? 
        // This endpoint lists ALL for a period. STAFF should probably not call this or get filtered.
        // Prompt says: "STAFF: read-only own payslips only".
        // This endpoint seems to be "Get Run Details (Admin View)".

        if (req.user!.role === 'STAFF') {
            return res.status(403).json({ error: 'Access Denied: Staff cannot view full payroll run' });
        }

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
