import { Request, Response } from 'express';
import { CustomerPartsSheet } from '../../models/CustomerPartsSheet';

/**
 * Strip empty-string ObjectId fields so Mongoose doesn't throw a cast error.
 * Applies to both the top-level sheet and each nested part.
 */
const sanitizeSheetBody = (body: any): any => {
    const sanitized = { ...body };

    // Top-level ObjectId fields
    if (!sanitized.machine_id) delete sanitized.machine_id;
    if (!sanitized.model_id)   delete sanitized.model_id;

    // Per-part ObjectId fields
    if (Array.isArray(sanitized.parts)) {
        sanitized.parts = sanitized.parts.map((p: any) => {
            const part = { ...p };
            if (!part.machine_id) delete part.machine_id;
            if (!part.model_id)   delete part.model_id;
            return part;
        });
    }

    return sanitized;
};

// Get all sheets
export const getSheets = async (req: Request, res: Response) => {
    try {
        const sheets = await CustomerPartsSheet.find()
            .populate('machine_id', 'name')
            .populate('model_id', 'model_number')
            .sort({ createdAt: -1 });
        res.json(sheets);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Get a single sheet by ID
export const getSheetById = async (req: Request, res: Response) => {
    try {
        const sheet = await CustomerPartsSheet.findById(req.params.id)
            .populate('machine_id', 'name')
            .populate('model_id', 'model_number');
        if (!sheet) {
            return res.status(404).json({ message: 'Sheet not found' });
        }
        res.json(sheet);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Create a new sheet
export const createSheet = async (req: Request, res: Response) => {
    try {
        const sheet = new CustomerPartsSheet(sanitizeSheetBody(req.body));
        const savedSheet = await sheet.save();
        res.status(201).json(savedSheet);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Update an existing sheet
export const updateSheet = async (req: Request, res: Response) => {
    try {
        const sheet = await CustomerPartsSheet.findByIdAndUpdate(
            req.params.id,
            sanitizeSheetBody(req.body),
            { new: true, runValidators: true }
        );
        if (!sheet) {
            return res.status(404).json({ message: 'Sheet not found' });
        }
        res.json(sheet);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Delete a sheet
export const deleteSheet = async (req: Request, res: Response) => {
    try {
        const sheet = await CustomerPartsSheet.findByIdAndDelete(req.params.id);
        if (!sheet) {
            return res.status(404).json({ message: 'Sheet not found' });
        }
        res.json({ message: 'Sheet deleted successfully' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
