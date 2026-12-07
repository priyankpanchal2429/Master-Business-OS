import { Request, Response, NextFunction } from 'express';
import { BusinessYearService } from './businessYear.service';

export const getAllYears = async (_req: Request, res: Response, next: NextFunction) => {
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
    } catch (err) {
        next(err);
    }
};

export const getActiveYear = async (_req: Request, res: Response, next: NextFunction) => {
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
    } catch (err) {
        next(err);
    }
};

export const createYear = async (req: Request, res: Response, next: NextFunction) => {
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
    } catch (err) {
        next(err);
    }
};

export const updateYear = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { name, startDate, endDate, freezeStartDate, freezeEndDate, notes } = req.body || {};
        const payload = {
            ...(name !== undefined && { name }),
            ...(startDate !== undefined && { startDate }),
            ...(endDate !== undefined && { endDate }),
            ...(freezeStartDate !== undefined && { freezeStartDate }),
            ...(freezeEndDate !== undefined && { freezeEndDate }),
            ...(notes !== undefined && { notes }),
        };
        const updated = await BusinessYearService.updateYear(id, payload);
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Business year not found.' });
        }

        res.status(200).json({ success: true, data: updated, message: 'Business year updated successfully.' });
    } catch (err) {
        next(err);
    }
};

export const activateYear = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const activated = await BusinessYearService.activateYear(id);

        res.status(200).json({ success: true, data: activated, message: `Activated ${activated?.name} as the current year.` });
    } catch (err) {
        next(err);
    }
};

export const checkFreezeStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const dateParam = req.query.date ? new Date(req.query.date as string) : new Date();
        const freezeInfo = await BusinessYearService.isDateInFreezeWindow(dateParam);

        res.status(200).json({ success: true, data: freezeInfo });
    } catch (err) {
        next(err);
    }
};
