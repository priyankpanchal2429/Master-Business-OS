import { Machine } from '../../models/Machine';
import { MachineModel } from '../../models/MachineModel';
import { InventoryItem } from '../../models/Inventory';
import { runInTransaction } from '../../db/transaction';

export class MachineService {
    // --- Machines ---
    static async getAllMachines() {
        return Machine.find({ isActive: true }).sort({ sort_order: 1, name: 1 }).lean();
    }

    /**
     * Returns all active fleets paired with their lightweight model metadata (without heavy BOM parts/images)
     * in a single query batch to eliminate N+1 requests in pickers.
     */
    static async getMachinesWithModels() {
        const [machines, models] = await Promise.all([
            Machine.find({ isActive: true }).sort({ sort_order: 1, name: 1 }).lean(),
            MachineModel.find({ isActive: true })
                .select('_id machine_id model_number description sort_order')
                .sort({ sort_order: 1, model_number: 1 })
                .lean(),
        ]);

        const modelsByMachine = new Map<string, typeof models>();
        for (const model of models) {
            const key = String(model.machine_id);
            const list = modelsByMachine.get(key) || [];
            list.push(model);
            modelsByMachine.set(key, list);
        }

        return machines.map((m) => ({
            ...m,
            models: modelsByMachine.get(String(m._id)) || [],
        }));
    }

    static async getMachineById(id: string) {
        return Machine.findById(id).lean();
    }

    static async createMachine(data: { name: string; description?: string }) {
        const existing = await Machine.findOne({ name: data.name, isActive: true });
        if (existing) throw new Error('Machine with this name already exists');
        
        const machine = new Machine(data);
        return machine.save();
    }

    static async updateMachine(id: string, data: { name?: string; description?: string; isActive?: boolean }) {
        if (data.name) {
            const existing = await Machine.findOne({ name: data.name, _id: { $ne: id }, isActive: true });
            if (existing) throw new Error('Machine with this name already exists');
        }
        
        return Machine.findByIdAndUpdate(id, data, { new: true });
    }

    static async deleteMachine(id: string) {
        return runInTransaction(async (session) => {
            await MachineModel.updateMany({ machine_id: id }, { isActive: false }, { session: session ?? undefined });
            return Machine.findByIdAndUpdate(
                id,
                { isActive: false },
                { new: true, session: session ?? undefined }
            );
        });
    }

    static async reorderMachines(items: { id: string; sort_order: number }[]) {
        const bulkOps = items.map(item => ({
            updateOne: {
                filter: { _id: item.id },
                update: { sort_order: item.sort_order }
            }
        }));
        if (bulkOps.length > 0) {
            await Machine.bulkWrite(bulkOps);
        }
        return true;
    }

    // --- Machine Models ---
    static async getMachineModels(machineId: string) {
        return MachineModel.find({ machine_id: machineId, isActive: true })
            .populate('parts.part_id', 'sku name description current_stock unit_price image_url')
            .sort({ sort_order: 1, model_number: 1 })
            .lean();
    }

    static async getMachineModelById(modelId: string) {
        return MachineModel.findById(modelId)
            .populate('parts.part_id', 'sku name description current_stock unit_price image_url')
            .lean();
    }

    static async createMachineModel(machineId: string, data: { model_number: string; description?: string; parts?: any[] }) {
        const existing = await MachineModel.findOne({ machine_id: machineId, model_number: data.model_number, isActive: true });
        if (existing) throw new Error('Model number already exists for this machine');

        if (data.parts && data.parts.length > 0) {
            await this.validateParts(data.parts);
        }

        const model = new MachineModel({ ...data, machine_id: machineId });
        return model.save();
    }

    static async updateMachineModel(modelId: string, data: { model_number?: string; description?: string; parts?: any[]; isActive?: boolean }) {
        const currentModel = await MachineModel.findById(modelId);
        if (!currentModel) throw new Error('Model not found');

        if (data.model_number && data.model_number !== currentModel.model_number) {
            const existing = await MachineModel.findOne({ machine_id: currentModel.machine_id, model_number: data.model_number, isActive: true });
            if (existing) throw new Error('Model number already exists for this machine');
        }

        if (data.parts) {
            await this.validateParts(data.parts);
        }

        return MachineModel.findByIdAndUpdate(modelId, data, { new: true }).populate('parts.part_id', 'sku name description current_stock unit_price image_url');
    }

    static async deleteMachineModel(modelId: string) {
        return MachineModel.findByIdAndUpdate(modelId, { isActive: false }, { new: true });
    }

    static async reorderModels(machineId: string, items: { id: string; sort_order: number }[]) {
        const bulkOps = items.map(item => ({
            updateOne: {
                filter: { _id: item.id, machine_id: machineId },
                update: { sort_order: item.sort_order }
            }
        }));
        if (bulkOps.length > 0) {
            await MachineModel.bulkWrite(bulkOps);
        }
        return true;
    }

    // --- Helpers ---
    private static async validateParts(parts: any[]) {
        const partIds = parts.map(p => p.part_id);
        const uniquePartIds = [...new Set(partIds.map(id => id.toString()))];
        
        if (uniquePartIds.length !== parts.length) {
            throw new Error('Duplicate parts are not allowed in the BOM');
        }

        // Only check if they exist in the DB at all. Allow soft-deleted parts to remain in the BOM.
        const validItems = await InventoryItem.find({ _id: { $in: uniquePartIds } });
        if (validItems.length !== uniquePartIds.length) {
            const validIds = validItems.map(i => i._id.toString());
            const missing = uniquePartIds.filter(id => !validIds.includes(id));
            console.warn("WARNING: Some parts in the BOM no longer exist in the Inventory database:", missing);
            // Intentionally not throwing an error here. If an old part was hard-deleted, we still want to allow saving.
        }
    }
}
