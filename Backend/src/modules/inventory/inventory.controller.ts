import { Request, Response, NextFunction } from 'express';
import { InventoryService } from './inventory.service';

export const createItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const item = await InventoryService.createItem(req.user!.id, req.body);
        res.status(201).json({ success: true, data: item });
    } catch (error: any) {
        if (error.message.includes('already exists')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
};

export const createMovement = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const movement = await InventoryService.createMovement(req.user!.id, req.body);
        res.status(201).json({ success: true, data: movement });
    } catch (error: any) {
        if (error.message.includes('Insufficient stock')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
};

export const getItems = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const items = await InventoryService.getItems();
        res.status(200).json({ success: true, data: items });
    } catch (error) {
        next(error);
    }
};

export const updateItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const item = await InventoryService.updateItem(req.user!.id, id, req.body);
        res.status(200).json({ success: true, data: item });
    } catch (error: any) {
        if (error.message.includes('already exists')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
};

export const deleteItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        await InventoryService.deleteItem(req.user!.id, id);
        res.status(200).json({ success: true, message: 'Item deleted' });
    } catch (error) {
        next(error);
    }
};

export const getItemStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const stock = await InventoryService.getItemStock(id);
        if (!stock) return res.status(404).json({ error: 'Item not found' });
        res.status(200).json({ success: true, data: stock });
    } catch (error) {
        next(error);
    }
};

export const getMovements = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const movements = await InventoryService.getMovements();
        res.status(200).json({ success: true, data: movements });
    } catch (error) {
        next(error);
    }
};

export const parseImportFile = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded. Please upload a valid .xlsx, .csv, or .pdf file.' });
        }
        const { items, detected_vendor } = await import('./inventory.import.service').then(m => m.InventoryImportService.parseCatalogFile(req.file!.buffer, req.file!.mimetype, req.file!.originalname));
        const preview = await import('./inventory.import.service').then(m => m.InventoryImportService.verifyCatalogPreview(items, detected_vendor));
        res.status(200).json({ success: true, data: preview });
    } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to parse uploaded catalog file.' });
    }
};

export const executeCatalogImport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { items } = req.body;
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'No items provided for import.' });
        }
        const result = await import('./inventory.import.service').then(m => m.InventoryImportService.executeCatalogImport(req.user!.id, items));
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ error: error.message || 'Import execution failed.' });
    }
};

