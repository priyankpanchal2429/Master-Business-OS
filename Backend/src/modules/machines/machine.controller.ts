import { Request, Response, NextFunction } from 'express';
import { MachineService } from './machine.service';

export class MachineController {
    // --- Machines ---
    static async getMachines(req: Request, res: Response, next: NextFunction) {
        try {
            const machines = await MachineService.getAllMachines();
            res.status(200).json({ success: true, data: machines });
        } catch (error) {
            next(error);
        }
    }

    static async getMachinesWithModels(req: Request, res: Response, next: NextFunction) {
        try {
            const machines = await MachineService.getMachinesWithModels();
            res.status(200).json({ success: true, data: machines });
        } catch (error) {
            next(error);
        }
    }

    static async getMachine(req: Request, res: Response, next: NextFunction) {
        try {
            const machine = await MachineService.getMachineById(req.params.id);
            if (!machine) return res.status(404).json({ success: false, error: 'Machine not found' });
            res.status(200).json({ success: true, data: machine });
        } catch (error) {
            next(error);
        }
    }

    static async createMachine(req: Request, res: Response, next: NextFunction) {
        try {
            const { name, description } = req.body || {};
            const machine = await MachineService.createMachine({ name, description });
            res.status(201).json({ success: true, data: machine });
        } catch (error) {
            next(error);
        }
    }

    static async updateMachine(req: Request, res: Response, next: NextFunction) {
        try {
            const { name, description, isActive } = req.body || {};
            const payload = {
                ...(name !== undefined && { name }),
                ...(description !== undefined && { description }),
                ...(isActive !== undefined && { isActive }),
            };
            const machine = await MachineService.updateMachine(req.params.id, payload);
            if (!machine) return res.status(404).json({ success: false, error: 'Machine not found' });
            res.status(200).json({ success: true, data: machine });
        } catch (error) {
            next(error);
        }
    }

    static async deleteMachine(req: Request, res: Response, next: NextFunction) {
        try {
            const machine = await MachineService.deleteMachine(req.params.id);
            if (!machine) return res.status(404).json({ success: false, error: 'Machine not found' });
            res.status(200).json({ success: true, data: machine });
        } catch (error) {
            next(error);
        }
    }

    static async reorderMachines(req: Request, res: Response, next: NextFunction) {
        try {
            await MachineService.reorderMachines(req.body.items);
            res.status(200).json({ success: true });
        } catch (error) {
            next(error);
        }
    }

    // --- Machine Models ---
    static async getModels(req: Request, res: Response, next: NextFunction) {
        try {
            const models = await MachineService.getMachineModels(req.params.machineId);
            res.status(200).json({ success: true, data: models });
        } catch (error) {
            next(error);
        }
    }

    static async getModel(req: Request, res: Response, next: NextFunction) {
        try {
            const model = await MachineService.getMachineModelById(req.params.modelId);
            if (!model) return res.status(404).json({ success: false, error: 'Model not found' });
            res.status(200).json({ success: true, data: model });
        } catch (error) {
            next(error);
        }
    }

    static async createModel(req: Request, res: Response, next: NextFunction) {
        try {
            const { model_number, description, parts } = req.body || {};
            const model = await MachineService.createMachineModel(req.params.machineId, {
                model_number,
                description,
                parts,
            });
            res.status(201).json({ success: true, data: model });
        } catch (error) {
            next(error);
        }
    }

    static async updateModel(req: Request, res: Response, next: NextFunction) {
        try {
            const { model_number, description, parts, isActive } = req.body || {};
            const payload = {
                ...(model_number !== undefined && { model_number }),
                ...(description !== undefined && { description }),
                ...(parts !== undefined && { parts }),
                ...(isActive !== undefined && { isActive }),
            };
            const model = await MachineService.updateMachineModel(req.params.modelId, payload);
            if (!model) return res.status(404).json({ success: false, error: 'Model not found' });
            res.status(200).json({ success: true, data: model });
        } catch (error) {
            next(error);
        }
    }

    static async deleteModel(req: Request, res: Response, next: NextFunction) {
        try {
            const model = await MachineService.deleteMachineModel(req.params.modelId);
            if (!model) return res.status(404).json({ success: false, error: 'Model not found' });
            res.status(200).json({ success: true, data: model });
        } catch (error) {
            next(error);
        }
    }

    static async reorderModels(req: Request, res: Response, next: NextFunction) {
        try {
            await MachineService.reorderModels(req.params.machineId, req.body.items);
            res.status(200).json({ success: true });
        } catch (error) {
            next(error);
        }
    }
}
