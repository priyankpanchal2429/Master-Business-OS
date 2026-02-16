import { Request, Response } from 'express';
import { PayrollService } from '../payroll/payroll.service'; // Fix path

export const getSettlement = async (req: Request, res: Response) => {
    try {
        const { employeeId } = req.params;

        const settlement = await PayrollService.calculateSettlement(employeeId);

        res.json({
            success: true,
            data: settlement
        });
    } catch (error) {
        console.error('Settlement Error:', error);
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};
