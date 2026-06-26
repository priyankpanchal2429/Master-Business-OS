import { Router } from 'express';
import { I9Controller } from './i9.controller';

const router = Router();

router.get('/', I9Controller.getAllForms);
router.get('/:id', I9Controller.getFormById);
router.post('/', I9Controller.createForm);
router.put('/:id', I9Controller.updateForm);
router.delete('/:id', I9Controller.deleteForm);

export default router;
