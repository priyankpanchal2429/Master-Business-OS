import { Router } from 'express';
import { MachineController } from './machine.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// All machine routes require authentication
router.use(protect);

// --- Machines ---
router.put('/reorder', MachineController.reorderMachines);
router.get('/with-models', MachineController.getMachinesWithModels);
router.get('/', MachineController.getMachines);
router.get('/:id', MachineController.getMachine);
router.post('/', MachineController.createMachine);
router.put('/:id', MachineController.updateMachine);
router.delete('/:id', MachineController.deleteMachine);

// --- Machine Models ---
router.put('/:machineId/models/reorder', MachineController.reorderModels);
router.get('/:machineId/models', MachineController.getModels);
router.post('/:machineId/models', MachineController.createModel);

// Note: these routes use modelId directly for cleaner paths
router.get('/models/:modelId', MachineController.getModel);
router.put('/models/:modelId', MachineController.updateModel);
router.delete('/models/:modelId', MachineController.deleteModel);

export default router;
