import { Request, Response, NextFunction } from 'express';
import { EmployeeService } from './employee.service';
import { CreateEmployeeDTO, UpdateEmployeeDTO } from './employee.types';

export const createEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data: CreateEmployeeDTO = req.body;
        // Basic validation
        if (!data.email || !data.password || !data.first_name || !data.last_name || !data.role) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const employee = await EmployeeService.createEmployee(req.user!.id, data);
        res.status(201).json({ success: true, data: employee });
    } catch (error: any) {
        if (error.constraint === 'users_email_key') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        next(error);
    }
};

export const getEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // RBAC: STAFF can only see themselves (or nothing? Prompt says "STAFF: read self only").
        // If STAFF calls list, we might return only their record or 403.
        // Standard pattern: Admin lists all, Staff lists self (array of 1).

        if (req.user!.role === 'STAFF') {
            const all = await EmployeeService.getAllEmployees(); // Inefficent but keeping service simple
            // Filter in memory for now OR strictly implement getMyEmployee
            // Better:
            const myEmp = all.filter(e => e.user_id === req.user!.id);
            return res.status(200).json({ success: true, data: myEmp });
        }

        const employees = await EmployeeService.getAllEmployees();
        res.status(200).json({ success: true, data: employees });
    } catch (error) {
        next(error);
    }
};

export const getEmployeeById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const employee = await EmployeeService.getEmployeeById(id);

        if (!employee) {
            return res.status(404).json({ error: 'Employee not found' });
        }

        // RBAC: STAFF can only read OWN record
        if (req.user!.role === 'STAFF') {
            if (employee.user_id !== req.user!.id) {
                return res.status(403).json({ error: 'Access denied' });
            }
        }

        res.status(200).json({ success: true, data: employee });
    } catch (error) {
        next(error);
    }
};

export const updateEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const data: UpdateEmployeeDTO = req.body;

        // RBAC: Only ADMIN/OWNER can update? Or Staff can update self? 
        // Usually HR updates profile. Let's assume ADMIN/OWNER only for now as per "STAFF: read self only".
        // Prompt says: "STAFF: read self only". Meaning NO WRITE.

        const updated = await EmployeeService.updateEmployee(req.user!.id, id, data);
        res.status(200).json({ success: true, data: updated });
    } catch (error) {
        next(error);
    }
};

export const deleteEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        await EmployeeService.deleteEmployee(req.user!.id, id);
        res.status(200).json({ success: true, message: 'Employee deleted' });
    } catch (error) {
        next(error);
    }
};
