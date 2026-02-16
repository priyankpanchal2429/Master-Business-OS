import { Request, Response, NextFunction } from 'express';
import Employee from '../models/Employee';
import { PayrollRecord } from '../models/Payroll';

export const checkResignedLock = async (req: Request, res: Response, next: NextFunction) => {
    try {
        let employeeId;

        // 1. Extract Employee ID from various input sources
        if (req.body.employeeId) {
            employeeId = req.body.employeeId;
        } else if (req.params.id) {
            // Probably a Record ID (PayrollRecord)
            const record = await PayrollRecord.findById(req.params.id);
            if (record) {
                employeeId = record.employee_id;
            }
        }

        if (!employeeId) {
            // If we can't identify the employee, we proceed (other validations will catch missing IDs)
            // Or strictly, if it's a route that requires employee context, we should fail? 
            // For now, let's assume if we can't find ID, we can't lock.
            return next();
        }

        // 2. Check Employee Status
        const employee = await Employee.findById(employeeId);

        if (employee && employee.status === 'RESIGNED') {
            return res.status(403).json({
                success: false,
                message: 'Action blocked: Employee has resigned. Data is read-only.'
            });
        }

        next();
    } catch (error) {
        console.error('Resigned Lock Check Failed:', error);
        res.status(500).json({ success: false, message: 'Internal Server Error during lock check' });
    }
};
