import { Request, Response } from 'express';
import { ElectricityService } from './electricity.service';

export const getMeters = async (_req: Request, res: Response): Promise<void> => {
    try {
        const meters = await ElectricityService.getAllMeters();
        res.json({ success: true, data: meters });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to fetch electricity meters' });
    }
};

export const createMeter = async (req: Request, res: Response): Promise<void> => {
    try {
        const { meter_name, provider, consumer_number, connection_type, current_bill, bill_history } = req.body;
        if (!meter_name || !provider || !consumer_number) {
            res.status(400).json({
                success: false,
                message: 'Meter name, provider, and consumer number are required.'
            });
            return;
        }
        const meter = await ElectricityService.createMeter({
            meter_name,
            provider,
            consumer_number,
            connection_type,
            current_bill,
            bill_history
        });
        res.status(201).json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to create electricity meter' });
    }
};

export const updateMeter = async (req: Request, res: Response): Promise<void> => {
    try {
        const { meter_name, provider, consumer_number, connection_type, current_bill, bill_history } = req.body || {};
        const payload = {
            ...(meter_name !== undefined && { meter_name }),
            ...(provider !== undefined && { provider }),
            ...(consumer_number !== undefined && { consumer_number }),
            ...(connection_type !== undefined && { connection_type }),
            ...(current_bill !== undefined && { current_bill }),
            ...(bill_history !== undefined && { bill_history }),
        };
        const meter = await ElectricityService.updateMeter(req.params.id, payload);
        if (!meter) {
            res.status(404).json({ success: false, message: 'Electricity meter not found' });
            return;
        }
        res.json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to update electricity meter' });
    }
};

export const logNewBill = async (req: Request, res: Response): Promise<void> => {
    try {
        const { bill_month, due_date, amount, units_kwh, status, notes } = req.body;
        if (!due_date || amount === undefined) {
            res.status(400).json({ success: false, message: 'Due date and bill amount are required.' });
            return;
        }
        const billStatus = status === 'PAID' ? 'PAID' : 'UNPAID';
        const meter = await ElectricityService.logNewBill(req.params.id, {
            bill_month: bill_month || due_date.slice(0, 7),
            due_date,
            amount: Number(amount),
            units_kwh: Number(units_kwh || 0),
            status: billStatus,
            paid_at: billStatus === 'PAID' ? new Date() : undefined,
            notes: notes || '',
            recorded_at: new Date()
        });
        res.json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to log bill' });
    }
};

export const markBillPaid = async (req: Request, res: Response): Promise<void> => {
    try {
        const meter = await ElectricityService.markBillPaid(req.params.id);
        res.json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to mark bill as paid' });
    }
};

export const markBillUnpaid = async (req: Request, res: Response): Promise<void> => {
    try {
        const meter = await ElectricityService.markBillUnpaid(req.params.id);
        res.json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to mark bill as unpaid' });
    }
};

export const deleteHistoryBill = async (req: Request, res: Response): Promise<void> => {
    try {
        const dueDate = typeof req.query.dueDate === 'string' ? req.query.dueDate : undefined;
        const meter = await ElectricityService.deleteHistoryBill(req.params.id, req.params.billId, dueDate);
        res.json({ success: true, data: meter });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to delete bill history entry' });
    }
};

export const deleteMeter = async (req: Request, res: Response): Promise<void> => {
    try {
        const success = await ElectricityService.deleteMeter(req.params.id);
        if (!success) {
            res.status(404).json({ success: false, message: 'Electricity meter not found' });
            return;
        }
        res.json({ success: true, message: 'Electricity meter deleted successfully' });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to delete electricity meter' });
    }
};
