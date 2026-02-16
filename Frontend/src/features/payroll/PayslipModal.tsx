import React from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../components/Icons';
import { DailyWorkRecord, formatDecimalAsTime } from './salary-utils';
import { getHolidayName } from './holiday-utils';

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

export const PayslipModal: React.FC<PayslipModalProps> = ({
    record,
    dailyRecords,
    periodLabel,
    onClose,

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
    const formatCurrency = (amount: number) => `₹${(Math.abs(amount) < 0.01 ? 0 : Number(amount)).toLocaleString()}`;
    const paidDate = record.payment_date
        ? new Date(record.payment_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Use the actual per day salary from employee, and calculate per hour
    // (Props already pass hourlyRate calculated in parent)
    const perHourSalary = Math.round(hourlyRate);

    // Derived Calculations
    const basicSalary = record.base_salary; // From Payroll.tsx which passes totalBasicPay
    const totalEarnings = basicSalary + otAmount + manualAdditions;
    const totalDeductions = advanceDeduction + loanDeduction + manualDeductions;
    const netPay = totalEarnings + bonusAmount - totalDeductions;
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
            if (!time) return '-';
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
        let bg = 'bg-white';
        if (isHolidayDate) bg = 'bg-emerald-50/50';
        else if (isSunday) bg = 'bg-red-50/50';
        else if (isTravel) bg = 'bg-blue-50/50'; // Travel Blue
        else if (hasOT) bg = 'bg-amber-50/50';   // OT Yellow
        else if (!hasTime && !hasDisplayTime) bg = 'bg-slate-50'; // Absent/No Data



        return (
            <tr key={i} className={`border-b border-slate-200 last:border-0 ${bg}`}>
                <td className="px-1.5 py-0.5 text-left border-r border-slate-200">
                    <span className={`font-bold font-mono text-[10px] ${isSunday || isHolidayDate ? 'text-red-600' : 'text-slate-700'}`}>
                        {new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                    </span>
                    <span className="text-[8px] text-slate-400 ml-0.5">{day.dayName?.slice(0, 3)}</span>
                </td>
                <td className="px-1 py-0.5 text-center font-mono text-[10px] text-slate-600 border-r border-slate-200">{displayStart ? formatTo12Hr(displayStart) : '-'}</td>
                <td className="px-1 py-0.5 text-center font-mono text-[10px] text-slate-600 border-r border-slate-200">{displayEnd ? formatTo12Hr(displayEnd) : '-'}</td>
                <td className="px-1 py-0.5 text-center font-mono text-[10px] text-slate-500 border-r border-slate-200">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                <td className="px-1 py-0.5 text-center font-mono text-[10px] font-bold text-slate-700 border-r border-slate-200">
                    {hasDisplayTime || hasTime ? formatDecimalAsTime(day.normalHours + day.otHours) : '-'}
                </td>
                <td className="px-1 py-0.5 text-center font-mono text-[10px] font-bold text-amber-600 border-r border-slate-200">{hasOT ? formatDecimalAsTime(day.otHours) : '-'}</td>
                <td className="px-1 py-0.5 text-right font-mono text-[10px] font-bold text-slate-700">
                    {(hasDisplayTime || hasTime) ? `₹${Math.round(day.dailyEarnings).toLocaleString()}` : '-'}
                </td>
            </tr >
        );
    };

    return createPortal(
        <div id="payslip-print-area" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto py-8 print:p-0 print:bg-white print:static print:block">
            <style>
                {`@media print { 
                    @page { size: A4 portrait; margin: 0; } 
                    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; background: white; }
                    body * { visibility: hidden; }
                    #payslip-print-area, #payslip-print-area * { visibility: visible; }
                    #payslip-print-area { position: absolute; left: 0; top: 0; width: 100%; height: auto; background: white; padding: 0; margin: 0; overflow: visible; display: block; }
                    .no-print { display: none !important; }
                    #payslip-card { box-shadow: none !important; border: none !important; width: 210mm !important; min-height: 297mm !important; max-height: 297mm !important; padding: 8mm !important; margin: 0 auto !important; transform: none !important; overflow: hidden !important; }
                }`}
            </style>

            <div id="payslip-card" className="bg-white w-[210mm] shadow-2xl relative text-slate-800 flex flex-col p-[8mm]">

                {/* TOOLBAR (No Print) */}
                <div className="absolute top-0 right-[-60px] flex flex-col gap-2 no-print">
                    <button onClick={onClose} className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full backdrop-blur-md transition-all">
                        <Icons.X className="w-5 h-5" />
                    </button>
                    <button onClick={() => window.print()} className="p-2 bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg transition-all">
                        <Icons.Download className="w-5 h-5" />
                    </button>
                </div>

                {/* 1. HEADER section */}
                <header className="flex justify-between items-start border-b-2 border-slate-800 pb-2 mb-3">
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">2 Week Payslip</h1>
                        <p className="text-sm font-bold text-slate-500 mt-1 uppercase tracking-wider">{periodLabel}</p>
                        <div className="mt-1 text-[10px] text-slate-400 font-medium">Generated on {paidDate}</div>
                    </div>
                    <div className="text-right flex flex-col items-end">
                        {/* Employee Details in Header */}
                        <div className="text-xl font-black text-slate-900">{record.first_name} {record.last_name}</div>
                        <div className="flex gap-4 text-xs font-bold text-slate-600 mt-1 uppercase tracking-wide">
                            <span><span className="text-slate-400">Rate:</span> ₹{perDaySalary?.toLocaleString()}/Day</span>
                            <span>₹{perHourSalary.toLocaleString()}/Hr</span>
                        </div>
                        <div className="text-xs font-medium text-slate-500 mt-1">
                            <b className="text-slate-900">{presentDays}</b> / {totalDays} Days Present
                            {otHours > 0 && <span className="ml-2 text-amber-600 font-bold">• {formatDecimalAsTime(otHours)} Hrs OT</span>}
                        </div>
                    </div>
                </header>



                {/* 2. ATTENDANCE DETAIL — Compact bordered tables */}
                <div className="mb-3 flex-grow flex flex-col gap-2">

                    {/* Week 1 */}
                    <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/30">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <span className="bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-black shadow-sm">Week {week1Num}</span>
                        </div>
                        <table className="w-full text-[10px] border-collapse border border-slate-200 rounded-lg overflow-hidden bg-white">
                            <thead>
                                <tr className="bg-slate-50 text-slate-500">
                                    <th className="px-2 py-1 text-left text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[110px]">Date</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[65px]">In</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[65px]">Out</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200">Brk</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200">Hrs</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200">OT</th>
                                    <th className="px-1 py-1 text-right text-xs font-bold uppercase tracking-wider border-b border-slate-200">Pay</th>
                                </tr>
                            </thead>
                            <tbody>{week1.map(renderRow)}</tbody>
                        </table>
                    </div>

                    {/* Week 2 */}
                    <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/30">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <span className="bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-black shadow-sm">Week {week2Num}</span>
                        </div>
                        <table className="w-full text-[10px] border-collapse border border-slate-200 rounded-lg overflow-hidden bg-white">
                            <thead>
                                <tr className="bg-slate-50 text-slate-500">
                                    <th className="px-2 py-1 text-left text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[110px]">Date</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[65px]">In</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[65px]">Out</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200">Brk</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider border-b border-r border-slate-200">Hrs</th>
                                    <th className="px-1 py-1 text-center text-xs font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200">OT</th>
                                    <th className="px-1 py-1 text-right text-xs font-bold uppercase tracking-wider border-b border-slate-200">Pay</th>
                                </tr>
                            </thead>
                            <tbody>{week2.map(renderRow)}</tbody>
                        </table>
                    </div>
                </div>

                {/* ═══════════════════════════════════════════════════════════ */}
                {/* 3. FINANCIAL SUMMARY — Redesigned Layout                     */}
                {/* ═══════════════════════════════════════════════════════════ */}

                {/* Row 1: Compact info strip — OT | Loan | Bonus */}
                {(otHours > 0 || loanDeduction > 0 || bonusAmount > 0) && (
                    <div className="flex gap-2 mb-2">
                        {otHours > 0 && (
                            <div className="flex-1 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-lg px-3 py-1.5">
                                <div className="flex items-center gap-1 mb-0.5">
                                    <Icons.Clock className="w-3 h-3 text-amber-500" />
                                    <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider">Overtime</span>
                                </div>
                                <div className="flex justify-between items-baseline">
                                    <span className="text-[10px] text-slate-500">{formatDecimalAsTime(otHours)}h × ₹{Math.round(hourlyRate).toLocaleString()}</span>
                                    <span className="text-xs font-black text-amber-800">{formatCurrency(otAmount)}</span>
                                </div>
                            </div>
                        )}
                        {loanDeduction > 0 && (
                            <div className="flex-1 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-lg px-3 py-1.5">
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
                                    <div className="flex justify-between text-slate-600">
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
                            <div className="flex-1 bg-gradient-to-r from-purple-50 to-fuchsia-50 border border-purple-200/80 rounded-lg px-3 py-1.5">
                                <div className="flex items-center gap-1 mb-0.5">
                                    <Icons.Star className="w-3 h-3 text-purple-500" />
                                    <span className="text-[9px] font-bold text-purple-700 uppercase tracking-wider">Bonus</span>
                                </div>
                                <div className="flex justify-between items-baseline">
                                    <span className="text-[10px] text-slate-500">{bonusDays} Days Present</span>
                                    <span className="text-xs font-black text-purple-800">{formatCurrency(bonusAmount)}</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-3 mb-2">
                    {/* EARNINGS */}
                    <div className="border border-emerald-200/80 rounded-lg overflow-hidden">
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-3 py-1 border-b border-emerald-100 flex justify-between items-center">
                            <h3 className="font-bold text-emerald-800 uppercase text-[10px] tracking-wider">Earnings</h3>
                            <Icons.TrendingUp className="w-3 h-3 text-emerald-500" />
                        </div>
                        <table className="w-full text-xs">
                            <tbody>
                                {/* Positive items */}
                                <tr className="border-b border-slate-100/80">
                                    <td className="px-3 py-1 text-slate-600">Basic Pay</td>
                                    <td className="px-3 py-1 text-right font-bold text-slate-800">{formatCurrency(basicSalary)}</td>
                                </tr>
                                {otAmount > 0 && (
                                    <tr className="border-b border-slate-100/80 bg-amber-50/30">
                                        <td className="px-3 py-1 text-slate-600">Overtime Pay</td>
                                        <td className="px-3 py-1 text-right font-bold text-amber-700">{formatCurrency(otAmount)}</td>
                                    </tr>
                                )}
                                {manualAdditions > 0 && (
                                    <tr className="border-b border-slate-100/80">
                                        <td className="px-3 py-1 text-slate-600">{manualReason || 'Adjustment'}</td>
                                        <td className="px-3 py-1 text-right font-bold text-emerald-600">{formatCurrency(manualAdditions)}</td>
                                    </tr>
                                )}

                                {/* Negative items */}
                                {loanDeduction > 0 && (
                                    <tr className="border-b border-slate-100/80 bg-blue-50/20">
                                        <td className="px-3 py-1 text-slate-600">Loan Deduction</td>
                                        <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(loanDeduction)}</td>
                                    </tr>
                                )}
                                {(advanceDeduction > 0 || advanceEntries.length > 0) && (
                                    <tr className="border-b border-slate-100/80 bg-red-50/20">
                                        <td className="px-3 py-1 text-slate-600">Total Advance</td>
                                        <td className="px-3 py-1 text-right font-bold text-red-600">-{formatCurrency(advanceDeduction)}</td>
                                    </tr>
                                )}
                                {manualDeductions > 0 && (
                                    <tr className="border-b border-slate-100/80 bg-red-50/20">
                                        <td className="px-3 py-1 text-slate-600">{manualReason || 'Deduction'}</td>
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
                                    advanceEntries.map((entry, idx) => (
                                        <tr key={idx} className="border-b border-slate-100/80">
                                            <td className="px-3 py-1 text-slate-600">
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
                                    <tr className="border-b border-slate-100/80">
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
                <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white rounded-lg px-4 py-3 flex justify-between items-center shadow-lg print:bg-slate-900 print:text-white print-color-adjust-exact">
                    <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Net Payable Amount</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                            Earnings{bonusAmount > 0 ? ' + Bonus' : ''} − Deductions
                        </div>
                    </div>
                    <div className="text-2xl font-black tracking-tight text-emerald-400">
                        {formatCurrency(netPay)}
                    </div>
                </div>

                {/* 7. Footer */}


            </div>
        </div>,
        document.body
    );
};
