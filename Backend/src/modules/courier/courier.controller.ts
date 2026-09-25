import { Request, Response } from 'express';
import { CourierService } from './courier.service';

export const checkCourierRate = async (req: Request, res: Response) => {
    try {
        const { pincode, weight } = req.query;

        if (!pincode || typeof pincode !== 'string') {
            return res.status(400).json({ success: false, error: 'Pincode is required' });
        }

        const weightNum = parseFloat(weight as string);
        if (isNaN(weightNum) || weightNum <= 0) {
            return res.status(400).json({ success: false, error: 'Valid weight in kg is required' });
        }

        const result = await CourierService.checkRate(pincode, weightNum);
        return res.status(200).json({ success: true, data: result });
    } catch (err: any) {
        console.error('Error checking courier rate:', err);
        return res.status(500).json({ success: false, error: 'Failed to calculate courier rate' });
    }
};

export const getCourierSettings = async (req: Request, res: Response) => {
    try {
        const settings = await CourierService.getOrSeedSettings();
        return res.status(200).json({ success: true, data: settings });
    } catch (err: any) {
        console.error('Error fetching courier settings:', err);
        return res.status(500).json({ success: false, error: 'Failed to fetch courier settings' });
    }
};

export const updateCourierSettings = async (req: Request, res: Response) => {
    try {
        const settings = await CourierService.updateSettings(req.body);
        return res.status(200).json({ success: true, data: settings });
    } catch (err: any) {
        console.error('Error updating courier settings:', err);
        return res.status(500).json({ success: false, error: 'Failed to update courier settings' });
    }
};

export const getCourierPincodes = async (req: Request, res: Response) => {
    try {
        const search = req.query.search as string | undefined;
        const pincodes = await CourierService.getPincodes(search);
        return res.status(200).json({ success: true, data: pincodes });
    } catch (err: any) {
        console.error('Error fetching courier pincodes:', err);
        return res.status(500).json({ success: false, error: 'Failed to fetch pincodes' });
    }
};

export const saveCourierPincode = async (req: Request, res: Response) => {
    try {
        if (!req.body.pincode) {
            return res.status(400).json({ success: false, error: 'Pincode is required' });
        }
        const record = await CourierService.savePincode(req.body);
        return res.status(200).json({ success: true, data: record });
    } catch (err: any) {
        console.error('Error saving courier pincode:', err);
        return res.status(500).json({ success: false, error: 'Failed to save pincode' });
    }
};

export const getNearestOffice = async (req: Request, res: Response) => {
    try {
        const { pincode } = req.query;
        if (!pincode || typeof pincode !== 'string') {
            return res.status(400).json({ success: false, error: 'Pincode is required' });
        }
        const result = await CourierService.findOfficesForPincode(pincode);
        const primaryOffice = result.primaryOffice ? CourierService.formatOfficeDetails(result.primaryOffice) : null;
        const allOffices = result.offices.map(o => CourierService.formatOfficeDetails(o));

        return res.status(200).json({
            success: true,
            data: {
                office: primaryOffice,
                offices: allOffices,
            },
        });
    } catch (err: any) {
        console.error('Error finding nearest courier office:', err);
        return res.status(500).json({ success: false, error: 'Failed to find nearest office' });
    }
};

export const getCourierOffices = async (req: Request, res: Response) => {
    try {
        const { search, zone, limit } = req.query;
        const offices = await CourierService.searchOffices(
            search as string | undefined,
            zone as string | undefined,
            limit ? parseInt(limit as string, 10) : 50
        );
        return res.status(200).json({ success: true, data: offices });
    } catch (err: any) {
        console.error('Error listing courier offices:', err);
        return res.status(500).json({ success: false, error: 'Failed to list offices' });
    }
};

