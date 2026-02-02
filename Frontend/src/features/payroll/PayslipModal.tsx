import React from 'react';
import { Icons } from '../../components/Icons';
import { DailyWorkRecord } from './salary-utils';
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
    base_salary: number;
    total_additions: number;
    total_deductions: number;
    net_pay: number;
    status: 'PAID' | 'DRAFT';
    payment_date?: string;
    profile_picture?: string;
    mobile_number?: string;
    carry_forward_balance?: number;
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
    // loanDeduction: number; // REMOVED
    // loanBalance: number;    // REMOVED
    hourlyRate: number;
    otHours: number;
    otAmount: number;
    advanceEntries?: AdvanceEntry[];
    loanDeduction?: number;
    perDaySalary?: number;
    bonusDays?: number;
    bonusAmount?: number;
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
    perDaySalary,
    bonusDays = 0,
    bonusAmount = 0
}) => {
    const formatCurrency = (amount: number) => `₹${(Math.abs(amount) < 0.01 ? 0 : Number(amount)).toLocaleString()}`;
    const paidDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Use the actual per day salary from employee, and calculate per hour
    const perHourSalary = Math.round(hourlyRate);

    // Calculations
    const basicSalary = record.base_salary;
    const totalDeductions = advanceDeduction + loanDeduction;
    const netPay = basicSalary + otAmount - totalDeductions;
    const totalDays = dailyRecords.length;

    // Split into Week 1 and Week 2
    const week1 = dailyRecords.slice(0, 7);
    const week2 = dailyRecords.slice(7, 14);

    // WhatsApp share
    const handleWhatsAppShare = () => {
        let phone = '';
        if (record.mobile_number) {
            // Remove non-numeric
            let clean = record.mobile_number.replace(/\D/g, '');
            // If 10 digits, assume India +91
            if (clean.length === 10) clean = '91' + clean;
            phone = clean;
        }

        const text = `*PAYSLIP - ${record.first_name} ${record.last_name}*%0A%0A📅 Period: ${periodLabel}%0A💰 Basic: ${formatCurrency(basicSalary)}%0A⏰ OT: ${formatCurrency(otAmount)}%0A➖ Deductions: ${formatCurrency(totalDeductions)}%0A%0A✅ *Net Pay: ${formatCurrency(netPay)}*`;

        window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
    };



    // Render attendance row
    const renderRow = (day: DailyWorkRecord, i: number) => {
        const hasTime = day.startTime && day.endTime;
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

        let bg = 'bg-white';
        if (isHolidayDate) bg = 'bg-emerald-50';
        else if (isSunday) bg = 'bg-red-50';
        else if (!hasTime) bg = 'bg-slate-50';
        else if (hasOT) bg = 'bg-amber-50';
        else if (isTravel) bg = 'bg-blue-50';

        return (
            <tr key={i} className={bg}>
                <td className="px-2 py-1.5 border border-slate-300 text-xs">
                    <div className="flex flex-col justify-center h-full">
                        <div className="flex items-center gap-1">
                            {hasOT && <Icons.Moon className="w-3 h-3 text-amber-500" />}
                            {isTravel && <Icons.Plane className="w-3 h-3 text-blue-500" />}
                            <span className={`font-bold ${isSunday || isHolidayDate ? 'text-red-600' : 'text-slate-800'}`}>{day.dayName}</span>
                            <span className="text-slate-600 font-medium">{new Date(day.date).getDate()}</span>
                        </div>
                        {holidayName && <div className="text-[9px] text-emerald-600 font-bold leading-tight">{holidayName}</div>}
                    </div>
                </td>
                <td className="px-2 py-1.5 text-center border border-slate-300 font-mono text-xs text-slate-800">{day.startTime ? formatTo12Hr(day.startTime) : '-'}</td>
                <td className="px-2 py-1.5 text-center border border-slate-300 font-mono text-xs text-slate-800">{day.endTime ? formatTo12Hr(day.endTime) : '-'}</td>
                <td className="px-2 py-1.5 text-center border border-slate-300 text-xs text-slate-700">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                <td className="px-2 py-1.5 text-center border border-slate-300 font-bold text-xs text-slate-800">{hasTime ? day.normalHours.toFixed(1) : '-'}</td>
                <td className="px-2 py-1.5 text-center border border-slate-300 font-bold text-xs text-amber-600">{hasOT ? day.otHours.toFixed(1) : '-'}</td>
                <td className="px-2 py-1.5 text-right border border-slate-300 font-bold text-xs text-slate-800">{hasTime ? formatCurrency(day.dailyEarnings) : '-'}</td>
            </tr>
        );
    };

    return (
        <div id="payslip-print-area" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto py-4">
            <style>
                {`@media print { 
                    @page { size: A4 portrait; margin: 10mm; } 
                    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; margin: 0; padding: 0; }
                    body * { visibility: hidden; }
                    #payslip-print-area, #payslip-print-area * { visibility: visible; }
                    #payslip-print-area { position: absolute; left: 0; top: 0; width: 100%; background: white; padding: 0; display: block; }
                    .no-print { display: none !important; }
                    #payslip-document { box-shadow: none !important; margin: 0 !important; width: 100% !important; max-width: 100% !important; min-height: auto !important; }
                }`}
            </style>

            <div id="payslip-document" className="bg-white w-full max-w-[800px] shadow-2xl relative text-xs">

                {/* TOP BAR */}
                <div className="bg-slate-900 text-white px-5 py-3 flex justify-between items-center">
                    <div>
                        <h1 className="text-lg font-black">2 Week Payslip</h1>
                        <p className="text-slate-400 text-xs">{periodLabel}</p>
                        <p className="text-slate-300 text-[10px]">{new Date(record.period_start).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} - {new Date(record.period_end).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="no-print flex gap-2">
                            <button onClick={handleWhatsAppShare} className="w-9 h-9 bg-emerald-500 hover:bg-emerald-600 rounded-full flex items-center justify-center">
                                <Icons.Whatsapp className="w-4 h-4" />
                            </button>
                            <button onClick={() => window.print()} className="w-9 h-9 bg-blue-500 hover:bg-blue-600 rounded-full flex items-center justify-center">
                                <Icons.Download className="w-4 h-4" />
                            </button>
                            <button onClick={onClose} className="w-9 h-9 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center">
                                <Icons.X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="text-right border-l border-white/20 pl-3">
                            <div className="text-[9px] text-slate-400 uppercase">Paid Date</div>
                            <div className="font-bold text-sm">{paidDate}</div>
                        </div>
                    </div>
                </div>

                <div className="p-5">

                    {/* EMPLOYEE INFO */}
                    <div className="flex justify-between items-start mb-4 pb-3 border-b-2 border-slate-200">
                        <div className="flex items-center gap-3">
                            {/* Employee Photo */}
                            <div className="w-16 h-16 rounded-lg bg-slate-200 flex items-center justify-center overflow-hidden border-2 border-slate-300">
                                {record.profile_picture ? (
                                    <img src={record.profile_picture} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-xl font-bold text-slate-500">
                                        {record.first_name?.charAt(0)}{record.last_name?.charAt(0)}
                                    </span>
                                )}
                            </div>
                            <div>
                                <h2 className="text-xl font-black text-slate-900">{record.first_name} {record.last_name}</h2>
                                <p className="text-xs text-slate-500">{record.job_title} {record.department ? `- ${record.department}` : ''}</p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <div className="text-center px-3 py-2 bg-blue-50 rounded-lg border border-blue-100">
                                <div className="text-[9px] text-blue-600 uppercase font-bold">Per Day</div>
                                <div className="text-base font-black text-blue-700">{formatCurrency(perDaySalary || 0)}</div>
                            </div>
                            <div className="text-center px-3 py-2 bg-amber-50 rounded-lg border border-amber-100">
                                <div className="text-[9px] text-amber-600 uppercase font-bold">Per Hour</div>
                                <div className="text-base font-black text-amber-700">{formatCurrency(perHourSalary)}</div>
                            </div>
                            <div className={`text-center px-3 py-2 rounded-lg ${record.status === 'PAID' ? 'bg-emerald-50 border border-emerald-100' : 'bg-amber-50 border border-amber-100'}`}>
                                <div className="text-[9px] uppercase font-bold text-slate-500">Status</div>
                                <div className={`text-base font-black ${record.status === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>{record.status}</div>
                            </div>
                        </div>
                    </div>

                    {/* ATTENDANCE - WEEK 1 THEN WEEK 2 */}
                    <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-[10px] font-black text-slate-600 uppercase">Attendance Record</h3>
                            <span className="text-[10px] text-slate-500"><b className="text-slate-700">{presentDays}</b>/{totalDays} Days</span>
                        </div>

                        <div className="space-y-3">
                            {/* Week 1 */}
                            <div>
                                <div className="bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-t">WEEK 1</div>
                                <table className="w-full border-collapse">
                                    <thead>
                                        <tr className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                                            <th className="px-2 py-1.5 text-left border border-slate-200">Day</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">In</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Out</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Brk</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Hrs</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">OT</th>
                                            <th className="px-2 py-1.5 text-right border border-slate-200">Pay</th>
                                        </tr>
                                    </thead>
                                    <tbody>{week1.map(renderRow)}</tbody>
                                </table>
                            </div>

                            {/* Week 2 */}
                            <div>
                                <div className="bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-t">WEEK 2</div>
                                <table className="w-full border-collapse">
                                    <thead>
                                        <tr className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                                            <th className="px-2 py-1.5 text-left border border-slate-200">Day</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">In</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Out</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Brk</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">Hrs</th>
                                            <th className="px-2 py-1.5 text-center border border-slate-200">OT</th>
                                            <th className="px-2 py-1.5 text-right border border-slate-200">Pay</th>
                                        </tr>
                                    </thead>
                                    <tbody>{week2.map(renderRow)}</tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* DETAILED SECTIONS */}
                    <div className="grid grid-cols-2 gap-3 mb-4">

                        {/* ADVANCE DETAILS */}
                        {advanceDeduction > 0 && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <Icons.Wallet className="w-4 h-4 text-slate-600" />
                                        <span className="text-[10px] font-bold text-slate-700 uppercase">Advance Salary</span>
                                    </div>
                                    <span className="text-base font-black text-red-600">-{formatCurrency(advanceDeduction)}</span>
                                </div>
                                {advanceEntries.length > 0 ? (
                                    <div className="space-y-1">
                                        {advanceEntries.map((entry, i) => (
                                            <div key={i} className="flex justify-between text-[9px] py-1 border-b border-slate-200 last:border-0">
                                                <span className="text-slate-600">{entry.reason || 'Advance'}</span>
                                                <div className="text-right">
                                                    <span className="font-bold text-red-600">-{formatCurrency(entry.amount)}</span>
                                                    <span className="text-slate-400 ml-2">{new Date(entry.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-[9px] text-slate-500">Total advance deducted this period</div>
                                )}
                            </div>
                        )}

                        {/* LOAN DETAILS */}
                        {loanDeduction > 0 && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <Icons.Wallet className="w-4 h-4 text-red-600" />
                                        <span className="text-[10px] font-bold text-red-700 uppercase">Loan EMI</span>
                                    </div>
                                    <span className="text-base font-black text-red-600">-{formatCurrency(loanDeduction)}</span>
                                </div>
                                <div className="text-[9px] text-red-500">Loan EMI deducted this period</div>
                            </div>
                        )}

                        {/* OT Summary */}
                        {otAmount > 0 && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                        <Icons.Moon className="w-4 h-4 text-amber-600" />
                                        <span className="text-[10px] font-bold text-amber-700 uppercase">Overtime</span>
                                    </div>
                                    <span className="text-base font-black text-emerald-600">+{formatCurrency(otAmount)}</span>
                                </div>
                                <div className="text-[9px] text-amber-600">{otHours.toFixed(1)} hrs @ {formatCurrency(Math.round(hourlyRate * 1.5))}/hr</div>
                            </div>
                        )}

                        {/* Bonus Program Stats */}
                        {(bonusAmount > 0 || bonusDays > 0) && (
                            <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                        <Icons.Zap className="w-4 h-4 text-purple-600" />
                                        <span className="text-[10px] font-bold text-purple-700 uppercase">Bonus (Till Date)</span>
                                    </div>
                                    <span className="text-base font-black text-purple-600">{formatCurrency(bonusAmount)}</span>
                                </div>
                                <div className="text-[9px] text-purple-600 font-medium">{bonusDays} Days accumulated</div>
                            </div>
                        )}

                    </div>

                    {/* FINAL SUMMARY */}
                    <div className="bg-slate-900 text-white rounded-lg p-4">
                        <div className="grid grid-cols-4 gap-3 text-center">
                            <div>
                                <div className="text-[9px] text-slate-400 uppercase">Basic Salary</div>
                                <div className="text-lg font-black">{formatCurrency(basicSalary)}</div>
                            </div>
                            <div>
                                <div className="text-[9px] text-slate-400 uppercase">+ Additions</div>
                                <div className="text-lg font-black text-emerald-400">+{formatCurrency(otAmount)}</div>
                            </div>
                            <div>
                                <div className="text-[9px] text-slate-400 uppercase">- Deductions</div>
                                <div className="text-lg font-black text-red-400">-{formatCurrency(totalDeductions)}</div>
                            </div>
                            <div className="bg-emerald-500/20 rounded-lg py-1">
                                <div className="text-[9px] text-emerald-300 uppercase">Net Pay</div>
                                <div className="text-xl font-black text-emerald-400">{formatCurrency(netPay)}</div>
                            </div>
                        </div>
                    </div>

                    {/* CARRY FORWARD NOTICE */}
                    {record.carry_forward_balance && record.carry_forward_balance > 0 && (
                        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
                            <Icons.AlertTriangle className="w-4 h-4 text-red-400 mt-0.5" />
                            <div>
                                <div className="text-[10px] font-bold text-red-400 uppercase mb-0.5">Negative Balance Carried Forward</div>
                                <p className="text-[10px] text-slate-300 leading-relaxed">
                                    The net pay for this period was negative. The outstanding amount of <strong className="text-white">₹{record.carry_forward_balance.toLocaleString()}</strong> has been carried forward to the next payroll cycle as an advance deduction.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* FOOTER */}
                <div className="mt-3 pt-2 border-t border-slate-200 flex justify-between text-[8px] text-slate-400">
                    <span>System Generated Payslip</span>
                    <span>Generated: {paidDate}</span>
                </div>
            </div>
        </div>
    );
};
