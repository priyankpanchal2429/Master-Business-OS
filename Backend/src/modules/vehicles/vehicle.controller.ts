import { Request, Response } from 'express';
import { getIstDateKey } from '../../utils/dateUtils';
import { VehicleService } from './vehicle.service';

export const getVehicles = async (_req: Request, res: Response): Promise<void> => {
    try {
        const vehicles = await VehicleService.getAllVehicles();
        res.json({ success: true, data: vehicles });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to fetch vehicles' });
    }
};

export const getVehicle = async (req: Request, res: Response): Promise<void> => {
    try {
        const vehicle = await VehicleService.getVehicleById(req.params.id);
        if (!vehicle) {
            res.status(404).json({ success: false, message: 'Vehicle not found' });
            return;
        }
        res.json({ success: true, data: vehicle });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to fetch vehicle' });
    }
};

export const createVehicle = async (req: Request, res: Response): Promise<void> => {
    try {
        const { registration_number, nickname, vehicle_type, puc_expiry_date, fitness_expiry_date, current_insurance, renewal_history } = req.body;
        if (!registration_number || !nickname) {
            res.status(400).json({ success: false, message: 'Registration number and nickname are required.' });
            return;
        }
        const vehicle = await VehicleService.createVehicle({
            registration_number,
            nickname,
            vehicle_type,
            puc_expiry_date,
            fitness_expiry_date,
            current_insurance,
            renewal_history
        });
        res.status(201).json({ success: true, data: vehicle });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to create vehicle' });
    }
};

export const updateVehicle = async (req: Request, res: Response): Promise<void> => {
    try {
        const vehicle = await VehicleService.updateVehicle(req.params.id, req.body);
        if (!vehicle) {
            res.status(404).json({ success: false, message: 'Vehicle not found' });
            return;
        }
        res.json({ success: true, data: vehicle });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to update vehicle' });
    }
};

export const logRenewal = async (req: Request, res: Response): Promise<void> => {
    try {
        const { policy_number, insurance_company, policy_type, start_date, expiry_date, premium_paid, idv_value, ncb_percentage, notes } = req.body;
        if (!expiry_date || premium_paid === undefined) {
            res.status(400).json({ success: false, message: 'Expiry date and premium paid are required.' });
            return;
        }
        const vehicle = await VehicleService.logRenewal(req.params.id, {
            policy_number: policy_number || '',
            insurance_company: insurance_company || '',
            policy_type: policy_type || 'COMPREHENSIVE',
            start_date: start_date || getIstDateKey(),
            expiry_date,
            premium_paid: Number(premium_paid),
            idv_value: Number(idv_value || 0),
            ncb_percentage: Number(ncb_percentage || 0),
            notes: notes || '',
            recorded_at: new Date()
        });
        res.json({ success: true, data: vehicle });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to log renewal' });
    }
};

export const deleteVehicle = async (req: Request, res: Response): Promise<void> => {
    try {
        const success = await VehicleService.deleteVehicle(req.params.id);
        if (!success) {
            res.status(404).json({ success: false, message: 'Vehicle not found' });
            return;
        }
        res.json({ success: true, message: 'Vehicle deleted successfully' });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to delete vehicle' });
    }
};
