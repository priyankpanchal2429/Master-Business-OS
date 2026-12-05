import { NextFunction, Request, Response } from 'express';
import { ProductionCalendarService } from './productionCalendar.service';

export const getProductionOverview = async (
    _req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const overview = await ProductionCalendarService.getOverview();
        res.status(200).json({ success: true, data: overview });
    } catch (error) {
        next(error);
    }
};

export const createProductionOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const order = await ProductionCalendarService.createOrder(req.body);
        res.status(201).json({ success: true, data: order });
    } catch (error) {
        next(error);
    }
};

export const updateProductionOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const order = await ProductionCalendarService.updateOrder(req.params.id, req.body);
        res.status(200).json({ success: true, data: order });
    } catch (error) {
        next(error);
    }
};

export const deleteProductionOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        await ProductionCalendarService.deleteOrder(req.params.id);
        res.status(200).json({ success: true, message: 'Production order deleted' });
    } catch (error) {
        next(error);
    }
};

export const createFactoryHoliday = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const holiday = await ProductionCalendarService.createHoliday(req.body);
        res.status(201).json({ success: true, data: holiday });
    } catch (error) {
        next(error);
    }
};

export const deleteFactoryHoliday = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        await ProductionCalendarService.deleteHoliday(req.params.id);
        res.status(200).json({ success: true, message: 'Custom holiday deleted' });
    } catch (error) {
        next(error);
    }
};
