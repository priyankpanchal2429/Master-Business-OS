import { Request, Response, NextFunction } from 'express';
import { ReportService } from './reports.service';

export const getEmployeeReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit, department, status } = req.query;

        const result = await ReportService.getEmployees({
            page: Number(page),
            limit: Number(limit),
            department: department as string,
            status: status as string
        });
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
};

export const getPayrollSummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { startDate, endDate } = req.query;

        const data = await ReportService.getPayrollSummary({
            startDate: startDate as string,
            endDate: endDate as string
        });
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export const getEmployeePayrollHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { employeeId } = req.params;

        const data = await ReportService.getEmployeePayrollHistory(employeeId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export const getInventoryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await ReportService.getInventoryStatus();
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

// ... (existing exports)

export const getDashboardStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Parallel Fetch with Fault Tolerance
        const results = await Promise.allSettled([
            ReportService.getInventoryStatus(),
            ReportService.getEmployees({ limit: 1 })
        ]);

        const inventory = results[0].status === 'fulfilled' ? results[0].value : { summary: { totalValue: 0 } };
        const employees = results[1].status === 'fulfilled' ? results[1].value : { total: 0 };

        if (results[0].status === 'rejected') console.error('Dashboard: Inventory fetch failed', results[0].reason);
        if (results[1].status === 'rejected') console.error('Dashboard: Employee fetch failed', results[1].reason);

        res.status(200).json({
            success: true,
            data: {
                revenue: 0, // Mocked until Sales Module
                employees: employees.total || 0,
                inventory_value: inventory.summary?.totalValue || 0,
                inventory_count: inventory.summary?.totalItems || 0,
                low_stock_count: inventory.details?.filter((i: any) => i.stock_status === 'LOW_STOCK').length || 0,
                active_vendors: 0, // Mocked
                pending_tasks: 0 // Mocked
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const result = await ReportService.getAuditLogs({
            page: Number(req.query.page),
            limit: Number(req.query.limit),
            target_table: req.query.target_table as string,
            action_type: req.query.action_type as string,
            startDate: req.query.startDate as string,
            endDate: req.query.endDate as string
        });
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
};
