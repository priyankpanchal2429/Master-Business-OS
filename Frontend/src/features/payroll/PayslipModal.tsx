import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { DailyWorkRecord, isDayPresent, calculatePeriodBonus } from './salary-utils';
import { getEmployeePayslipsHistory } from './payroll.service';
import { useBusinessYear } from '../../contexts/useBusinessYear';
import { formatIndianDate } from '../../utils/dateUtils';
import { PayslipRecord, AdvanceEntry } from './types';
import { PayslipHeader } from './components/payslip/PayslipHeader';
import { PayslipAttendanceTable } from './components/payslip/PayslipAttendanceTable';
import { PayslipFinancialHighlights } from './components/payslip/PayslipFinancialHighlights';
import { PayslipEarningsBreakdown } from './components/payslip/PayslipEarningsBreakdown';
import { PayslipDeductionsBreakdown } from './components/payslip/PayslipDeductionsBreakdown';
import { PayslipCumulativeReport } from './components/payslip/PayslipCumulativeReport';
import { PayslipCommandCenter } from './components/payslip/PayslipCommandCenter';

export type { PayslipRecord, AdvanceEntry };

export interface PayslipModalProps {
    record: PayslipRecord;
    dailyRecords: DailyWorkRecord[];
    periodLabel: string;
    onClose: () => void;

    employeeIndex: number;
    presentDays: number;
    advanceDeduction: number;
    hourlyRate: number;
    otHours: number;
    otAmount: number;
    advanceEntries?: AdvanceEntry[];
    loanDeduction?: number;
    loanOpeningBalance?: number;
    loanTotalAmount?: number;
    perDaySalary?: number;
    bonusDays?: number;
    bonusAmount?: number;
    manualAdditions?: number;
    manualDeductions?: number;
    manualReason?: string;
    shiftStartTime?: string;
    shiftEndTime?: string;
}

const calculatePossibleWorkingDays = (startDateStr: string, endDateStr: string): number => {
    let count = 0;
    const cur = new Date(startDateStr);
    cur.setHours(0, 0, 0, 0);
    const end = new Date(endDateStr);
    end.setHours(23, 59, 59, 999);

    while (cur <= end) {
        if (cur.getDay() !== 0) {
            count++;
        }
        cur.setDate(cur.getDate() + 1);
    }
    return count;
};

export const PayslipModal: React.FC<PayslipModalProps> = ({
    record,
    dailyRecords,
    periodLabel,
    onClose,

    employeeIndex,
    presentDays,
    advanceDeduction,
    hourlyRate,
    otHours,
    otAmount,
    advanceEntries = [],
    loanDeduction = 0,
    loanOpeningBalance = 0,
    loanTotalAmount = 0,
    perDaySalary,
    bonusDays = 0,
    bonusAmount = 0,
    manualAdditions = 0,
    manualDeductions = 0,
    manualReason = '',
    shiftStartTime,
    shiftEndTime,
}) => {
    const { selectedYear } = useBusinessYear();
    const [history, setHistory] = useState<any[]>([]);

    useEffect(() => {
        if (!record.employee_id) return;
        getEmployeePayslipsHistory(record.employee_id)
            .then(res => setHistory(res.data || []))
            .catch(err => console.error('Error loading employee history inside PayslipModal', err));
    }, [record.employee_id]);

    const attachEarningsReport = useMemo(() => {
        const saved = localStorage.getItem('business_os_attach_earnings_report_to_payslip');
        return saved !== 'false';
    }, []);

    const ledgerStats = useMemo(() => {
        let totalDaysWorked = 0;
        let totalEarnings = 0;
        let totalBonus = 0;
        let totalAdvance = 0;
        let sundayOverrideCount = 0;

        const yearStartDate = selectedYear?.startDate ? selectedYear.startDate.split('T')[0] : '2025-10-27';
        const start = new Date(yearStartDate);
        const end = record.period_end ? new Date(record.period_end) : new Date();
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        const payslipsToAggregate = history.filter(p => {
            const isCurrentRecord = String(p.id || (p as any)._id) === String(record.id);
            if (p.status !== 'PAID' && p.status !== 'APPROVED' && !isCurrentRecord) return false;

            const pStart = p.payroll_period_id?.start_date ? new Date(p.payroll_period_id.start_date) : null;
            const pEnd = p.payroll_period_id?.end_date ? new Date(p.payroll_period_id.end_date) : null;

            if (!pStart || !pEnd) return false;
            return pStart <= end;
        });

        payslipsToAggregate.forEach(p => {
            let periodWorkedDays = 0;
            let periodAdvance = 0;

            const isCurrent = String(p.id || (p as any)._id) === String(record.id);
            const tsData = isCurrent && dailyRecords && dailyRecords.length > 0 ? dailyRecords : (p.timesheet || []);

            if (tsData && Array.isArray(tsData)) {
                tsData.forEach((day: any) => {
                    if (!day.date) return;
                    const dayDate = new Date(day.date);
                    if (dayDate >= start && dayDate <= end) {
                        const isPresent = isDayPresent(day);
                        const isSunday = dayDate.getDay() === 0;

                        if (isSunday) {
                            if (isPresent) {
                                periodWorkedDays++;
                                sundayOverrideCount++;
                            }
                        } else {
                            if (isPresent) {
                                periodWorkedDays++;
                            }
                        }
                    }
                });
            }

            if (p.advance_entries && Array.isArray(p.advance_entries)) {
                p.advance_entries.forEach((adv: any) => {
                    if (!adv.date) return;
                    const advDate = new Date(adv.date);
                    if (advDate >= start && advDate <= end) {
                        periodAdvance += Number(adv.amount || 0);
                    }
                });
            } else if (p.total_deductions > 0) {
                periodAdvance = Number(p.total_deductions || 0);
            }

            totalDaysWorked += periodWorkedDays;
            totalAdvance += periodAdvance;

            const loanEmi = Number(p.loan_emi_amount || 0);
            const deductions = Number(p.total_deductions || 0);
            const net = Number(p.net_pay || 0);
            const periodGross = net + deductions + loanEmi;

            totalEarnings += periodGross;
            const periodBonus = calculatePeriodBonus(p.period_start, periodWorkedDays, periodGross);
            totalBonus += periodBonus;
        });

        if (bonusDays > 0) {
            totalDaysWorked = Math.max(totalDaysWorked, bonusDays);
        }
        if (bonusAmount > 0) {
            totalBonus = bonusAmount;
        } else {
            const fallbackPeriodBonus = calculatePeriodBonus(record.period_start, totalDaysWorked, totalEarnings);
            totalBonus = Math.max(totalBonus, fallbackPeriodBonus);
        }

        const netEarnings = totalEarnings - totalAdvance;

        return {
            totalDaysWorked,
            totalEarnings,
            totalBonus,
            totalAdvance,
            netEarnings,
            sundayOverrideCount,
        };
    }, [history, record.period_end, record.id, selectedYear, bonusDays, bonusAmount, dailyRecords]);

    const totalPossibleDays = useMemo(() => {
        const yearStartDate = selectedYear?.startDate ? selectedYear.startDate.split('T')[0] : '2025-10-27';
        return calculatePossibleWorkingDays(yearStartDate, record.period_end || new Date().toISOString());
    }, [record.period_end, selectedYear]);

    const formatCurrency = (amount: number) => `₹${(Math.abs(amount) < 0.01 ? 0 : Number(amount)).toLocaleString()}`;
    const paidDate = record.payment_date
        ? formatIndianDate(record.payment_date)
        : formatIndianDate(new Date());

    const perHourSalary = Math.round(hourlyRate);

    const indexStr = String(employeeIndex).padStart(2, '0');
    const formattedPeriod = periodLabel.replace(' • ', ' - ').replace(/Week (\d+)\s*-\s*(\d+)/, 'Week $1-$2');
    const printFileName = `${indexStr} - ${record.first_name} ${record.last_name} - ${formattedPeriod}`;

    const basicSalary = record.base_salary;
    const totalEarnings = basicSalary + otAmount + manualAdditions;
    const totalDeductions = advanceDeduction + loanDeduction + manualDeductions;
    const netPay = record.net_pay !== undefined ? record.net_pay : (totalEarnings - totalDeductions);
    const totalDays = dailyRecords.length;

    return createPortal(
        <div
            id="payslip-print-area"
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[200] overflow-y-auto print:p-0 print:bg-white print:static print:block"
        >
            <style>
                {`
                    @media screen {
                        #pages-wrapper { zoom: 0.85; }
                    }
                    @media print {
                        @page { size: A4 portrait; margin: 0; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; background: white; }
                        body > *:not(#payslip-print-area) { display: none !important; }
                        #payslip-print-area { position: static; left: 0; top: 0; width: 100%; height: auto; background: white; padding: 0; margin: 0; overflow: visible; display: block; }
                        .no-print { display: none !important; }
                        #pages-wrapper { zoom: unset !important; display: block !important; }
                        #payslip-card { box-shadow: none !important; border: none !important; width: 210mm !important; min-height: 297mm !important; max-height: 297mm !important; padding: 10mm !important; margin: 0 auto !important; transform: none !important; overflow: hidden !important; page-break-after: always !important; }
                        #earnings-report-card { box-shadow: none !important; border: none !important; width: 210mm !important; height: 148mm !important; min-height: 148mm !important; max-height: 148mm !important; padding: 8mm 9mm !important; margin: 0 auto !important; transform: none !important; overflow: hidden !important; page-break-before: always !important; box-sizing: border-box !important; }
                    }
                `}
            </style>

            <div className="flex items-start justify-center gap-4 py-10 no-print-aware print:block print:py-0 print:gap-0">
                <div id="pages-wrapper" className="flex flex-col items-center print:block">
                    {/* PAGE 1: 2 Week Payslip */}
                    <div id="payslip-card" className="bg-white dark:bg-dark-card w-[210mm] h-[297mm] shadow-2xl relative text-slate-800 dark:text-white flex flex-col p-[10mm] overflow-hidden leading-tight">
                        <PayslipHeader
                            record={record}
                            periodLabel={periodLabel}
                            paidDate={paidDate}
                            perDaySalary={perDaySalary}
                            perHourSalary={perHourSalary}
                            presentDays={presentDays}
                            totalDays={totalDays}
                            otHours={otHours}
                        />

                        <PayslipAttendanceTable
                            dailyRecords={dailyRecords}
                            shiftStartTime={shiftStartTime}
                            shiftEndTime={shiftEndTime}
                        />

                        <PayslipFinancialHighlights
                            otHours={otHours}
                            otAmount={otAmount}
                            hourlyRate={hourlyRate}
                            loanDeduction={loanDeduction}
                            loanTotalAmount={loanTotalAmount}
                            loanOpeningBalance={loanOpeningBalance}
                            bonusDays={bonusDays}
                            bonusAmount={bonusAmount}
                            formatCurrency={formatCurrency}
                        />

                        <div className="grid grid-cols-2 gap-2 mb-2">
                            <PayslipEarningsBreakdown
                                basicSalary={basicSalary}
                                otAmount={otAmount}
                                manualAdditions={manualAdditions}
                                manualReason={manualReason}
                                loanDeduction={loanDeduction}
                                advanceDeduction={advanceDeduction}
                                hasAdvances={advanceEntries.length > 0}
                                manualDeductions={manualDeductions}
                                totalEarnings={totalEarnings}
                                totalDeductions={totalDeductions}
                                formatCurrency={formatCurrency}
                            />

                            <PayslipDeductionsBreakdown
                                advanceEntries={advanceEntries}
                                advanceDeduction={advanceDeduction}
                                formatCurrency={formatCurrency}
                            />
                        </div>

                        {/* NET PAY BAR */}
                        <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white rounded-lg px-3 py-2 flex justify-between items-center shadow-lg print:bg-slate-900 print:text-white print-color-adjust-exact">
                            <div>
                                <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Net Payable Amount</div>
                                <div className="text-[10px] text-slate-500 dark:text-dark-muted mt-0.5">
                                    Earnings: {formatCurrency(totalEarnings)} &nbsp;|&nbsp; Deductions: -{formatCurrency(totalDeductions)}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-3xl font-black tracking-tighter">{formatCurrency(netPay)}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{presentDays} Days Worked</div>
                            </div>
                        </div>
                    </div>

                    {/* Page divider */}
                    {attachEarningsReport && (
                        <div className="no-print flex items-center gap-4 w-[210mm] my-5">
                            <div className="flex-1 h-px bg-slate-900/10" />
                            <div className="flex items-center gap-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-full px-4 py-1.5 backdrop-blur-sm">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">
                                    Page 2 of 2 &nbsp;·&nbsp; A5 Landscape
                                </span>
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            </div>
                            <div className="flex-1 h-px bg-slate-900/10" />
                        </div>
                    )}

                    {/* PAGE 2: Employment Statistics Ledger */}
                    {attachEarningsReport && (
                        <PayslipCumulativeReport
                            record={record}
                            paidDate={paidDate}
                            ledgerStats={ledgerStats}
                            totalPossibleDays={totalPossibleDays}
                            formatCurrency={formatCurrency}
                        />
                    )}

                    <div className="no-print h-10 shrink-0" />
                </div>

                {/* Right Sticky Command Center */}
                <PayslipCommandCenter
                    record={record}
                    periodLabel={periodLabel}
                    printFileName={printFileName}
                    netPay={netPay}
                    onClose={onClose}
                />
            </div>
        </div>,
        document.body
    );
};
