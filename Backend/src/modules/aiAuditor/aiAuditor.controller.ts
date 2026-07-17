import { Request, Response, NextFunction } from 'express';
import { AiAuditorService } from './aiAuditor.service';
import path from 'path';

const auditorService = new AiAuditorService();
// Workspace root is parent of Backend process
const getWorkspaceRoot = () => {
    return path.resolve(process.cwd(), '..');
};

export const scanCodebase = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const root = getWorkspaceRoot();
        const issues = auditorService.runScan(root);
        res.status(200).json({
            success: true,
            data: {
                issues,
                summary: {
                    total: issues.length,
                    critical: issues.filter(i => i.severity === 'CRITICAL' && i.status !== 'FIXED').length,
                    high: issues.filter(i => i.severity === 'HIGH' && i.status !== 'FIXED').length,
                    medium: issues.filter(i => i.severity === 'MEDIUM' && i.status !== 'FIXED').length,
                    low: issues.filter(i => i.severity === 'LOW' && i.status !== 'FIXED').length,
                    fixed: auditorService.getFixedLogs().length
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getIssues = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const issues = auditorService.getIssues();
        const logs = auditorService.getFixedLogs();
        res.status(200).json({
            success: true,
            data: {
                issues,
                fixedLogs: logs
            }
        });
    } catch (error) {
        next(error);
    }
};

export const autoFixIssue = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const root = getWorkspaceRoot();
        const success = auditorService.autoFix(id, root);
        if (success) {
            res.status(200).json({ success: true, message: 'Issue fixed successfully' });
        } else {
            res.status(400).json({ error: 'Issue could not be fixed or requires manual approval' });
        }
    } catch (error) {
        next(error);
    }
};

export const approveChange = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const root = getWorkspaceRoot();
        const success = auditorService.approveChange(id, root);
        if (success) {
            res.status(200).json({ success: true, message: 'Change approved and applied successfully' });
        } else {
            res.status(400).json({ error: 'Failed to apply approved change' });
        }
    } catch (error) {
        next(error);
    }
};

export const rejectChange = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const success = auditorService.rejectChange(id);
        if (success) {
            res.status(200).json({ success: true, message: 'Change rejected and discarded' });
        } else {
            res.status(400).json({ error: 'Failed to reject change' });
        }
    } catch (error) {
        next(error);
    }
};

export const getDocumentation = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const root = getWorkspaceRoot();
        const docs = auditorService.generateDocumentation(root);
        res.status(200).json({
            success: true,
            data: docs
        });
    } catch (error) {
        next(error);
    }
};
