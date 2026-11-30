import { Router } from 'express';
import multer from 'multer';
import {
    createItem,
    createMovement,
    getItems,
    getItemById,
    getItemImages,
    updateItem,
    deleteItem,
    getItemStock,
    getMovements,
    parseImportFile,
    executeCatalogImport
} from './inventory.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(protect);

// Items & Import
router.post('/items/import/parse', upload.single('file'), parseImportFile);
router.post('/items/import/execute', executeCatalogImport);
router.post('/items', createItem);
router.post('/items/images', getItemImages);
router.get('/items', getItems); // All read
router.get('/items/:id', getItemById);
router.put('/items/:id', updateItem);
router.delete('/items/:id', deleteItem);

// Stock & Movements
router.post('/movements', createMovement);
router.get('/movements', getMovements); // All read
router.get('/stock/:id', getItemStock);

export default router;

