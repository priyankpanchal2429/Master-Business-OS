import { Request, Response } from 'express';
import { BusinessYearService } from './businessYear.service';

export const getAllYears = async (_req: Request, res: Response) => {
    try {
        const years = await BusinessYearService.getAllYears();
        const active = await BusinessYearService.getCurrentActiveYear();
        const freezeInfo = await BusinessYearService.isDateInFreezeWindow();

        res.status(200).json({
            success: true,
            data: {
                years,
                activeYear: active,
                freezeStatus: freezeInfo,
            },
        });
    } catch (err: any) {
        console.error('[BusinessYearController] getAllYears error:', err);
        res.status(500).json({ success: false, message: err.message || 'Failed to fetch business years' });
    }
};

export const getActiveYear = async (_req: Request, res: Response) => {
    try {
        const active = await BusinessYearService.getCurrentActiveYear();
        const freezeInfo = await BusinessYearService.isDateInFreezeWindow();

        res.status(200).json({
            success: true,
            data: {
                activeYear: active,
                freezeStatus: freezeInfo,
            },
        });
    } catch (err: any) {
        console.error('[BusinessYearController] getActiveYear error:', err);
        res.status(500).json({ success: false, message: err.message || 'Failed to fetch active year' });
    }
};

export const createYear = async (req: Request, res: Response) => {
    try {
        const { name, startDate, endDate, freezeStartDate, freezeEndDate, notes } = req.body;
        if (!name || !startDate) {
            return res.status(400).json({ success: false, message: 'Name and Start Date are required.' });
        }

        const newYear = await BusinessYearService.createYear({
            name,
            startDate,
            endDate,
            freezeStartDate,
            freezeEndDate,
            notes,
        });

        res.status(201).json({ success: true, data: newYear, message: 'Business year created successfully.' });
    } catch (err: any) {
        console.error('[BusinessYearController] createYear error:', err);
        res.status(400).json({ success: false, message: err.message || 'Failed to create business year' });
    }
};

export const updateYear = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const updated = await BusinessYearService.updateYear(id, req.body);
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Business year not found.' });
        }

        res.status(200).json({ success: true, data: updated, message: 'Business year updated successfully.' });
    } catch (err: any) {
        console.error('[BusinessYearController] updateYear error:', err);
        res.status(400).json({ success: false, message: err.message || 'Failed to update business year' });
    }
};

export const activateYear = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const activated = await BusinessYearService.activateYear(id);

        res.status(200).json({ success: true, data: activated, message: `Activated ${activated?.name} as the current year.` });
    } catch (err: any) {
        console.error('[BusinessYearController] activateYear error:', err);
        res.status(400).json({ success: false, message: err.message || 'Failed to activate business year' });
    }
};

export const checkFreezeStatus = async (req: Request, res: Response) => {
    try {
        const dateParam = req.query.date ? new Date(req.query.date as string) : new Date();
        const freezeInfo = await BusinessYearService.isDateInFreezeWindow(dateParam);

        res.status(200).json({ success: true, data: freezeInfo });
    } catch (err: any) {
        console.error('[BusinessYearController] checkFreezeStatus error:', err);
        res.status(500).json({ success: false, message: err.message || 'Failed to check freeze status' });
    }
};
