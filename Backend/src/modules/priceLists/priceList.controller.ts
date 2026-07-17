import { Request, Response } from 'express';
import { PriceList } from '../../models/PriceList';

// Get all price lists (Lightweight Summary for List View)
export const getPriceLists = async (req: Request, res: Response) => {
    try {
        const lists = await PriceList.aggregate([
            { $sort: { createdAt: -1 } },
            {
                $project: {
                    price_list_no: 1,
                    customer_name: 1,
                    location: 1,
                    date: 1,
                    updatedAt: 1,
                    createdAt: 1,
                    totalItemsCount: {
                        $reduce: {
                            input: { $ifNull: ["$sections", []] },
                            initialValue: 0,
                            in: {
                                $add: [
                                    "$$value",
                                    { $size: { $ifNull: ["$$this.items", []] } }
                                ]
                            }
                        }
                    }
                }
            }
        ]);
        res.json(lists);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Get a single price list by ID
export const getPriceListById = async (req: Request, res: Response) => {
    try {
        const list = await PriceList.findById(req.params.id);
        if (!list) {
            return res.status(404).json({ message: 'Price list not found' });
        }
        res.json(list);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Create a new price list
export const createPriceList = async (req: Request, res: Response) => {
    try {
        const list = new PriceList(req.body);
        const savedList = await list.save();
        res.status(201).json(savedList);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Update an existing price list
export const updatePriceList = async (req: Request, res: Response) => {
    try {
        const list = await PriceList.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!list) {
            return res.status(404).json({ message: 'Price list not found' });
        }
        res.json(list);
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
};

// Delete a price list
export const deletePriceList = async (req: Request, res: Response) => {
    try {
        const list = await PriceList.findByIdAndDelete(req.params.id);
        if (!list) {
            return res.status(404).json({ message: 'Price list not found' });
        }
        res.json({ message: 'Price list deleted successfully' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
