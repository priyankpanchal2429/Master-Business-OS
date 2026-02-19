import { Request, Response, NextFunction } from 'express';
import Employee from '../../models/Employee';
import { PayrollRecord } from '../../models/Payroll';
import AuditLog from '../../models/AuditLog';
import mongoose from 'mongoose';

export const getArchiveStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        // 1. Employee Details
        const employee = await Employee.findById(id);
        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // 2. Payroll Stats aggregation
        // We will perform two aggregations or one faceted aggregation to keep it clean.
        // Let's do faceted if possible, or sequential. Sequential is fine.

        // A. General Totals (Payslips, Earnings)
        const summaryStats = await PayrollRecord.aggregate([
            { $match: { employee_id: new mongoose.Types.ObjectId(id) } },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    earnings: { $sum: "$net_pay" }
                }
            }
        ]);

        // B. Detailed Totals (OT Hours, Site Visits/Days Worked)
        // We need to unwind timesheet to sum hours and count days.
        const detailStats = await PayrollRecord.aggregate([
            { $match: { employee_id: new mongoose.Types.ObjectId(id) } },
            { $unwind: "$timesheet" },
            {
                $group: {
                    _id: null,
                    otHours: { $sum: "$timesheet.otHours" },
                    daysWorked: { $sum: 1 } // Each timesheet entry is a day worked/site visit
                }
            }
        ]);

        const summary = summaryStats[0] || { count: 0, earnings: 0 };
        const details = detailStats[0] || { otHours: 0, daysWorked: 0 };

        res.status(200).json({
            success: true,
            data: {
                totalPayslips: summary.count,
                totalEarnings: summary.earnings,
                totalOTHours: Math.round((details.otHours || 0) * 100) / 100,
                totalSiteVisits: details.daysWorked,
                isArchived: employee.status === 'RESIGNED',
                archiveLocked: employee.archive_locked
            }
        });

    } catch (error) {
        next(error);
    }
};

export const logArchiveDownload = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const employee = await Employee.findById(id);
        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // Log to Audit
        await AuditLog.create({
            actor_user_id: req.user!.id,
            target_collection: 'employees',
            target_record_id: id,
            action_type: 'ARCHIVE_DOWNLOAD_FULL',
            new_values: {
                timestamp: new Date(),
                ip: req.ip,
                userAgent: req.get('User-Agent')
            }
        });

        res.status(200).json({ success: true, message: 'Download logged successfully' });
    } catch (error) {
        next(error);
    }
};

export const toggleArchiveLock = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { locked } = req.body; // true or false

        const employee = await Employee.findByIdAndUpdate(
            id,
            { archive_locked: locked },
            { new: true }
        );

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // Log Change
        await AuditLog.create({
            actor_user_id: req.user!.id,
            target_collection: 'employees',
            target_record_id: id,
            action_type: locked ? 'ARCHIVE_LOCK' : 'ARCHIVE_UNLOCK',
            new_values: { locked }
        });

        res.status(200).json({ success: true, data: employee });
    } catch (error) {
        next(error);
    }
};
