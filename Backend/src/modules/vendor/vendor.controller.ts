import { Request, Response } from 'express';
import Vendor from '../../models/Vendor';

export const lookupGST = async (req: Request, res: Response) => {
    const { gstIN } = req.params;

    if (!gstIN || gstIN.length !== 15) {
        return res.status(400).json({ success: false, error: 'Invalid GSTIN format' });
    }

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    const extractedPan = gstIN && gstIN.length >= 12 ? gstIN.substring(2, 12).toUpperCase() : '';
    const mockData = {
        name: "Acme Corp India Pvt Ltd",
        address: "123, Tech Park, Electronic City, Bangalore, Karnataka - 560100",
        tax_id: gstIN,
        gstin: gstIN,
        pan_number: extractedPan,
        contact_person: "Rajesh Kumar",
        email: "accounts@acmecorp.in",
        phone: "9876543210"
    };

    res.status(200).json({ success: true, data: mockData });
};

export const getVendors = async (req: Request, res: Response) => {
    try {
        const vendors = await Vendor.find().sort({ name: 1 });
        res.status(200).json({ success: true, data: vendors });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to fetch vendors' });
    }
};

export const createVendor = async (req: Request, res: Response) => {
    try {
        const vendor = await Vendor.create(req.body);
        res.status(201).json({ success: true, data: vendor });
    } catch (err) {
        console.error(err);
        res.status(400).json({ success: false, error: 'Failed to create vendor' });
    }
};

export const updateVendor = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const vendor = await Vendor.findByIdAndUpdate(id, req.body, { new: true });

        if (!vendor) {
            return res.status(404).json({ success: false, error: 'Vendor not found' });
        }

        res.status(200).json({ success: true, data: vendor });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to update vendor' });
    }
};

export const deleteVendor = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const vendor = await Vendor.findByIdAndDelete(id);

        if (!vendor) {
            return res.status(404).json({ success: false, error: 'Vendor not found' });
        }

        res.status(200).json({ success: true, message: 'Vendor deleted successfully', data: vendor });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Failed to delete vendor' });
    }
};
