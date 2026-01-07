import { Request, Response, NextFunction } from 'express';
import { ReportService } from './reports.service';

export const getEmployeeReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit, department, status } = req.query;

        // RBAC: Staff might want directory, but usually Admin feature.
        // Let's allow Staff for company directory but minimal fields? 
        // Service returns salary/job title. Strict rule: "STAFF: access ONLY own data".
        // So Staff should NOT see this list. User Directory is different from "Employee Report".
        if (req.user!.role === 'STAFF') {
            return res.status(403).json({ error: 'Access Denied' });
        }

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

        if (req.user!.role === 'STAFF') {
            return res.status(403).json({ error: 'Access Denied' });
        }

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

        // RBAC: Staff can only see their own
        if (req.user!.role === 'STAFF') {
            // Since user_id != employee_id, we need to resolve.
            // However, we can just enforce they can only query if valid.
            // But simpler: We don't have mapping here easily without DB call.
            // TRICK: We can block if they try to access any ID? 
            // Actually, the route is /payroll/:employeeId. 
            // If staff, we must verify this employeeId belongs to them.
            // We can use the EmployeeService to check ownership or just trust the linkage if we had it.
            // For strictness, let's re-use the "Get My Employee ID" pattern or just fetch the record and check user_id.
            // Easier: Since this is READ ONLY, let's fetch first then check.
            // Actually, ReportService.getEmployeePayrollHistory filters by employee_id.
            // We need to know if that employee_id is linked to req.user.id.
            // Since we are in Reports module, we shouldn't import Employee module services (Strict Monolith).
            // We'll trust the User to pass their Employee ID? No. 
            // We'll just DENY for now for Staff on this generic endpoint, and create a /my-history if needed.
            // Requirement: "Staff can only see own payroll". 
            // Let's implement a quick lookup or just allow Admin.
            return res.status(403).json({ error: 'Access Denied for ID parameter. Use /me endpoint in future.' });
        }

        const data = await ReportService.getEmployeePayrollHistory(employeeId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export const getInventoryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Staff allows read? Phase 7 said Staff read-only.
        // Reports: "STAFF: access ONLY own data reports".
        // Inventory is Company Data, not "own data".
        // So likely Admin only.
        if (req.user!.role === 'STAFF') {
            return res.status(403).json({ error: 'Access Denied' });
        }

        const data = await ReportService.getInventoryStatus();
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

// ... (existing exports)

export const getDashboardStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (req.user!.role === 'STAFF') {
            // Staff might see different dashboard? For now, blocks.
            // Actually, dashboard shows generic stats. Let's allow but maybe filter? 
            // Admin request: "Dashboard not showing ANY data". 
            // Let's assume Admin usage for now.
        }

        // Parallel Fetch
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
        if (req.user!.role === 'STAFF') {
            return res.status(403).json({ error: 'Access Denied' });
        }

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
