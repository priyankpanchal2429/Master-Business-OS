import { Request, Response } from 'express';
import { StickerBatch } from '../../models/StickerBatch';

// Get all sticker batches
export const getBatches = async (req: Request, res: Response) => {
    try {
        const { stickerType } = req.query;
        const filter: any = {};
        if (stickerType) {
            filter.stickerType = stickerType;
        }
        const batches = await StickerBatch.find(filter).sort({ createdAt: -1 });
        res.json(batches);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Get single batch by ID
export const getBatchById = async (req: Request, res: Response) => {
    try {
        const batch = await StickerBatch.findById(req.params.id);
        if (!batch) {
            return res.status(404).json({ message: 'Sticker batch not found' });
        }
        res.json(batch);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Create new batch
export const createBatch = async (req: Request, res: Response) => {
    try {
        const batch = new StickerBatch(req.body);
        const savedBatch = await batch.save();
        res.status(201).json(savedBatch);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Update batch
export const updateBatch = async (req: Request, res: Response) => {
    try {
        const batch = await StickerBatch.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!batch) {
            return res.status(404).json({ message: 'Sticker batch not found' });
        }
        res.json(batch);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Delete batch
export const deleteBatch = async (req: Request, res: Response) => {
    try {
        const batch = await StickerBatch.findByIdAndDelete(req.params.id);
        if (!batch) {
            return res.status(404).json({ message: 'Sticker batch not found' });
        }
        res.json({ message: 'Sticker batch deleted successfully' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
