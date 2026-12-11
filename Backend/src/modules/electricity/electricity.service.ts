import ElectricityMeter, { IElectricityMeter, IBillRecord } from '../../models/ElectricityMeter';

export class ElectricityService {
    static async getAllMeters(): Promise<IElectricityMeter[]> {
        return ElectricityMeter.find({}).sort({ 'current_bill.due_date': 1, createdAt: -1 });
    }

    static async getMeterById(id: string): Promise<IElectricityMeter | null> {
        return ElectricityMeter.findById(id);
    }

    static async createMeter(data: {
        meter_name: string;
        provider: string;
        consumer_number: string;
        connection_type?: 'INDUSTRIAL' | 'COMMERCIAL' | 'RESIDENTIAL';
        current_bill?: IBillRecord;
        bill_history?: IBillRecord[];
    }): Promise<IElectricityMeter> {
        const cleanConsumer = data.consumer_number.trim().replace(/\s+/g, '');
        const existing = await ElectricityMeter.findOne({ consumer_number: cleanConsumer });
        if (existing) {
            throw new Error(`Electricity meter with Consumer # ${cleanConsumer} already exists.`);
        }

        const history =
            data.bill_history && data.bill_history.length > 0
                ? data.bill_history
                : data.current_bill
                ? [data.current_bill]
                : [];

        const meter = new ElectricityMeter({
            ...data,
            consumer_number: cleanConsumer,
            bill_history: history
        });

        return meter.save();
    }

    static async updateMeter(
        id: string,
        updateData: Partial<IElectricityMeter>
    ): Promise<IElectricityMeter | null> {
        const meter = await ElectricityMeter.findById(id);
        if (!meter) return null;

        if (updateData.meter_name !== undefined) meter.meter_name = updateData.meter_name;
        if (updateData.provider !== undefined) meter.provider = updateData.provider;
        if (updateData.consumer_number !== undefined) {
            meter.consumer_number = updateData.consumer_number.trim().replace(/\s+/g, '');
        }
        if (updateData.connection_type !== undefined) {
            meter.connection_type = updateData.connection_type;
        }
        if (updateData.bill_history !== undefined) {
            meter.bill_history = updateData.bill_history;
        }
        if (updateData.current_bill !== undefined) {
            meter.current_bill = updateData.current_bill;
            if (updateData.bill_history === undefined && updateData.current_bill?.due_date) {
                const match = meter.bill_history.find(
                    h => h.due_date === updateData.current_bill?.due_date
                );
                if (match) {
                    match.amount = updateData.current_bill.amount;
                    match.units_kwh = updateData.current_bill.units_kwh;
                    match.status = updateData.current_bill.status;
                    match.paid_at =
                        updateData.current_bill.status === 'PAID'
                            ? updateData.current_bill.paid_at || new Date()
                            : undefined;
                    match.notes = updateData.current_bill.notes;
                }
            }
        }

        return meter.save();
    }

    static async logNewBill(id: string, bill: IBillRecord): Promise<IElectricityMeter | null> {
        const meter = await ElectricityMeter.findById(id);
        if (!meter) {
            throw new Error('Electricity meter not found.');
        }

        if (meter.current_bill && meter.current_bill.due_date) {
            const alreadyInHistory = meter.bill_history.some(
                h =>
                    h.due_date === meter.current_bill?.due_date &&
                    h.amount === meter.current_bill?.amount
            );
            if (!alreadyInHistory) {
                meter.bill_history.push(meter.current_bill);
            }
        }

        meter.bill_history.push(bill);
        meter.current_bill = bill;

        return meter.save();
    }

    private static async setCurrentBillStatus(
        id: string,
        status: 'PAID' | 'UNPAID'
    ): Promise<IElectricityMeter | null> {
        const meter = await ElectricityMeter.findById(id);
        if (!meter) {
            throw new Error('Electricity meter not found.');
        }
        if (!meter.current_bill) {
            throw new Error('No active bill found for this meter.');
        }

        const paidAt = status === 'PAID' ? new Date() : undefined;
        meter.current_bill.status = status;
        meter.current_bill.paid_at = paidAt;

        const match = meter.bill_history.find(
            h =>
                h.due_date === meter.current_bill?.due_date &&
                h.amount === meter.current_bill?.amount
        );
        if (match) {
            match.status = status;
            match.paid_at = paidAt;
        }

        return meter.save();
    }

    static async markBillPaid(id: string): Promise<IElectricityMeter | null> {
        return this.setCurrentBillStatus(id, 'PAID');
    }

    static async markBillUnpaid(id: string): Promise<IElectricityMeter | null> {
        return this.setCurrentBillStatus(id, 'UNPAID');
    }

    static async deleteMeter(id: string): Promise<boolean> {
        const result = await ElectricityMeter.findByIdAndDelete(id);
        return !!result;
    }
}
