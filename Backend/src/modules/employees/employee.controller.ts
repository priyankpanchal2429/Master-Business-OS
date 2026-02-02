import { Request, Response, NextFunction } from 'express';
import { EmployeeService } from './employee.service';
import { CreateEmployeeDTO, UpdateEmployeeDTO } from './employee.types';

export const createEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data: CreateEmployeeDTO = req.body;
        // Basic validation
        if (!data.first_name || !data.last_name) {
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

        res.status(200).json({ success: true, data: employee });
    } catch (error) {
        next(error);
    }
};

export const updateEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const data: UpdateEmployeeDTO = req.body;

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
export const getEmployeeAvatar = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const data = await EmployeeService.getEmployeeAvatar(id);

        if (!data) {
            return res.status(404).json({ error: 'Employee not found' });
        }

        // Cache Control for Images (1 day)
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export const reorderEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { orderedIds } = req.body;

        if (!Array.isArray(orderedIds)) {
            return res.status(400).json({ error: 'Invalid data format. Expected orderedIds array.' });
        }

        await EmployeeService.reorderEmployees(orderedIds);
        res.status(200).json({ success: true, message: 'Employees reordered successfully' });
    } catch (error) {
        next(error);
    }
};
