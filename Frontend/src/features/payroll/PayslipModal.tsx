import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { DailyWorkRecord, formatDecimalAsTime } from './salary-utils';
import { getHolidayName } from './holiday-utils';
import { getEmployeePayslipsHistory } from './payroll.service';
import {
    ResponsiveContainer,
    ComposedChart,
    Area,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from 'recharts';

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

        const start = new Date('2025-10-27');
        const end = record.period_end ? new Date(record.period_end) : new Date();
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        // ONLY aggregate PAID or APPROVED records to protect financial accuracy
        const approvedPayslips = history.filter(p => {
            if (p.status !== 'PAID' && p.status !== 'APPROVED') return false;
            
            const pStart = p.payroll_period_id?.start_date ? new Date(p.payroll_period_id.start_date) : null;
            const pEnd = p.payroll_period_id?.end_date ? new Date(p.payroll_period_id.end_date) : null;
            
            if (!pStart || !pEnd) return false;
            
            return pStart <= end;
        });

        approvedPayslips.forEach(p => {
            let periodWorkedDays = 0;
            let periodAdvance = 0;

            if (p.timesheet && Array.isArray(p.timesheet)) {
                p.timesheet.forEach((day: any) => {
                    if (!day.date) return;
                    const dayDate = new Date(day.date);
                    if (dayDate >= start && dayDate <= end) {
                        const isPresent = !!((day.startTime && day.startTime.trim() !== '') || 
                                           (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                                           (day.otStartTime && day.otStartTime.trim() !== ''));
                        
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
            totalBonus += periodWorkedDays * 35;
        });

        const netEarnings = totalEarnings - totalAdvance;

        return {
            totalDaysWorked,
            totalEarnings,
            totalBonus,
            totalAdvance,
            netEarnings,
            sundayOverrideCount
        };
    }, [history, record.period_end]);

    const totalPossibleDays = useMemo(() => {
        return calculatePossibleWorkingDays('2025-10-27', record.period_end || new Date().toISOString());
    }, [record.period_end]);

    const chartData = useMemo(() => {
        const start = new Date('2025-10-27');
        const end = record.period_end ? new Date(record.period_end) : new Date();
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        const sortedPayslips = history
            .filter(p => {
                if (p.status !== 'PAID' && p.status !== 'APPROVED') return false;
                const pEnd = p.payroll_period_id?.end_date ? new Date(p.payroll_period_id.end_date) : null;
                return pEnd && pEnd <= end;
            })
            .sort((a, b) => {
                const dateA = new Date(a.payroll_period_id?.end_date || 0);
                const dateB = new Date(b.payroll_period_id?.end_date || 0);
                return dateA.getTime() - dateB.getTime();
            });

        let cumulativeEarnings = 0;
        let cumulativeBonus = 0;
        let cumulativeDaysWorked = 0;

        const dataPoints = sortedPayslips.map(p => {
            let periodWorkedDays = 0;

            if (p.timesheet && Array.isArray(p.timesheet)) {
                p.timesheet.forEach((day: any) => {
                    if (!day.date) return;
                    const dayDate = new Date(day.date);
                    if (dayDate >= start && dayDate <= end) {
                        const isPresent = !!((day.startTime && day.startTime.trim() !== '') || 
                                           (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                                           (day.otStartTime && day.otStartTime.trim() !== ''));
                        
                        const isSunday = dayDate.getDay() === 0;
                        if (isPresent) {
                            periodWorkedDays++;
                        }
                    }
                });
            }

            const loanEmi = Number(p.loan_emi_amount || 0);
            const deductions = Number(p.total_deductions || 0);
            const net = Number(p.net_pay || 0);
            const periodGross = net + deductions + loanEmi;

            cumulativeEarnings += periodGross;
            cumulativeDaysWorked += periodWorkedDays;
            cumulativeBonus += periodWorkedDays * 35;

            const periodEnd = p.payroll_period_id?.end_date 
                ? new Date(p.payroll_period_id.end_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) 
                : '';

            return {
                name: periodEnd,
                "Earnings (₹)": Math.round(cumulativeEarnings),
                "Bonus (₹)": Math.round(cumulativeBonus),
                "Attendance (Days)": periodWorkedDays
            };
        });

        if (dataPoints.length === 0) {
            dataPoints.push({
                name: new Date(record.period_end || new Date()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
                "Earnings (₹)": Math.round(ledgerStats.totalEarnings),
                "Bonus (₹)": Math.round(ledgerStats.totalBonus),
                "Attendance (Days)": presentDays
            });
        }

        return dataPoints;
    }, [history, record.period_end, ledgerStats, presentDays]);

    const formatCurrency = (amount: number) => `₹${(Math.abs(amount) < 0.01 ? 0 : Number(amount)).toLocaleString()}`;
    const paidDate = record.payment_date
        ? new Date(record.payment_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Use the actual per day salary from employee, and calculate per hour
    // (Props already pass hourlyRate calculated in parent)
    const perHourSalary = Math.round(hourlyRate);

    // Compute filename for download
    const indexStr = String(employeeIndex).padStart(2, '0');
    // Format periodLabel "April 2026 • Week 18 - 19" to "April 2026 - Week 18-19"
    const formattedPeriod = periodLabel.replace(' • ', ' - ').replace(/Week (\d+)\s*-\s*(\d+)/, 'Week $1-$2');
    const printFileName = `${indexStr} - ${record.first_name} ${record.last_name} - ${formattedPeriod}`;

    // Derived Calculations
    const basicSalary = record.base_salary; // From Payroll.tsx which passes totalBasicPay
    const totalEarnings = basicSalary + otAmount + manualAdditions;
    const totalDeductions = advanceDeduction + loanDeduction + manualDeductions;
    const netPay = totalEarnings - totalDeductions;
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
        let bg = 'bg-white';
        if (isHolidayDate) bg = 'bg-emerald-50/50';
        else if (isSunday) bg = 'bg-red-50/40';
        else if (isTravel) bg = 'bg-blue-50/50';
        else if (hasOT) bg = 'bg-amber-50/50';
        else if (!hasTime && !hasDisplayTime) bg = 'bg-slate-50/50';

        return (
            <tr key={i} className={`border-b border-slate-200 last:border-0 ${bg}`}>
                {/* DATE */}
                <td className="px-2 py-1 text-left border-r border-slate-200 align-top">
                    <span className={`font-bold font-mono text-xs ${isSunday || isHolidayDate ? 'text-red-600' : 'text-slate-700'}`}>
                        {new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, {day.dayName?.slice(0, 3)}
                    </span>
                </td>
                {/* IN */}
                <td className="px-2 py-1 text-center font-mono text-xs border-r border-slate-200 align-top">
                    {(() => {
                        const times = [];
                        if (day.startTime && day.endTime) times.push({ start: day.startTime, end: day.endTime, type: 'reg' });
                        if (day.travelStartTime && day.travelEndTime) times.push({ start: day.travelStartTime, end: day.travelEndTime, type: 'travel' });
                        if (day.otStartTime && day.otEndTime) times.push({ start: day.otStartTime, end: day.otEndTime, type: 'ot' });

                        if (times.length === 0) return <span className="text-slate-400">–</span>;

                        return (
                            <div className="flex flex-col gap-0.5">
                                {times.map((t, idx) => (
                                    <div key={idx} className={`${t.type === 'travel' ? 'text-blue-600' : t.type === 'ot' ? 'text-amber-600' : 'text-slate-600'}`}>
                                        {formatTo12Hr(t.start)}
                                    </div>
                                ))}
                            </div>
                        );
                    })()}
                </td>
                {/* OUT */}
                <td className="px-2 py-1.5 text-center font-mono text-xs border-r border-slate-200 align-top">
                    {(() => {
                        const times = [];
                        if (day.startTime && day.endTime) times.push({ start: day.startTime, end: day.endTime, type: 'reg' });
                        if (day.travelStartTime && day.travelEndTime) times.push({ start: day.travelStartTime, end: day.travelEndTime, type: 'travel' });
                        if (day.otStartTime && day.otEndTime) times.push({ start: day.otStartTime, end: day.otEndTime, type: 'ot' });

                        if (times.length === 0) return <span className="text-slate-400">–</span>;

                        return (
                            <div className="flex flex-col gap-0.5">
                                {times.map((t, idx) => (
                                    <div key={idx} className={`${t.type === 'travel' ? 'text-blue-600' : t.type === 'ot' ? 'text-amber-600' : 'text-slate-600'}`}>
                                        {formatTo12Hr(t.end)}
                                    </div>
                                ))}
                            </div>
                        );
                    })()}
                </td>
                {/* BRK */}
                <td className="px-2 py-1 text-center font-mono text-xs text-slate-500 border-r border-slate-200 align-top pt-1">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '–'}</td>
                {/* HRS */}
                <td className="px-2 py-1 text-center font-mono text-xs font-bold text-slate-700 border-r border-slate-200 align-top pt-1">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? formatDecimalAsTime(day.normalHours + day.otHours) : '–'}
                </td>
                {/* OT */}
                <td className="px-2 py-1 text-center font-mono text-xs font-bold text-amber-600 border-r border-slate-200 align-top pt-1">{hasOT ? formatDecimalAsTime(day.otHours) : <span className="text-amber-400">–</span>}</td>
                {/* PAY */}
                <td className="px-2 py-1 text-right font-mono text-xs font-bold text-slate-700 align-top pt-1">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? `₹${Math.round(day.dailyEarnings).toLocaleString()}` : '–'}
                </td>
            </tr>

        );
    };

    return createPortal(
        <div id="payslip-print-area" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-[200] overflow-y-auto py-8 print:p-0 print:bg-white print:static print:block">
            <style>
                {`@media print { 
                    @page { size: A4 portrait; margin: 0; } 
                    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; background: white; }
                    body * { visibility: hidden; }
                    #payslip-print-area, #payslip-print-area * { visibility: visible; }
                    #payslip-print-area { position: absolute; left: 0; top: 0; width: 100%; height: auto; background: white; padding: 0; margin: 0; overflow: visible; display: block; }
                    .no-print { display: none !important; }
                    #payslip-card { box-shadow: none !important; border: none !important; width: 210mm !important; min-height: 297mm !important; max-height: 297mm !important; padding: 10mm !important; margin: 0 auto !important; transform: none !important; overflow: hidden !important; page-break-after: always !important; }
                    #earnings-report-card { box-shadow: none !important; border: none !important; width: 297mm !important; height: 210mm !important; min-height: 210mm !important; max-height: 210mm !important; padding: 8mm !important; margin: 0 auto !important; transform: none !important; overflow: hidden !important; page-break-before: always !important; box-sizing: border-box !important; }
                }`}
            </style>

            <div id="payslip-card" className="bg-white w-[210mm] h-[297mm] shadow-2xl relative text-slate-800 flex flex-col p-[10mm] overflow-hidden leading-tight">

                {/* SIDE COMMAND CENTER (Fixed Right) */}
                <div className="fixed right-8 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-[210] no-print animate-in fade-in slide-in-from-right-8 duration-500">
                    <div className="flex flex-col gap-3 p-3 bg-[#0f172a]/60 backdrop-blur-2xl border border-white/10 rounded-[24px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] ring-1 ring-white/5">
                        
                        {/* Download Section */}
                        <div className="flex flex-col gap-2 pb-3 border-b border-white/10">
                            <button
                                onClick={() => {
                                    const originalTitle = document.title;
                                    document.title = printFileName;
                                    window.print();
                                    setTimeout(() => {
                                        document.title = originalTitle;
                                    }, 100);
                                }}
                                className="w-14 h-14 flex items-center justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-2xl shadow-lg shadow-blue-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                                title="Download PDF"
                            >
                                <Icons.Download className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                <span className="absolute right-full mr-4 px-3 py-1.5 bg-[#1e293b] text-white text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-white/10 shadow-xl">
                                    Download PDF
                                </span>
                            </button>
                        </div>

                        {/* WhatsApp Section */}
                        <div className="flex flex-col gap-2 pb-3 border-b border-white/10">
                            <button
                                onClick={() => {
                                    const text = `Hello ${record.first_name}, here is your payslip for ${periodLabel}. Net Pay: ₹${Math.round(netPay).toLocaleString()}.`;
                                    window.open(`https://wa.me/${record.mobile_number || ''}?text=${encodeURIComponent(text)}`, '_blank');
                                }}
                                className="w-14 h-14 flex items-center justify-center bg-[#25D366] hover:bg-[#22c35e] active:bg-[#1da851] text-white rounded-2xl shadow-lg shadow-green-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                                title="Send WhatsApp"
                            >
                                <Icons.Whatsapp className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                <span className="absolute right-full mr-4 px-3 py-1.5 bg-[#1e293b] text-white text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-white/10 shadow-xl">
                                    Send WhatsApp
                                </span>
                            </button>
                        </div>

                        {/* Close Section */}
                        <button
                            onClick={onClose}
                            className="w-14 h-14 flex items-center justify-center bg-white/5 hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-white rounded-2xl transition-all border border-white/5 hover:border-white/10 group relative"
                            title="Close Viewer"
                        >
                            <Icons.X className="w-6 h-6" />
                            <span className="absolute right-full mr-4 px-3 py-1.5 bg-[#1e293b] text-white text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-white/10 shadow-xl">
                                Close Viewer
                            </span>
                        </button>
                    </div>

                    {/* Quick Stats Overlay (Optional/Contextual) */}
                    <div className="p-3 bg-[#0f172a]/40 backdrop-blur-xl border border-white/10 rounded-2xl flex flex-col items-center gap-1">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-tighter">Net Pay</span>
                        <span className="text-xs font-black text-emerald-400">₹{Math.round(netPay).toLocaleString()}</span>
                    </div>
                </div>

                {/* 1. HEADER section */}
                {/* 1. HEADER section */}
                <div className="flex justify-between items-center border-b-2 border-slate-800 pb-2 mb-2">
                    <div>
                        <h1 className="text-4xl font-black tracking-tighter text-slate-900 uppercase leading-none mb-1">2 Week Payslip</h1>
                        <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">{periodLabel}</p>
                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">Generated on {paidDate}</div>
                    </div>
                    <div className="flex items-center gap-5">
                        <div className="text-right flex flex-col items-end">
                            {/* Employee Details in Header */}
                            <div className="text-2xl font-black text-slate-900 leading-none mb-1">{record.first_name} {record.last_name}</div>
                            <div className="flex gap-3 text-xs font-bold text-slate-600 uppercase tracking-wide">
                                <span><span className="text-slate-400">Rate:</span> ₹{perDaySalary?.toLocaleString()}/Day</span>
                                <span className="text-slate-300">•</span>
                                <span>₹{perHourSalary.toLocaleString()}/Hr</span>
                            </div>
                            <div className="text-xs font-medium text-slate-500 mt-1">
                                <b className="text-slate-900">{presentDays}</b> / {totalDays} Days Present
                                {otHours > 0 && <span className="ml-2 text-amber-600 font-bold">• {formatDecimalAsTime(otHours)} Hrs OT</span>}
                            </div>
                        </div>

                        <div className="w-24 h-24 rounded-2xl bg-slate-100 p-0.5 shadow-sm border border-slate-200">
                            <div className="w-full h-full rounded-xl overflow-hidden bg-white flex items-center justify-center">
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
                    < div className="flex-1 border border-slate-200 rounded-lg px-2 pt-1.5 pb-0.5 bg-slate-50/30 flex flex-col" >
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                            <span className="bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-black shadow-sm text-[10px]">Week {week1Num}</span>
                        </div>
                        <table className="w-full text-xs border-collapse border border-slate-200 rounded-lg overflow-hidden bg-white flex-1 table-fixed">
                            <thead>
                                <tr className="bg-slate-100 text-slate-500">
                                    <th className="px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[18%]">Date</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[14%]">In</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[14%]">Out</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[10%]">Brk</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[12%]">Hrs</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200 w-[12%]">OT</th>
                                    <th className="px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 w-[14%]">Pay</th>
                                </tr>
                            </thead>
                            <tbody>{week1.map(renderRow)}</tbody>
                        </table>
                    </div >

                    {/* Week 2 */}
                    < div className="flex-1 border border-slate-200 rounded-lg px-2 pt-1.5 pb-0.5 bg-slate-50/30 flex flex-col" >
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                            <span className="bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-black shadow-sm text-[10px]">Week {week2Num}</span>
                        </div>
                        <table className="w-full text-xs border-collapse border border-slate-200 rounded-lg overflow-hidden bg-white flex-1 table-fixed">
                            <thead>
                                <tr className="bg-slate-100 text-slate-500">
                                    <th className="px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[18%]">Date</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[14%]">In</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[14%]">Out</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[10%]">Brk</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 w-[12%]">Hrs</th>
                                    <th className="px-2 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200 w-[12%]">OT</th>
                                    <th className="px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 w-[14%]">Pay</th>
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
                                    advanceEntries.map((entry: AdvanceEntry, idx: number) => (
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
                <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white rounded-lg px-3 py-2 flex justify-between items-center shadow-lg print:bg-slate-900 print:text-white print-color-adjust-exact">
                    <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Net Payable Amount</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                            Earnings: {formatCurrency(totalEarnings)} &nbsp;|&nbsp; Deductions: -{formatCurrency(totalDeductions)}
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-3xl font-black tracking-tighter">{formatCurrency(netPay)}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{presentDays} Days Worked</div>
                    </div>
                </div>

            </div>

            {/* PAGE 2 APPENDIX: Employee Earnings Report Ledger */}
            {attachEarningsReport && (
                <div id="earnings-report-card" className="bg-white w-[297mm] h-[210mm] shadow-2xl relative text-slate-800 flex flex-col p-[8mm] overflow-hidden leading-tight mt-8 print:mt-0 print:shadow-none print:border-none print:transform-none animate-fade-in">
                    
                    <div className="grid grid-cols-[1.1fr_1.9fr] gap-6 flex-grow overflow-hidden">
                        {/* Left Column: Header & Key Summary Statistics */}
                        <div className="flex flex-col gap-4 overflow-hidden">
                            {/* Header Section */}
                            <div className="flex items-center gap-4 border-b pb-3 border-slate-200">
                                <div className="w-24 h-24 rounded-2xl bg-slate-100 p-0.5 shadow-sm border border-slate-200 shrink-0">
                                    <div className="w-full h-full rounded-xl overflow-hidden bg-white flex items-center justify-center">
                                        <LazyAvatar employeeId={record.employee_id} name={record.first_name} size={96} variant="simple" className="w-full h-full" />
                                    </div>
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] font-black tracking-widest text-slate-400 uppercase leading-none">Employment statistics ledger</span>
                                    <h2 className="text-3xl font-black text-slate-900 leading-tight tracking-tight truncate mt-0.5">{record.first_name} {record.last_name}</h2>
                                    {record.job_title && (
                                        <div className="text-[10px] font-bold text-slate-550 uppercase tracking-wider mt-0.5">{record.job_title}</div>
                                    )}
                                    {record.department && (
                                        <div className="text-[9px] text-slate-400 font-semibold mt-0.5">Dept: {record.department}</div>
                                    )}
                                </div>
                            </div>

                            {/* Summary Table Section */}
                            <div className="border border-slate-200 rounded-xl overflow-hidden flex-grow flex flex-col justify-between bg-slate-50/10">
                                <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 font-black text-slate-800 text-[10px] uppercase tracking-wider">
                                    Summary Section
                                </div>
                                <table className="w-full text-xs text-left border-collapse flex-grow">
                                    <tbody className="divide-y divide-slate-150">
                                        <tr>
                                            <td className="px-3 py-2 text-slate-500 font-medium">Starting Date</td>
                                            <td className="px-3 py-2 text-right font-bold text-slate-800">27 October 2025</td>
                                        </tr>
                                        <tr>
                                            <td className="px-3 py-2 text-slate-500 font-medium">Total Worked Days</td>
                                            <td className="px-3 py-2 text-right font-bold text-slate-800">{ledgerStats.totalDaysWorked} / {totalPossibleDays} Days</td>
                                        </tr>
                                        <tr>
                                            <td className="px-3 py-2 text-slate-500 font-medium">Total Earnings</td>
                                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-800">{formatCurrency(ledgerStats.totalEarnings)}</td>
                                        </tr>
                                        <tr>
                                            <td className="px-3 py-2 text-slate-500 font-medium">Total Bonus Credited</td>
                                            <td className="px-3 py-2 text-right font-mono font-bold text-purple-700">+{formatCurrency(ledgerStats.totalBonus)}</td>
                                        </tr>
                                        <tr>
                                            <td className="px-3 py-2 text-slate-500 font-medium">Total Advance Salary Taken</td>
                                            <td className="px-3 py-2 text-right font-mono font-bold text-red-600">-{formatCurrency(ledgerStats.totalAdvance)}</td>
                                        </tr>
                                        <tr className="bg-emerald-50/50">
                                            <td className="px-3 py-2 font-bold text-emerald-800 uppercase text-[9px] tracking-wider">Net Cumulative Earnings</td>
                                            <td className="px-3 py-2 text-right font-mono font-black text-emerald-800 text-sm">{formatCurrency(ledgerStats.netEarnings)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Right Column: Compact Multi-Trend Graph */}
                        <div className="border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between bg-white shadow-sm overflow-hidden h-full">
                            <div className="flex justify-between items-center mb-2 pb-1.5 border-b border-slate-100 shrink-0">
                                <span className="text-[10px] font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                                    <Icons.TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                                    Employment Trends & Analytics
                                </span>
                                <span className="text-[8px] text-slate-400 font-mono">
                                    27 OCT 2025 — {paidDate}
                                </span>
                            </div>
                            
                            <div className="flex-grow w-full min-h-0 relative">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={chartData} margin={{ top: 10, right: -5, left: -25, bottom: -5 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                        <XAxis dataKey="name" tick={{ fontSize: 8, fill: '#64748b' }} stroke="#cbd5e1" />
                                        <YAxis yAxisId="left" tick={{ fontSize: 8, fill: '#64748b' }} stroke="#cbd5e1" />
                                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 8, fill: '#64748b' }} stroke="#cbd5e1" />
                                        <Tooltip 
                                            contentStyle={{ fontSize: 9, borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} 
                                            labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                                        />
                                        <Legend wrapperStyle={{ fontSize: 8, paddingTop: 2 }} />
                                        <Area yAxisId="left" type="monotone" dataKey="Earnings (₹)" fill="url(#colorEarnings)" stroke="#10b981" strokeWidth={1.5} name="Earnings" />
                                        <Line yAxisId="left" type="monotone" dataKey="Bonus (₹)" stroke="#8b5cf6" strokeWidth={1.5} dot={{ r: 2 }} name="Bonus Growth" />
                                        <Line yAxisId="right" type="monotone" dataKey="Attendance (Days)" stroke="#3b82f6" strokeWidth={1.5} dot={{ r: 2 }} name="Attendance (Days)" />
                                        
                                        <defs>
                                            <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0.01}/>
                                            </linearGradient>
                                        </defs>
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Disclaimer Footer (No Signatures) */}
                    <div className="text-center text-[8px] text-slate-400 mt-2.5 uppercase tracking-widest leading-none border-t border-slate-100 pt-2 shrink-0">
                        This document serves as an official cumulative ledger appendix to the generated payslip. All values derived from approved and paid ledger records.
                    </div>
                </div>
            )}

        </div>,
        document.body
    );
};
