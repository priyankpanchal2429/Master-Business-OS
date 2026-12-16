import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    calculateBillStatus,
    getElectricityCountdownMeta,
    getMoMComparison,
    resolveDiscomBadge,
    getElectricityAlerts,
    createElectricityMeter,
    markElectricityBillUnpaid,
    deleteElectricityHistoryBill,
    addOneMonthIso,
    buildElectricityBillHistoryList,
    IElectricityMeter
} from '../electricity.service';
import api from '../../../services/api';

describe('Electricity Bill Service & Alert Logic', () => {
    const isoOffset = (days: number) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    describe('calculateBillStatus', () => {
        it('returns PAID when status is PAID regardless of due date', () => {
            const res = calculateBillStatus({
                bill_month: '2026-11',
                due_date: isoOffset(-5),
                amount: 15000,
                status: 'PAID'
            });
            expect(res.status).toBe('PAID');
            expect(res.statusTag).toBe('PAID');
        });

        it('identifies OVERDUE and DUE_SOON unpaid bills', () => {
            const overdue = calculateBillStatus({
                bill_month: '2026-11',
                due_date: isoOffset(-3),
                amount: 18450,
                status: 'UNPAID'
            });
            expect(overdue.status).toBe('OVERDUE');
            expect(overdue.headline).toBe('Bill Unpaid · Overdue 3d');

            const dueSoon = calculateBillStatus({
                bill_month: '2026-11',
                due_date: isoOffset(4),
                amount: 18450,
                status: 'UNPAID'
            });
            expect(dueSoon.status).toBe('DUE_SOON');
            expect(dueSoon.headline).toBe('Bill Unpaid · Due in 4d');
        });
    });

    describe('getMoMComparison', () => {
        it('calculates MoM increase and percentage', () => {
            const meter: IElectricityMeter = {
                _id: 'm1',
                meter_name: 'Factory Shed',
                provider: 'DGVCL',
                consumer_number: '104928172',
                connection_type: 'INDUSTRIAL',
                current_bill: {
                    bill_month: '2026-11',
                    due_date: isoOffset(5),
                    amount: 18000,
                    units_kwh: 1800,
                    status: 'UNPAID'
                },
                bill_history: [
                    {
                        bill_month: '2026-10',
                        due_date: isoOffset(-25),
                        amount: 15000,
                        units_kwh: 1500,
                        status: 'PAID'
                    },
                    {
                        bill_month: '2026-11',
                        due_date: isoOffset(5),
                        amount: 18000,
                        units_kwh: 1800,
                        status: 'UNPAID'
                    }
                ]
            };

            const mom = getMoMComparison(meter);
            expect(mom.hasPriorHistory).toBe(true);
            expect(mom.thisBillAmount).toBe(18000);
            expect(mom.lastBillAmount).toBe(15000);
            expect(mom.diffAmount).toBe(3000);
            expect(mom.diffPercent).toBe(20);
        });
    });

    describe('resolveDiscomBadge & alerts', () => {
        it('resolves Gujarat DISCOMs cleanly', () => {
            expect(resolveDiscomBadge('DGVCL').shortCode).toBe('DGVCL');
            expect(resolveDiscomBadge('Torrent Power Surat').shortCode).toBe('TORR');
            expect(resolveDiscomBadge('PGVCL').shortCode).toBe('PGVCL');
        });

        it('emits CRITICAL overdue and WARNING due-soon alerts only for UNPAID bills', () => {
            const meters: IElectricityMeter[] = [
                {
                    _id: 'm1',
                    meter_name: 'Factory',
                    provider: 'DGVCL',
                    consumer_number: '111',
                    connection_type: 'INDUSTRIAL',
                    current_bill: { bill_month: '2026-11', due_date: isoOffset(-2), amount: 20000, status: 'UNPAID' },
                    bill_history: []
                },
                {
                    _id: 'm2',
                    meter_name: 'Office',
                    provider: 'Torrent Power',
                    consumer_number: '222',
                    connection_type: 'COMMERCIAL',
                    current_bill: { bill_month: '2026-11', due_date: isoOffset(-2), amount: 4500, status: 'PAID' },
                    bill_history: []
                }
            ];

            const alerts = getElectricityAlerts(meters);
            expect(alerts).toHaveLength(1);
            expect(alerts[0].severity).toBe('CRITICAL');
            expect(alerts[0].message).toContain('Factory');
        });

        it('includes prior_month_amount baseline in createElectricityMeter payload', async () => {
            vi.restoreAllMocks();
            const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
                data: { success: true, data: { _id: 'm3', meter_name: 'Home', provider: 'DGVCL', consumer_number: '333' } }
            });

            await createElectricityMeter({
                meter_name: 'Home',
                provider: 'DGVCL',
                consumer_number: '333',
                connection_type: 'RESIDENTIAL',
                due_date: '2026-12-05',
                amount: 3200,
                prior_month_amount: 2900
            });

            const sentPayload = postSpy.mock.calls[0][1] as any;
            expect(sentPayload.bill_history).toHaveLength(2);
            expect(sentPayload.bill_history[0].amount).toBe(2900);
            expect(sentPayload.bill_history[1].amount).toBe(3200);
        });

        it('flags stale PAID bills from prior billing cycles as CYCLE_OVERDUE / CYCLE_DUE_SOON', () => {
            expect(addOneMonthIso('2026-01-31')).toBe('2026-02-28');

            const stalePaid = calculateBillStatus({
                bill_month: '2026-10',
                due_date: isoOffset(-35),
                amount: 4200,
                status: 'PAID'
            });
            expect(stalePaid.status).toBe('CYCLE_OVERDUE');
            expect(stalePaid.statusTag).toBe('NEW BILL DUE');
            expect(stalePaid.headline).toMatch(/^Bill Unpaid · New Bill Overdue \d+d$/);

            const cycleSoon = calculateBillStatus({
                bill_month: '2026-11',
                due_date: isoOffset(-27),
                amount: 4200,
                status: 'PAID'
            });
            expect(cycleSoon.status).toBe('CYCLE_DUE_SOON');
            expect(cycleSoon.headline).toMatch(/^Bill Unpaid · /);

            const alerts = getElectricityAlerts([
                {
                    _id: 'house-1',
                    meter_name: 'House',
                    provider: 'DGVCL',
                    consumer_number: '999',
                    connection_type: 'RESIDENTIAL',
                    current_bill: {
                        bill_month: '2026-10',
                        due_date: isoOffset(-35),
                        amount: 4200,
                        status: 'PAID'
                    },
                    bill_history: []
                }
            ]);
            expect(alerts).toHaveLength(1);
            expect(alerts[0].kind).toBe('NEXT_CYCLE_BILL');
            expect(alerts[0].severity).toBe('CRITICAL');
        });

        it('calls PATCH /electricity/:id/unpay to revert an erroneously paid bill', async () => {
            vi.restoreAllMocks();
            const patchSpy = vi.spyOn(api, 'patch').mockResolvedValue({
                data: { success: true, data: { _id: 'm1', meter_name: 'House' } }
            });

            await markElectricityBillUnpaid('m1');
            expect(patchSpy).toHaveBeenCalledWith('/electricity/m1/unpay');
        });

        it('reconciles Paid current_bill status into bill_history newest-first', () => {
            const merged = buildElectricityBillHistoryList({
                _id: 'm1',
                meter_name: 'House',
                provider: 'DGVCL',
                consumer_number: '999',
                connection_type: 'RESIDENTIAL',
                current_bill: {
                    bill_month: '2026-12',
                    due_date: '2026-12-10',
                    amount: 5100,
                    status: 'PAID',
                    paid_at: '2026-12-11T05:00:00.000Z'
                },
                bill_history: [
                    {
                        bill_month: '2026-11',
                        due_date: '2026-11-10',
                        amount: 4800,
                        status: 'PAID'
                    },
                    {
                        bill_month: '2026-12',
                        due_date: '2026-12-10',
                        amount: 5100,
                        status: 'UNPAID'
                    }
                ]
            });

            expect(merged).toHaveLength(2);
            expect(merged[0].due_date).toBe('2026-12-10');
            expect(merged[0].status).toBe('PAID');
            expect(merged[0].paid_at).toBe('2026-12-11T05:00:00.000Z');
        });

        it('calls DELETE /electricity/:id/history/:billId when deleting a history entry', async () => {
            vi.restoreAllMocks();
            const deleteSpy = vi.spyOn(api, 'delete').mockResolvedValue({
                data: { success: true, data: { _id: 'm1', meter_name: 'House', bill_history: [] } }
            });

            await deleteElectricityHistoryBill('m1', 'hist-1', '2026-11-08');
            expect(deleteSpy).toHaveBeenCalledWith('/electricity/m1/history/hist-1', {
                params: { dueDate: '2026-11-08' }
            });
        });

        it('marks <= 10 days remaining as red in countdown bar & triggers alerts', () => {
            const atTenDays = getElectricityCountdownMeta({
                bill_month: '2026-12',
                due_date: isoOffset(10),
                amount: 12000,
                status: 'UNPAID'
            });
            expect(atTenDays.isRed).toBe(true);
            expect(atTenDays.numberText).toBe('10');
            expect(atTenDays.progressPct).toBe(33);

            const atElevenDays = getElectricityCountdownMeta({
                bill_month: '2026-12',
                due_date: isoOffset(11),
                amount: 12000,
                status: 'UNPAID'
            });
            expect(atElevenDays.isRed).toBe(false);
            expect(atElevenDays.numberText).toBe('11');

            const overdue = getElectricityCountdownMeta({
                bill_month: '2026-12',
                due_date: isoOffset(-3),
                amount: 12000,
                status: 'UNPAID'
            });
            expect(overdue.isRed).toBe(true);
            expect(overdue.isOverdue).toBe(true);
            expect(overdue.progressPct).toBe(100);

            expect(
                calculateBillStatus({
                    bill_month: '2026-12',
                    due_date: isoOffset(10),
                    amount: 12000,
                    status: 'UNPAID'
                }).status
            ).toBe('DUE_SOON');
        });
    });
});
