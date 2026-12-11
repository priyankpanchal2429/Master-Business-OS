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
            const prevDueDate = meter.current_bill?.due_date;
            meter.current_bill = updateData.current_bill;
            if (updateData.bill_history === undefined && meter.current_bill?.due_date) {
                this.syncCurrentBillToHistory(meter, prevDueDate);
            }
        }

        return meter.save();
    }

    /**
     * Ensures bill_history stays synchronized with meter.current_bill (matching either
     * current due_date or previousDueDate when edited) so paid/unpaid state never diverges.
     */
    private static syncCurrentBillToHistory(
        meter: IElectricityMeter,
        previousDueDate?: string
    ): void {
        const current = meter.current_bill;
        if (!current?.due_date) return;

        const match =
            meter.bill_history.find(h => h.due_date === current.due_date) ||
            (previousDueDate ? meter.bill_history.find(h => h.due_date === previousDueDate) : undefined);

        const resolvedPaidAt =
            current.status === 'PAID' ? current.paid_at || new Date() : undefined;

        if (match) {
            match.bill_month = current.bill_month;
            match.due_date = current.due_date;
            match.amount = current.amount;
            match.units_kwh = current.units_kwh;
            match.status = current.status;
            match.paid_at = resolvedPaidAt;
            match.notes = current.notes;
        } else {
            meter.bill_history.push({
                ...current,
                paid_at: resolvedPaidAt
            });
        }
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

        this.syncCurrentBillToHistory(meter);

        return meter.save();
    }

    static async markBillPaid(id: string): Promise<IElectricityMeter | null> {
        return this.setCurrentBillStatus(id, 'PAID');
    }

    static async markBillUnpaid(id: string): Promise<IElectricityMeter | null> {
        return this.setCurrentBillStatus(id, 'UNPAID');
    }

    static async deleteHistoryBill(
        meterId: string,
        billId?: string,
        dueDate?: string
    ): Promise<IElectricityMeter | null> {
        const meter = await ElectricityMeter.findById(meterId);
        if (!meter) {
            throw new Error('Electricity meter not found.');
        }

        const cleanBillId = billId && billId !== 'current' ? billId.trim() : '';
        const cleanDueDate = dueDate ? dueDate.trim() : '';
        if (!cleanBillId && !cleanDueDate) {
            throw new Error('Bill ID or due date is required to delete a history record.');
        }

        let targetIdx = cleanBillId
            ? meter.bill_history.findIndex((entry: any) => String(entry._id || '') === cleanBillId)
            : -1;
        if (targetIdx < 0 && cleanDueDate) {
            targetIdx = meter.bill_history.findIndex(entry => entry.due_date === cleanDueDate);
        }

        let removedEntry: IBillRecord | undefined;
        if (targetIdx >= 0) {
            removedEntry = meter.bill_history[targetIdx];
            meter.bill_history.splice(targetIdx, 1);
        }

        const matchesCurrentBill = Boolean(
            meter.current_bill &&
                ((removedEntry &&
                    meter.current_bill.due_date === removedEntry.due_date &&
                    meter.current_bill.amount === removedEntry.amount) ||
                    (cleanDueDate && meter.current_bill.due_date === cleanDueDate))
        );

        if (targetIdx < 0 && !matchesCurrentBill) {
            throw new Error('Electricity bill record not found.');
        }

        if (matchesCurrentBill) {
            const latestRemaining = [...meter.bill_history].sort(
                (a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
            )[0];
            meter.current_bill = latestRemaining;
        }

        return meter.save();
    }

    static async deleteMeter(id: string): Promise<boolean> {
        const result = await ElectricityMeter.findByIdAndDelete(id);
        return !!result;
    }
}
