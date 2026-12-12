import api from '../../services/api';
import { getDaysRemaining, extractApiErrorMessage } from './vehicleInsurance.service';

export { extractApiErrorMessage };

export interface IBillRecord {
    _id?: string;
    bill_month: string; // e.g. "2026-11"
    due_date: string;   // YYYY-MM-DD
    amount: number;
    units_kwh?: number;
    status: 'UNPAID' | 'PAID';
    paid_at?: string;
    notes?: string;
    recorded_at?: string;
}

export interface IElectricityMeter {
    _id: string;
    meter_name: string;
    provider: string;
    consumer_number: string;
    connection_type: 'INDUSTRIAL' | 'COMMERCIAL' | 'RESIDENTIAL';
    current_bill?: IBillRecord;
    bill_history: IBillRecord[];
    createdAt?: string;
    updatedAt?: string;
}

export interface ElectricityMeterFormData {
    meter_name: string;
    provider: string;
    consumer_number: string;
    connection_type: 'INDUSTRIAL' | 'COMMERCIAL' | 'RESIDENTIAL';
    due_date?: string;
    amount?: number;
    units_kwh?: number;
    status?: 'UNPAID' | 'PAID';
    prior_month_amount?: number;
    notes?: string;
}

export interface NewBillFormData {
    bill_month: string;
    due_date: string;
    amount: number;
    units_kwh?: number;
    status: 'UNPAID' | 'PAID';
    notes?: string;
}

export const getElectricityMeters = async (): Promise<IElectricityMeter[]> => {
    const res = await api.get('/electricity');
    return res.data.data;
};

export const createElectricityMeter = async (
    data: ElectricityMeterFormData
): Promise<IElectricityMeter> => {
    const payload: any = {
        meter_name: data.meter_name,
        provider: data.provider,
        consumer_number: data.consumer_number,
        connection_type: data.connection_type
    };

    if (data.due_date) {
        const currentBill: IBillRecord = {
            bill_month: data.due_date.slice(0, 7),
            due_date: data.due_date,
            amount: Number(data.amount || 0),
            units_kwh: Number(data.units_kwh || 0),
            status: data.status || 'UNPAID',
            notes: data.notes || ''
        };
        payload.current_bill = currentBill;

        if (data.prior_month_amount && Number(data.prior_month_amount) > 0) {
            const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.due_date);
            const [y, m, d] = isoMatch
                ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
                : [new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()];
            const prevDt = new Date(y, m - 2, d);
            const prevDue = `${prevDt.getFullYear()}-${String(prevDt.getMonth() + 1).padStart(2, '0')}-${String(prevDt.getDate()).padStart(2, '0')}`;
            payload.bill_history = [
                {
                    bill_month: prevDue.slice(0, 7),
                    due_date: prevDue,
                    amount: Number(data.prior_month_amount),
                    units_kwh: 0,
                    status: 'PAID',
                    notes: 'Prior bill baseline'
                },
                currentBill
            ];
        }
    }

    const res = await api.post('/electricity', payload);
    return res.data.data;
};

export const updateElectricityMeter = async (
    id: string,
    data: Partial<IElectricityMeter>
): Promise<IElectricityMeter> => {
    const res = await api.put(`/electricity/${id}`, data);
    return res.data.data;
};

export const logElectricityBill = async (
    id: string,
    bill: NewBillFormData
): Promise<IElectricityMeter> => {
    const res = await api.post(`/electricity/${id}/bill`, bill);
    return res.data.data;
};

export const markElectricityBillPaid = async (id: string): Promise<IElectricityMeter> => {
    const res = await api.patch(`/electricity/${id}/pay`);
    return res.data.data;
};

export const markElectricityBillUnpaid = async (id: string): Promise<IElectricityMeter> => {
    const res = await api.patch(`/electricity/${id}/unpay`);
    return res.data.data;
};

export const deleteElectricityHistoryBill = async (
    meterId: string,
    billId?: string,
    dueDate?: string
): Promise<IElectricityMeter> => {
    const safeBillId = encodeURIComponent(billId?.trim() || 'current');
    const res = await api.delete(`/electricity/${meterId}/history/${safeBillId}`, {
        params: dueDate ? { dueDate } : undefined
    });
    return res.data.data;
};

export const deleteElectricityMeter = async (id: string): Promise<void> => {
    await api.delete(`/electricity/${id}`);
};

export const addOneMonthIso = (isoDate?: string): string | null => {
    if (!isoDate) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]); // 1-12
    const day = Number(match[3]);
    const targetMonthIndex = month; // next month (0-indexed = month)
    const lastDayOfTarget = new Date(year, targetMonthIndex + 1, 0).getDate();
    const clampedDay = Math.min(day, lastDayOfTarget);
    const dt = new Date(year, targetMonthIndex, clampedDay);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

export interface BillStatusResult {
    status:
        | 'NO_BILL'
        | 'PAID'
        | 'CYCLE_DUE_SOON'
        | 'CYCLE_OVERDUE'
        | 'OVERDUE'
        | 'DUE_SOON'
        | 'UPCOMING';
    daysLeft: number;
    statusTag: string;
    headline: string;
}

export const calculateBillStatus = (bill?: IBillRecord): BillStatusResult => {
    if (!bill) {
        return {
            status: 'NO_BILL',
            daysLeft: 0,
            statusTag: 'NO BILL',
            headline: 'No Bill Logged'
        };
    }

    if (!bill.due_date) {
        if (bill.status === 'UNPAID' || Number(bill.amount) > 0) {
            return {
                status: 'DUE_SOON',
                daysLeft: 0,
                statusTag: 'DUE DATE MISSING',
                headline: 'Bill Unpaid · Due Date Unset'
            };
        }
        return {
            status: 'NO_BILL',
            daysLeft: 0,
            statusTag: 'NO BILL',
            headline: 'No Bill Logged'
        };
    }

    if (bill.status === 'PAID') {
        const nextDueIso = addOneMonthIso(bill.due_date);
        const nextDaysLeft = nextDueIso ? getDaysRemaining(nextDueIso) : null;
        if (nextDaysLeft !== null) {
            if (nextDaysLeft < 0) {
                return {
                    status: 'CYCLE_OVERDUE',
                    daysLeft: nextDaysLeft,
                    statusTag: 'NEW BILL DUE',
                    headline: `Bill Unpaid · New Bill Overdue ${Math.abs(nextDaysLeft)}d`
                };
            }
            if (nextDaysLeft === 0) {
                return {
                    status: 'CYCLE_DUE_SOON',
                    daysLeft: 0,
                    statusTag: 'DUE TODAY',
                    headline: 'Bill Unpaid · New Bill Due Today'
                };
            }
            if (nextDaysLeft <= 7) {
                return {
                    status: 'CYCLE_DUE_SOON',
                    daysLeft: nextDaysLeft,
                    statusTag: 'LOG NEXT BILL',
                    headline: `Bill Unpaid · Next Bill in ${nextDaysLeft}d`
                };
            }
        }

        return {
            status: 'PAID',
            daysLeft: 0,
            statusTag: 'PAID',
            headline: 'Bill Cleared'
        };
    }

    const daysLeft = getDaysRemaining(bill.due_date);
    if (daysLeft === null) {
        return {
            status: 'UPCOMING',
            daysLeft: 0,
            statusTag: 'UNPAID',
            headline: 'Bill Unpaid · Due Date Unset'
        };
    }

    if (daysLeft < 0) {
        return {
            status: 'OVERDUE',
            daysLeft,
            statusTag: 'OVERDUE',
            headline: `Bill Unpaid · Overdue ${Math.abs(daysLeft)}d`
        };
    }
    if (daysLeft === 0) {
        return {
            status: 'DUE_SOON',
            daysLeft: 0,
            statusTag: 'DUE TODAY',
            headline: 'Bill Unpaid · Due Today'
        };
    }
    if (daysLeft <= 7) {
        return {
            status: 'DUE_SOON',
            daysLeft,
            statusTag: 'DUE SOON',
            headline: `Bill Unpaid · Due in ${daysLeft}d`
        };
    }

    return {
        status: 'UPCOMING',
        daysLeft,
        statusTag: 'UNPAID',
        headline: `Bill Unpaid · Due in ${daysLeft}d`
    };
};

export interface MoMComparisonResult {
    thisBillAmount: number;
    lastBillAmount: number | null;
    diffAmount: number | null;
    diffPercent: number | null;
    hasPriorHistory: boolean;
}

export const getMoMComparison = (meter: IElectricityMeter): MoMComparisonResult => {
    const history = (meter.bill_history || [])
        .slice()
        .sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());

    const current = meter.current_bill;
    const thisBillAmount = current ? current.amount : history[0]?.amount || 0;

    const prevRecord =
        history.find(h => {
            if (!current) return false;
            return h.due_date !== current.due_date || h.amount !== current.amount;
        }) || (history.length > 1 ? history[1] : null);

    if (!prevRecord) {
        return {
            thisBillAmount,
            lastBillAmount: null,
            diffAmount: null,
            diffPercent: null,
            hasPriorHistory: false
        };
    }

    const lastBillAmount = prevRecord.amount;
    const diffAmount = thisBillAmount - lastBillAmount;
    const diffPercent = lastBillAmount > 0 ? (diffAmount / lastBillAmount) * 100 : 0;

    return {
        thisBillAmount,
        lastBillAmount,
        diffAmount,
        diffPercent,
        hasPriorHistory: true
    };
};

export const resolveDiscomBadge = (provider?: string) => {
    const raw = (provider || '').trim();
    const lower = raw.toLowerCase();

    const known: Array<{ keywords: string[]; shortCode: string; bgClass: string }> = [
        { keywords: ['dgvcl', 'dakshin gujarat'], shortCode: 'DGVCL', bgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' },
        { keywords: ['torrent'], shortCode: 'TORR', bgClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
        { keywords: ['ugvcl', 'uttar gujarat'], shortCode: 'UGVCL', bgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30' },
        { keywords: ['mgvcl', 'madhya gujarat'], shortCode: 'MGVCL', bgClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30' },
        { keywords: ['pgvcl', 'paschim gujarat'], shortCode: 'PGVCL', bgClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30' },
        { keywords: ['adani'], shortCode: 'ADANI', bgClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30' },
        { keywords: ['tata power'], shortCode: 'TATA', bgClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
        { keywords: ['msedcl', 'mahavitaran'], shortCode: 'MSED', bgClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30' }
    ];

    const matched = known.find(k => k.keywords.some(w => lower.includes(w)));
    if (matched) {
        return {
            shortCode: matched.shortCode,
            bgClass: matched.bgClass,
            displayName: raw
        };
    }

    const words = raw.split(/\s+/).filter(Boolean);
    const shortCode =
        words.length >= 2
            ? `${words[0][0]}${words[1][0]}`.toUpperCase()
            : raw.slice(0, 4).toUpperCase() || 'PWR';

    return {
        shortCode,
        bgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
        displayName: raw || 'Power Provider'
    };
};

export interface ElectricityComplianceAlert {
    id: string;
    meter: IElectricityMeter;
    kind: 'UNPAID_BILL' | 'NEXT_CYCLE_BILL';
    severity: 'CRITICAL' | 'WARNING';
    daysLeft: number;
    message: string;
}

export const getElectricityAlerts = (meters: IElectricityMeter[]): ElectricityComplianceAlert[] => {
    const alerts: ElectricityComplianceAlert[] = [];

    for (const m of meters) {
        const billStatus = calculateBillStatus(m.current_bill);
        const amt = m.current_bill?.amount || 0;

        if (billStatus.status === 'OVERDUE') {
            alerts.push({
                id: `${m._id}-elec`,
                meter: m,
                kind: 'UNPAID_BILL',
                severity: 'CRITICAL',
                daysLeft: billStatus.daysLeft,
                message: `${m.meter_name} (${m.provider}) electricity bill ₹${amt.toLocaleString('en-IN')} is overdue by ${Math.abs(billStatus.daysLeft)}d — pay immediately to avoid late fee or disconnection.`
            });
        } else if (billStatus.status === 'DUE_SOON') {
            alerts.push({
                id: `${m._id}-elec`,
                meter: m,
                kind: 'UNPAID_BILL',
                severity: 'WARNING',
                daysLeft: billStatus.daysLeft,
                message:
                    billStatus.statusTag === 'DUE DATE MISSING'
                        ? `${m.meter_name} (${m.provider}) unpaid electricity bill ₹${amt.toLocaleString('en-IN')} is missing a due date — verify and pay.`
                        : billStatus.daysLeft === 0
                        ? `${m.meter_name} (${m.provider}) electricity bill ₹${amt.toLocaleString('en-IN')} is due today.`
                        : `${m.meter_name} (${m.provider}) electricity bill ₹${amt.toLocaleString('en-IN')} is due in ${billStatus.daysLeft}d.`
            });
        } else if (billStatus.status === 'CYCLE_OVERDUE') {
            alerts.push({
                id: `${m._id}-elec`,
                meter: m,
                kind: 'NEXT_CYCLE_BILL',
                severity: 'CRITICAL',
                daysLeft: billStatus.daysLeft,
                message: `${m.meter_name} (${m.provider}) new monthly electricity bill cycle is overdue by ${Math.abs(billStatus.daysLeft)}d — last recorded bill was cleared, log this month's unpaid bill.`
            });
        } else if (billStatus.status === 'CYCLE_DUE_SOON') {
            alerts.push({
                id: `${m._id}-elec`,
                meter: m,
                kind: 'NEXT_CYCLE_BILL',
                severity: 'WARNING',
                daysLeft: billStatus.daysLeft,
                message:
                    billStatus.daysLeft === 0
                        ? `${m.meter_name} (${m.provider}) next electricity bill cycle is due today — log the new bill.`
                        : `${m.meter_name} (${m.provider}) next electricity bill cycle arrives in ${billStatus.daysLeft}d — log the new bill.`
            });
        }
    }

    return alerts.sort((a, b) => {
        if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
        return a.daysLeft - b.daysLeft;
    });
};

/**
 * Merges meter.bill_history with meter.current_bill (giving precedence to current_bill
 * for matching due_date entries) and sorts newest-first so Paid status is never stale.
 */
export function buildElectricityBillHistoryList(meter: IElectricityMeter): IBillRecord[] {
    const history = (meter.bill_history || []).map(item => ({ ...item }));
    const current = meter.current_bill;

    if (current && current.due_date) {
        const matchIndex = history.findIndex(item => item.due_date === current.due_date);
        if (matchIndex >= 0) {
            history[matchIndex] = {
                ...history[matchIndex],
                status: current.status,
                paid_at: current.status === 'PAID' ? current.paid_at || history[matchIndex].paid_at : undefined,
                amount: current.amount,
                units_kwh: current.units_kwh ?? history[matchIndex].units_kwh,
                notes: current.notes ?? history[matchIndex].notes,
            };
        } else {
            history.push({ ...current });
        }
    }

    return history.sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());
}
