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
            const machine = await MachineService.createMachine(req.body);
            res.status(201).json({ success: true, data: machine });
        } catch (error) {
            next(error);
        }
    }

    static async updateMachine(req: Request, res: Response, next: NextFunction) {
        try {
            const machine = await MachineService.updateMachine(req.params.id, req.body);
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
            const model = await MachineService.createMachineModel(req.params.machineId, req.body);
            res.status(201).json({ success: true, data: model });
        } catch (error) {
            next(error);
        }
    }

    static async updateModel(req: Request, res: Response, next: NextFunction) {
        try {
            const model = await MachineService.updateMachineModel(req.params.modelId, req.body);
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
