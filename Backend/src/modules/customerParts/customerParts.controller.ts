import { Request, Response } from 'express';
import { CustomerPartsSheet } from '../../models/CustomerPartsSheet';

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
        const sheet = new CustomerPartsSheet(req.body);
        const savedSheet = await sheet.save();
        res.status(201).json(savedSheet);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Update an existing sheet
export const updateSheet = async (req: Request, res: Response) => {
    try {
        const sheet = await CustomerPartsSheet.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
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
