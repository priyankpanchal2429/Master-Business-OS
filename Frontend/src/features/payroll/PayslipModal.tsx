import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { DailyWorkRecord, formatDecimalAsTime, isDayPresent, DAILY_BONUS_RATE, calculatePeriodBonus, getBonusStrategyForDate } from './salary-utils';
import { getHolidayName } from './holiday-utils';
import { getEmployeePayslipsHistory } from './payroll.service';
import { useBusinessYear } from '../../contexts/BusinessYearContext';
import { formatIndianDate } from '../../utils/dateUtils';

interface PayslipRecord {
    id: string;
    employee_id: string;
    first_name: string;
    last_name: string;
    email?: string;
    job_title?: string;
    department?: string;
    employee_status?: string;
    period_start: string;
    period_end: string;
    base_salary: number; // This is actually Total Basic Pay for the period check Payroll.tsx
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    status: 'PAID' | 'DRAFT';
    payment_date?: string;
    profile_picture?: string;
    mobile_number?: string;
}

interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

interface PayslipModalProps {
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
}

const calculatePossibleWorkingDays = (startDateStr: string, endDateStr: string): number => {
    let count = 0;
    const cur = new Date(startDateStr);
    cur.setHours(0, 0, 0, 0);
    const end = new Date(endDateStr);
    end.setHours(23, 59, 59, 999);
    
    while (cur <= end) {
        if (cur.getDay() !== 0) { // Not Sunday
            count++;
        }
        cur.setDate(cur.getDate() + 1);
    }
    return count;
};

const page2Style: React.CSSProperties = { padding: '8mm 9mm', boxSizing: 'border-box' };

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
    manualReason = ''
}) => {
    const { selectedYear } = useBusinessYear();
    // Cumulative Ledger History States
    const [history, setHistory] = useState<any[]>([]);

    useEffect(() => {
        if (!record.employee_id) return;
        getEmployeePayslipsHistory(record.employee_id)
            .then(res => setHistory(res.data || []))
            .catch(err => console.error("Error loading employee history inside PayslipModal", err));
    }, [record.employee_id]);

    const attachEarningsReport = useMemo(() => {
        const saved = localStorage.getItem('business_os_attach_earnings_report_to_payslip');
        return saved !== 'false'; // Default to true
    }, []);

    // --- Cumulative Ledger Calculations ---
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

        // Aggregate PAID/APPROVED records, plus the current record being viewed so totals reflect active period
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

        // Ensure consistency with authoritative bonusDays and bonusAmount passed from backend record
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
            sundayOverrideCount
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

    // Use the actual per day salary from employee, and calculate per hour
    // (Props already pass hourlyRate calculated in parent)
    const perHourSalary = Math.round(hourlyRate);

    // Compute filename for download
    const indexStr = String(employeeIndex).padStart(2, '0');
    // Format periodLabel "April 2026 • Week 18 - 19" to "April 2026 - Week 18-19"
    const formattedPeriod = periodLabel.replace(' • ', ' - ').replace(/Week (\d+)\s*-\s*(\d+)/, 'Week $1-$2');
    const printFileName = `${indexStr} - ${record.first_name} ${record.last_name} - ${formattedPeriod}`;

    // Derived Calculations (Single Source of Truth: record.net_pay calculated by salary-utils)
    const basicSalary = record.base_salary; // From Payroll.tsx which passes totalBasicPay
    const totalEarnings = basicSalary + otAmount + manualAdditions;
    const totalDeductions = advanceDeduction + loanDeduction + manualDeductions;
    const netPay = record.net_pay !== undefined ? record.net_pay : (totalEarnings - totalDeductions);
    const totalDays = dailyRecords.length;

    // Split records into weeks for display
    const week1 = dailyRecords.slice(0, 7);
    const week2 = dailyRecords.slice(7, 14);

    // Compute ISO week number from a date string
    const getISOWeekNumber = (dateStr: string): string => {
        const date = new Date(dateStr);
        const temp = new Date(date.valueOf());
        temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
        const week1Jan = new Date(temp.getFullYear(), 0, 4);
        const weekNum = 1 + Math.round(((temp.getTime() - week1Jan.getTime()) / 86400000 - 3 + ((week1Jan.getDay() + 6) % 7)) / 7);
        return String(weekNum).padStart(2, '0');
    };
    const week1Num = week1.length > 0 ? getISOWeekNumber(week1[0].date) : '01';
    const week2Num = week2.length > 0 ? getISOWeekNumber(week2[0].date) : '02';

    // Render attendance row
    const renderRow = (day: DailyWorkRecord, i: number) => {
        const hasTime = !!day.startTime && !!day.endTime;
        const hasOT = day.otHours > 0;
        const isTravel = day.isTravel;
        const isSunday = day.dayName === 'Sun';
        const holidayName = getHolidayName(day.date);
        const isHolidayDate = !!holidayName;

        // Helper: Convert 24-hour to 12-hour format
        const formatTo12Hr = (time: string): string => {
            if (!time) return '–';
            const [hours, minutes] = time.split(':').map(Number);
            const period = hours >= 12 ? 'PM' : 'AM';
            const hour12 = hours % 12 || 12;
            return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
        };

        // Logic to determine what time to display (Regular vs Travel vs OT)
        let displayStart = day.startTime;
        let displayEnd = day.endTime;

        // If no regular time, check for Travel
        if (!displayStart && isTravel && day.travelStartTime) {
            displayStart = day.travelStartTime;
            displayEnd = day.travelEndTime || '';
        }
        // If still no time, check for OT (if it's an OT-only day)
        else if (!displayStart && hasOT && day.otStartTime) {
            displayStart = day.otStartTime;
            displayEnd = day.otEndTime || '';
        }

        const hasDisplayTime = !!(displayStart && displayEnd);

        // Row Background Logic
        let bg = 'bg-white dark:bg-dark-card';
        if (isHolidayDate) bg = 'bg-emerald-50/50 dark:bg-emerald-900/20';
        else if (isSunday) bg = 'bg-red-50/40 dark:bg-red-900/20';
        else if (isTravel) bg = 'bg-blue-50/50 dark:bg-blue-900/20';
        else if (hasOT) bg = 'bg-amber-50/50 dark:bg-amber-900/20';
        else if (!hasTime && !hasDisplayTime) bg = 'bg-slate-50 dark:bg-dark-bg/50';

        return (
            <tr key={i} className={`border-b border-slate-200 dark:border-dark-border last:border-0 ${bg}`}>
                {/* DATE */}
                <td className="px-2 py-1 text-left border-r border-slate-200 dark:border-dark-border align-top">
                    <span className={`font-bold font-mono text-xs ${isSunday || isHolidayDate ? 'text-red-600' : 'text-slate-700'}`}>
                        {new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, {day.dayName?.slice(0, 3)}
                    </span>
                </td>
                {/* IN */}
                <td className="px-2 py-1 text-center font-mono text-xs border-r border-slate-200 dark:border-dark-border align-top">
                    {(() => {
                        const times = [];
                        if (day.startTime && day.endTime) times.push({ start: day.startTime, end: day.endTime, type: 'reg' });
                        if (day.travelStartTime && day.travelEndTime) times.push({ start: day.travelStartTime, end: day.travelEndTime, type: 'travel' });
                        if (day.otStartTime && day.otEndTime) times.push({ start: day.otStartTime, end: day.otEndTime, type: 'ot' });

                        if (times.length === 0) return <span className="text-slate-400">–</span>;

                        return (
                            <div className="flex flex-col gap-0.5">
                                {times.map((t, idx) => (
                                    <div key={idx} className={`${t.type === 'travel' ? 'text-blue-600' : t.type === 'ot' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {formatTo12Hr(t.start)}
                                    </div>
                                ))}
                            </div>
                        );
                    })()}
                </td>
                {/* OUT */}
                <td className="px-2 py-1.5 text-center font-mono text-xs border-r border-slate-200 dark:border-dark-border align-top">
                    {(() => {
                        const times = [];
                        if (day.startTime && day.endTime) times.push({ start: day.startTime, end: day.endTime, type: 'reg' });
                        if (day.travelStartTime && day.travelEndTime) times.push({ start: day.travelStartTime, end: day.travelEndTime, type: 'travel' });
                        if (day.otStartTime && day.otEndTime) times.push({ start: day.otStartTime, end: day.otEndTime, type: 'ot' });

                        if (times.length === 0) return <span className="text-slate-400">–</span>;

                        return (
                            <div className="flex flex-col gap-0.5">
                                {times.map((t, idx) => (
                                    <div key={idx} className={`${t.type === 'travel' ? 'text-blue-600' : t.type === 'ot' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {formatTo12Hr(t.end)}
                                    </div>
                                ))}
                            </div>
                        );
                    })()}
                </td>
                {/* BRK */}
                <td className="px-2 py-1 text-center font-mono text-xs text-slate-500 dark:text-dark-muted border-r border-slate-200 dark:border-dark-border align-top pt-1">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '–'}</td>
                {/* HRS */}
                <td className="px-2 py-1 text-center font-mono text-xs font-bold text-slate-700 border-r border-slate-200 dark:border-dark-border align-top pt-1">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? formatDecimalAsTime(day.normalHours + day.otHours) : '–'}
                </td>
                {/* OT */}
                <td className="px-2 py-1 text-center font-mono text-xs font-bold text-amber-600 border-r border-slate-200 dark:border-dark-border align-top pt-1">{hasOT ? formatDecimalAsTime(day.otHours) : <span className="text-amber-400">–</span>}</td>
                {/* PAY */}
                <td className="px-2 py-1 text-right font-mono text-xs font-bold text-slate-700 align-top pt-1">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? `₹${Math.round(day.dailyEarnings).toLocaleString()}` : '–'}
                </td>
            </tr>

        );
    };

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

            {/* ── Horizontal layout: pages on left, controls on right ── */}
            <div className="flex items-start justify-center gap-4 py-10 no-print-aware print:block print:py-0 print:gap-0">

            {/* ── Pages wrapper: zoom applied via @media screen for document-viewer preview ── */}
            <div id="pages-wrapper" className="flex flex-col items-center print:block">

            <div id="payslip-card" className="bg-white dark:bg-dark-card w-[210mm] h-[297mm] shadow-2xl relative text-slate-800 dark:text-white flex flex-col p-[10mm] overflow-hidden leading-tight">

                {/* 1. HEADER section */}
                {/* 1. HEADER section */}
                <div className="flex justify-between items-center border-b-2 border-slate-800 pb-2 mb-2">
                    <div>
                        <h1 className="text-4xl font-black tracking-tighter text-slate-900 dark:text-dark-text uppercase leading-none mb-1">2 Week Payslip</h1>
                        <p className="text-sm font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">{periodLabel}</p>
                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">Generated on {paidDate}</div>
                    </div>
                    <div className="flex items-center gap-5">
                        <div className="text-right flex flex-col items-end">
                            {/* Employee Details in Header */}
                            <div className="text-2xl font-black text-slate-900 dark:text-dark-text leading-none mb-1">{record.first_name} {record.last_name}</div>
                            <div className="flex gap-3 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                                <span><span className="text-slate-400">Rate:</span> ₹{perDaySalary?.toLocaleString()}/Day</span>
                                <span className="text-slate-300">•</span>
                                <span>₹{perHourSalary.toLocaleString()}/Hr</span>
                            </div>
                            <div className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-1">
                                <b className="text-slate-900 dark:text-dark-text">{presentDays}</b> / {totalDays} Days Present
                                {otHours > 0 && <span className="ml-2 text-amber-600 font-bold">• {formatDecimalAsTime(otHours)} Hrs OT</span>}
                            </div>
                        </div>

                        <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-dark-hover p-0.5 shadow-sm border border-slate-200 dark:border-dark-border">
                            <div className="w-full h-full rounded-xl overflow-hidden bg-white dark:bg-dark-card flex items-center justify-center">
                                <LazyAvatar
                                    employeeId={record.employee_id}
                                    name={record.first_name}
                                    size={96}
                                    variant="simple"
                                    className="w-full h-full"
                                />
                            </div>
                        </div>
                    </div>
                </div>



                {/* 2. ATTENDANCE DETAIL — Compact bordered tables */}
                {/* 2. ATTENDANCE DETAIL — Compact bordered tables */}
                < div className="mb-2 flex-grow flex flex-col gap-2" >

                    {/* Week 1 */}
                    < div className="flex-1 border border-slate-200 dark:border-dark-border rounded-lg px-2 pt-1.5 pb-0.5 bg-slate-50 dark:bg-dark-bg/30 flex flex-col" >
                        <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1.5 flex items-center gap-1">
                            <span className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-black shadow-sm text-[10px]">Week {week1Num}</span>
                        </div>
                        <table className="w-full text-xs border-collapse border border-slate-200 dark:border-dark-border rounded-lg overflow-hidden bg-white dark:bg-dark-card flex-1 table-fixed">
                            <thead>
                                <tr className="bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted">
                                    <th className="px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[18%]">Date</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[14%]">In</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[14%]">Out</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[10%]">Brk</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[12%]">Hrs</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200 dark:border-dark-border w-[12%]">OT</th>
                                    <th className="px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-dark-border w-[14%]">Pay</th>
                                </tr>
                            </thead>
                            <tbody>{week1.map(renderRow)}</tbody>
                        </table>
                    </div >

                    {/* Week 2 */}
                    < div className="flex-1 border border-slate-200 dark:border-dark-border rounded-lg px-2 pt-1.5 pb-0.5 bg-slate-50 dark:bg-dark-bg/30 flex flex-col" >
                        <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1.5 flex items-center gap-1">
                            <span className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-black shadow-sm text-[10px]">Week {week2Num}</span>
                        </div>
                        <table className="w-full text-xs border-collapse border border-slate-200 dark:border-dark-border rounded-lg overflow-hidden bg-white dark:bg-dark-card flex-1 table-fixed">
                            <thead>
                                <tr className="bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted">
                                    <th className="px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[18%]">Date</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[14%]">In</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[14%]">Out</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[10%]">Brk</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[12%]">Hrs</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200 dark:border-dark-border w-[12%]">OT</th>
                                    <th className="px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-dark-border w-[14%]">Pay</th>
                                </tr>
                            </thead>
                            <tbody>{week2.map(renderRow)}</tbody>
                        </table>
                    </div >
                </div >

                {/* ═══════════════════════════════════════════════════════════ */}
                {/* 3. FINANCIAL SUMMARY — Redesigned Layout                     */}
                {/* ═══════════════════════════════════════════════════════════ */}

                {/* Row 1: Compact info strip — OT | Loan | Bonus */}
                {
                    (otHours > 0 || loanDeduction > 0 || bonusAmount > 0) && (
                        <div className="flex gap-2 mb-2 mt-auto">
                            {otHours > 0 && (
                                <div className="flex-1 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200/80 dark:border-amber-800/30 rounded-lg px-3 py-1.5">
                                    <div className="flex items-center gap-1 mb-0.5">
                                        <Icons.Clock className="w-3 h-3 text-amber-500" />
                                        <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider">Overtime</span>
                                    </div>
                                    <div className="flex justify-between items-baseline">
                                        <span className="text-[10px] text-slate-500 dark:text-dark-muted">{formatDecimalAsTime(otHours)}h × ₹{Math.round(hourlyRate).toLocaleString()}</span>
                                        <span className="text-xs font-black text-amber-800">{formatCurrency(otAmount)}</span>
                                    </div>
                                </div>
                            )}
                            {loanDeduction > 0 && (
                                <div className="flex-1 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200/80 dark:border-blue-800/30 rounded-lg px-3 py-1.5">
                                    <div className="flex items-center gap-1 mb-0.5">
                                        <Icons.CreditCard className="w-3 h-3 text-blue-500" />
                                        <span className="text-[9px] font-bold text-blue-700 uppercase tracking-wider">Loan EMI</span>
                                    </div>
                                    <div className="space-y-0.5 text-[10px]">
                                        {loanTotalAmount > 0 && (
                                            <div className="flex justify-between text-slate-400">
                                                <span>Original</span>
                                                <span className="font-semibold">{formatCurrency(loanTotalAmount)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                            <span>Open</span>
                                            <span className="font-bold">{formatCurrency(loanOpeningBalance)}</span>
                                        </div>
                                        <div className="flex justify-between text-red-600">
                                            <span>Deduction</span>
                                            <span className="font-bold">-{formatCurrency(loanDeduction)}</span>
                                        </div>
                                        <div className="flex justify-between text-blue-800 border-t border-blue-200/60 pt-0.5">
                                            <span className="font-bold">Close</span>
                                            <span className="font-black">{formatCurrency(Math.max(0, loanOpeningBalance - loanDeduction))}</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {bonusAmount > 0 && (
                                <div className="flex-1 bg-gradient-to-r from-purple-50 to-fuchsia-50 dark:from-purple-900/20 dark:to-fuchsia-900/20 border border-purple-200/80 dark:border-purple-800/30 rounded-lg px-3 py-1.5">
                                    <div className="flex items-center gap-1 mb-0.5">
                                        <Icons.Star className="w-3 h-3 text-purple-500" />
                                        <span className="text-[9px] font-bold text-purple-700 uppercase tracking-wider">Bonus</span>
                                    </div>
                                    <div className="flex justify-between items-baseline">
                                        <span className="text-[10px] text-slate-500 dark:text-dark-muted">{bonusDays} Days Present</span>
                                        <span className="text-xs font-black text-purple-800">{formatCurrency(bonusAmount)}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    )
                }

                <div className="grid grid-cols-2 gap-2 mb-2">
                    {/* EARNINGS */}
                    <div className="border border-emerald-200/80 rounded-lg overflow-hidden">
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-3 py-1 border-b border-emerald-100 flex justify-between items-center">
                            <h3 className="font-bold text-emerald-800 uppercase text-[10px] tracking-wider">Earnings</h3>
                            <Icons.TrendingUp className="w-3 h-3 text-emerald-500" />
                        </div>
                        <table className="w-full text-xs">
                            <tbody>
                                {/* Positive items */}
                                <tr className="border-b border-slate-100 dark:border-dark-card/80">
                                    <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Basic Pay</td>
                                    <td className="px-3 py-1 text-right font-bold text-slate-800 dark:text-white">{formatCurrency(basicSalary)}</td>
                                </tr>
                                {otAmount > 0 && (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-amber-50/30">
                                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Overtime Pay</td>
                                        <td className="px-3 py-1 text-right font-bold text-amber-700">{formatCurrency(otAmount)}</td>
                                    </tr>
                                )}
                                {manualAdditions > 0 && (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80">
                                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">{manualReason || 'Adjustment'}</td>
                                        <td className="px-3 py-1 text-right font-bold text-emerald-600">{formatCurrency(manualAdditions)}</td>
                                    </tr>
                                )}

                                {/* Negative items */}
                                {loanDeduction > 0 && (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-blue-50/20">
                                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Loan Deduction</td>
                                        <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(loanDeduction)}</td>
                                    </tr>
                                )}
                                {(advanceDeduction > 0 || advanceEntries.length > 0) && (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-red-50/20">
                                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">Total Advance</td>
                                        <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(advanceDeduction)}</td>
                                    </tr>
                                )}
                                {manualDeductions > 0 && (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80 bg-red-50/20">
                                        <td className="px-3 py-1 text-slate-600 dark:text-slate-300">{manualReason || 'Deduction'}</td>
                                        <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(manualDeductions)}</td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="bg-emerald-50/50">
                                    <td className="px-3 py-1.5 font-bold text-emerald-700 uppercase text-[10px]">Total Earnings</td>
                                    <td className="px-3 py-1.5 text-right font-black text-emerald-800 text-sm">{formatCurrency(totalEarnings - totalDeductions)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* ADVANCE SALARY */}
                    <div className="border border-red-200/80 rounded-lg overflow-hidden">
                        <div className="bg-gradient-to-r from-red-50 to-rose-50 px-3 py-1 border-b border-red-100 flex justify-between items-center">
                            <h3 className="font-bold text-red-800 uppercase text-[10px] tracking-wider">Advance Salary</h3>
                            <Icons.TrendingDown className="w-3 h-3 text-red-500" />
                        </div>
                        <table className="w-full text-xs">
                            <tbody>
                                {advanceEntries.length > 0 ? (
                                    advanceEntries.map((entry: AdvanceEntry, idx: number) => (
                                        <tr key={idx} className="border-b border-slate-100 dark:border-dark-card/80">
                                            <td className="px-3 py-1 text-slate-600 dark:text-slate-300">
                                                Adv: {entry.reason}
                                                {entry.date && (
                                                    <span className="ml-1 text-[10px] text-slate-400">
                                                        ({new Date(entry.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(entry.amount)}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr className="border-b border-slate-100 dark:border-dark-card/80">
                                        <td className="px-3 py-1 text-slate-400 italic">No Advances</td>
                                        <td className="px-3 py-1 text-right text-slate-400">—</td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="bg-red-50/50">
                                    <td className="px-3 py-1.5 font-bold text-red-700 uppercase text-[10px]">Total Advance</td>
                                    <td className="px-3 py-1.5 text-right font-black text-red-700 text-sm">-{formatCurrency(advanceDeduction)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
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

            {/* ── Page divider — visible in preview only, hidden in print ── */}
            {attachEarningsReport && (
                <div className="no-print flex items-center gap-4 w-[210mm] my-5">
                    <div className="flex-1 h-px bg-slate-900/10" />
                    <div className="flex items-center gap-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-full px-4 py-1.5 backdrop-blur-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Page 2 of 2 &nbsp;·&nbsp; A5 Landscape</span>
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    </div>
                    <div className="flex-1 h-px bg-slate-900/10" />
                </div>
            )}

            {/* PAGE 2 APPENDIX: Employment Statistics Ledger — A5 Landscape */}
            {attachEarningsReport && (
                <div
                    id="earnings-report-card"
                    className="bg-white dark:bg-dark-card w-[210mm] h-[148mm] shadow-2xl text-slate-800 dark:text-white overflow-hidden print:shadow-none print:border-none"
                    style={page2Style}
                >
                    {/* ── Header ─────────────────────────────────────────── */}
                    <div className="flex items-center gap-4 pb-3 mb-4 border-b-2 border-slate-800">
                        {/* Photo */}
                        <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-dark-hover p-0.5 shadow-sm border border-slate-200 dark:border-dark-border shrink-0">
                            <div className="w-full h-full rounded-lg overflow-hidden bg-white dark:bg-dark-card flex items-center justify-center">
                                <LazyAvatar employeeId={record.employee_id} name={record.first_name} size={56} variant="simple" className="w-full h-full" />
                            </div>
                        </div>

                        {/* Identity */}
                        <div className="flex-grow min-w-0">
                            <div className="text-[7.5px] font-black tracking-[0.18em] text-slate-400 uppercase leading-none mb-0.5">Employment Statistics Ledger</div>
                            <h2 className="text-[20px] font-black text-slate-900 dark:text-dark-text leading-tight tracking-tight truncate">
                                {record.first_name} {record.last_name}
                            </h2>
                            <div className="flex gap-3 mt-0.5">
                                {record.job_title && (
                                    <span className="text-[8.5px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">{record.job_title}</span>
                                )}
                                {record.department && (
                                    <span className="text-[8.5px] text-slate-400">· {record.department}</span>
                                )}
                            </div>
                        </div>

                        {/* Period badge */}
                        <div className="shrink-0 text-right">
                            <div className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Period</div>
                            <div className="text-[11px] font-black text-slate-700 font-mono mt-0.5">27 Oct 2025 – {paidDate}</div>
                        </div>
                    </div>

                    {/* ── Row 1: Starting Date + Worked Days ──────────────── */}
                    <div className="grid grid-cols-2 gap-2.5 mb-2.5">

                        {/* Starting Date */}
                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-4 py-2.5 flex items-center gap-4">
                            <div>
                                <div className="text-[7.5px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Starting Date</div>
                                <div className="text-[15px] font-black text-slate-800 dark:text-white leading-tight font-mono">27 October 2025</div>
                            </div>
                        </div>

                        {/* Total Worked Days */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5 flex items-center gap-4">
                            <div>
                                <div className="text-[7.5px] font-bold text-blue-500 uppercase tracking-widest leading-none mb-1">Total Worked Days</div>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-[22px] font-black text-blue-800 leading-none font-mono">{ledgerStats.totalDaysWorked}</span>
                                    <span className="text-[12px] font-bold text-blue-400 font-mono">/ {totalPossibleDays} Days</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Row 2: Earnings | Bonus | Advance ───────────────── */}
                    <div className="grid grid-cols-3 gap-2.5">

                        {/* Total Earnings */}
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5">
                            <div className="text-[7.5px] font-bold text-emerald-500 uppercase tracking-widest leading-none mb-1.5">Total Earnings</div>
                            <div className="text-[15px] font-black text-emerald-800 leading-tight font-mono">{formatCurrency(ledgerStats.totalEarnings)}</div>
                            <div className="text-[7.5px] text-emerald-400 font-semibold mt-1">Gross to date</div>
                        </div>

                        {/* Total Bonus */}
                        <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-2.5">
                            <div className="text-[7.5px] font-bold text-purple-500 uppercase tracking-widest leading-none mb-1.5">Bonus Credited</div>
                            <div className="text-[15px] font-black text-purple-800 leading-tight font-mono">+{formatCurrency(ledgerStats.totalBonus)}</div>
                            <div className="text-[7.5px] text-purple-400 font-semibold mt-1">All bonuses</div>
                        </div>

                        {/* Total Advance */}
                        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                            <div className="text-[7.5px] font-bold text-red-500 uppercase tracking-widest leading-none mb-1.5">Advance Taken</div>
                            <div className="text-[15px] font-black text-red-700 leading-tight font-mono">-{formatCurrency(ledgerStats.totalAdvance)}</div>
                            <div className="text-[7.5px] text-red-400 font-semibold mt-1">Total deducted</div>
                        </div>
                    </div>

                    {/* ── Net Earnings Banner ─────────────────────────────── */}
                    <div className="mt-3 bg-gradient-to-r from-slate-800 to-slate-900 rounded-lg px-5 py-2.5 flex items-center justify-between print:bg-slate-900">
                        <div>
                            <div className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest leading-none">Net Cumulative Earnings</div>
                            <div className="text-[9px] text-slate-500 dark:text-dark-muted mt-1">Earnings + Bonus &minus; Advance Salary</div>
                        </div>
                        <div className="text-[28px] font-black text-white tracking-tight font-mono">{formatCurrency(ledgerStats.netEarnings)}</div>
                    </div>

                    {/* ── Footer ─────────────────────────────────────────── */}
                    <div className="mt-2 text-center text-[6.5px] text-slate-400 uppercase tracking-widest leading-none border-t border-slate-100 dark:border-dark-card pt-2">
                        Official cumulative ledger &nbsp;·&nbsp; All values from approved &amp; paid records only
                    </div>
                </div>
            )}

            {/* Bottom padding spacer — screen only */}
            <div className="no-print h-10 shrink-0" />

            </div>{/* end #pages-wrapper */}

            {/* ── Sticky Command Center — right of pages ── */}
            <div className="no-print sticky top-10 flex flex-col gap-3 animate-in fade-in slide-in-from-right-4 duration-500 z-[210]">
                <div className="flex flex-col gap-3 p-3 bg-white dark:bg-dark-card/90 backdrop-blur-2xl border border-slate-200 dark:border-dark-border rounded-[24px] shadow-xl ring-1 ring-slate-900/5">

                    {/* Download PDF */}
                    <button
                        onClick={() => {
                            const originalTitle = document.title;
                            document.title = printFileName;
                            window.print();
                            setTimeout(() => { document.title = originalTitle; }, 100);
                        }}
                        className="w-12 h-12 flex items-center justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-2xl shadow-lg shadow-blue-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                        title="Download PDF"
                    >
                        <Icons.Download className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                            Download PDF
                        </span>
                    </button>

                    {/* Divider */}
                    <div className="h-px bg-slate-200 mx-1" />

                    {/* WhatsApp */}
                    <button
                        onClick={() => {
                            const text = `Hello ${record.first_name}, here is your payslip for ${periodLabel}. Net Pay: ₹${Math.round(netPay).toLocaleString()}.`;
                            window.open(`https://wa.me/${record.mobile_number || ''}?text=${encodeURIComponent(text)}`, '_blank');
                        }}
                        className="w-12 h-12 flex items-center justify-center bg-[#25D366] hover:bg-[#22c35e] active:bg-[#1da851] text-white rounded-2xl shadow-lg shadow-green-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                        title="Send WhatsApp"
                    >
                        <Icons.Whatsapp className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                            Send WhatsApp
                        </span>
                    </button>

                    {/* Divider */}
                    <div className="h-px bg-slate-200 mx-1" />

                    {/* Close */}
                    <button
                        onClick={onClose}
                        className="w-12 h-12 flex items-center justify-center bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover active:bg-slate-200 text-slate-500 dark:text-dark-muted hover:text-slate-900 rounded-2xl transition-all border border-slate-200 dark:border-dark-border hover:border-slate-300 group relative"
                        title="Close Viewer"
                    >
                        <Icons.X className="w-5 h-5" />
                        <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                            Close Viewer
                        </span>
                    </button>
                </div>

                {/* Net Pay mini badge */}
                <div className="p-2.5 bg-white dark:bg-dark-card backdrop-blur-xl border border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center gap-0.5 shadow-sm">
                    <span className="text-[8px] font-black text-slate-500 dark:text-dark-muted uppercase tracking-tighter">Net Pay</span>
                    <span className="text-[11px] font-black text-emerald-600">₹{Math.round(netPay).toLocaleString()}</span>
                </div>
            </div>

            </div>{/* end horizontal row */}

        </div>,
        document.body
    );
};
