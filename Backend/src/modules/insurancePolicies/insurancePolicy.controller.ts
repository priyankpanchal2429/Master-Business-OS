import { Request, Response } from 'express';
import { getIstDateKey } from '../../utils/dateUtils';
import { InsurancePolicyService } from './insurancePolicy.service';

export const getPolicies = async (_req: Request, res: Response): Promise<void> => {
    try {
        const policies = await InsurancePolicyService.getAllPolicies();
        res.json({ success: true, data: policies });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to fetch insurance policies';
        res.status(500).json({ success: false, message });
    }
};

export const getPolicy = async (req: Request, res: Response): Promise<void> => {
    try {
        const policy = await InsurancePolicyService.getPolicyById(req.params.id);
        if (!policy) {
            res.status(404).json({ success: false, message: 'Insurance policy not found' });
            return;
        }
        res.json({ success: true, data: policy });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to fetch insurance policy';
        res.status(500).json({ success: false, message });
    }
};

export const createPolicy = async (req: Request, res: Response): Promise<void> => {
    try {
        const { policy_name, category, covered_asset, current_policy, renewal_history } = req.body;
        if (!policy_name || typeof policy_name !== 'string' || !policy_name.trim()) {
            res.status(400).json({ success: false, message: 'Policy name is required.' });
            return;
        }
        const policy = await InsurancePolicyService.createPolicy({
            policy_name,
            category,
            covered_asset,
            current_policy,
            renewal_history,
        });
        res.status(201).json({ success: true, data: policy });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to create insurance policy';
        res.status(400).json({ success: false, message });
    }
};

export const updatePolicy = async (req: Request, res: Response): Promise<void> => {
    try {
        const policy = await InsurancePolicyService.updatePolicy(req.params.id, req.body);
        if (!policy) {
            res.status(404).json({ success: false, message: 'Insurance policy not found' });
            return;
        }
        res.json({ success: true, data: policy });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update insurance policy';
        res.status(400).json({ success: false, message });
    }
};

export const logRenewal = async (req: Request, res: Response): Promise<void> => {
    try {
        const {
            policy_number,
            insurance_company,
            start_date,
            expiry_date,
            premium_paid,
            coverage_amount,
            notes,
        } = req.body;

        if (!expiry_date || premium_paid === undefined) {
            res.status(400).json({
                success: false,
                message: 'Expiry date and premium paid are required.',
            });
            return;
        }

        const numericPremium = Number(premium_paid);
        const numericCoverage = Number(coverage_amount || 0);
        if (!Number.isFinite(numericPremium) || numericPremium < 0) {
            res.status(400).json({ success: false, message: 'Premium paid must be a valid non-negative number.' });
            return;
        }
        if (!Number.isFinite(numericCoverage) || numericCoverage < 0) {
            res.status(400).json({ success: false, message: 'Coverage amount must be a valid non-negative number.' });
            return;
        }

        const policy = await InsurancePolicyService.logRenewal(req.params.id, {
            policy_number: policy_number || '',
            insurance_company: insurance_company || '',
            start_date: start_date || getIstDateKey(),
            expiry_date,
            premium_paid: numericPremium,
            coverage_amount: numericCoverage,
            notes: notes || '',
            recorded_at: new Date(),
        });

        res.json({ success: true, data: policy });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to log policy renewal';
        res.status(400).json({ success: false, message });
    }
};

export const deletePolicy = async (req: Request, res: Response): Promise<void> => {
    try {
        const deleted = await InsurancePolicyService.deletePolicy(req.params.id);
        if (!deleted) {
            res.status(404).json({ success: false, message: 'Insurance policy not found' });
            return;
        }
        res.json({ success: true, message: 'Insurance policy deleted successfully' });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to delete insurance policy';
        res.status(500).json({ success: false, message });
    }
};
