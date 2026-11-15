import { Request, Response, NextFunction } from 'express';
import { StickerBatch } from '../../models/StickerBatch';

// Get all sticker batches
export const getBatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { stickerType } = req.query;
        const filter: Record<string, unknown> = {};
        if (stickerType) {
            filter.stickerType = stickerType;
        }
        const batches = await StickerBatch.find(filter).sort({ createdAt: -1 });
        res.json(batches);
    } catch (error) {
        next(error);
    }
};

// Get single batch by ID
export const getBatchById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const batch = await StickerBatch.findById(req.params.id);
        if (!batch) {
            return res.status(404).json({ message: 'Sticker batch not found' });
        }
        res.json(batch);
    } catch (error) {
        next(error);
    }
};

// Create new batch
export const createBatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const batch = new StickerBatch(req.body);
        const savedBatch = await batch.save();
        res.status(201).json(savedBatch);
    } catch (error) {
        next(error);
    }
};

// Update batch
export const updateBatch = async (req: Request, res: Response, next: NextFunction) => {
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
    } catch (error) {
        next(error);
    }
};

// Delete batch
export const deleteBatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const batch = await StickerBatch.findByIdAndDelete(req.params.id);
        if (!batch) {
            return res.status(404).json({ message: 'Sticker batch not found' });
        }
        res.json({ message: 'Sticker batch deleted successfully' });
    } catch (error) {
        next(error);
    }
};
