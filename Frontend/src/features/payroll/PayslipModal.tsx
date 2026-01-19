import React from 'react';
import { Icons } from '../../components/Icons';
import { DailyWorkRecord } from './salary-utils';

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
    attendanceBonus: number;
    presentDays: number;
    advanceDeduction: number;
    loanDeduction: number;
    loanBalance: number;
    loanTotalAmount?: number;
    loanStartDate?: string;
    hourlyRate: number;
    otHours: number;
    otAmount: number;
    advanceEntries?: AdvanceEntry[];
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
    record,
    dailyRecords,
    periodLabel,
    onClose,
    attendanceBonus,
    presentDays,
    advanceDeduction,
    loanDeduction,
    loanBalance,
    loanTotalAmount = 0,
    loanStartDate,
    hourlyRate,
    otHours,
    otAmount,
    advanceEntries = []
}) => {
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;
    const paidDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Calculations
    const basicSalary = record.base_salary;
    const totalDeductions = advanceDeduction + loanDeduction;
    const netPay = basicSalary + otAmount - totalDeductions;
    const totalDays = dailyRecords.length;

    // WhatsApp share handler
    const handleWhatsAppShare = () => {
        const text = `*PAYSLIP - ${record.first_name} ${record.last_name}*%0A%0A📅 Period: ${periodLabel}%0A💰 Basic: ${formatCurrency(basicSalary)}%0A⏰ OT: ${formatCurrency(otAmount)}%0A➖ Deductions: ${formatCurrency(totalDeductions)}%0A%0A✅ *Net Pay: ${formatCurrency(netPay)}*%0A%0ABonus: ${formatCurrency(attendanceBonus)} (${presentDays} days)`;
        window.open(`https://wa.me/?text=${text}`, '_blank');
    };

    return (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md flex items-start justify-center z-50 overflow-y-auto print:p-0 print:bg-white print:static print:block py-6">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 10mm; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                    }
                `}
            </style>

            {/* A4 Paper */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl print:shadow-none relative font-sans text-gray-800">

                {/* ========== HEADER WITH ACTIONS ========== */}
                <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white p-6 print:bg-slate-900">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight">2 WEEKS PAYSLIP</h1>
                            <p className="text-slate-300 text-sm mt-1">{periodLabel}</p>
                        </div>

                        <div className="flex items-center gap-3">
                            {/* Action Buttons */}
                            <div className="print-hidden flex gap-2">
                                <button
                                    onClick={handleWhatsAppShare}
                                    className="w-11 h-11 flex items-center justify-center bg-emerald-500 text-white rounded-full shadow-lg hover:bg-emerald-600 transition-all"
                                    title="Share on WhatsApp"
                                >
                                    <Icons.Whatsapp className="w-5 h-5" />
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="w-11 h-11 flex items-center justify-center bg-blue-500 text-white rounded-full shadow-lg hover:bg-blue-600 transition-all"
                                    title="Download PDF"
                                >
                                    <Icons.Download className="w-5 h-5" />
                                </button>
                                <button
                                    onClick={onClose}
                                    className="w-11 h-11 flex items-center justify-center bg-white/20 text-white rounded-full hover:bg-white/30 transition-all"
                                    title="Close"
                                >
                                    <Icons.X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Paid Date */}
                            <div className="text-right ml-4">
                                <div className="text-slate-400 text-xs uppercase tracking-wider">Paid Date</div>
                                <div className="text-xl font-bold">{paidDate}</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6">

                    {/* ========== EMPLOYEE INFO ========== */}
                    <div className="flex justify-between items-start mb-5 pb-4 border-b-2 border-slate-200">
                        <div>
                            <div className="text-2xl font-black text-slate-900">{record.first_name} {record.last_name}</div>
                            <div className="text-sm text-slate-500">{record.job_title} • {record.department}</div>
                        </div>
                        <div className={`px-4 py-2 rounded-full text-sm font-bold ${record.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {record.status === 'PAID' ? '✓ PAID' : '⏳ PENDING'}
                        </div>
                    </div>

                    {/* ========== ATTENDANCE TABLE - SINGLE COLUMN ========== */}
                    <div className="mb-5">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-sm font-black text-slate-700 uppercase tracking-wider">Daily Attendance</h2>
                            <div className="flex items-center gap-4 text-[10px] text-slate-500">
                                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> Absent</span>
                                <span className="flex items-center gap-1"><Icons.Moon className="w-3 h-3 text-amber-500" /> OT</span>
                                <span className="flex items-center gap-1"><Icons.Plane className="w-3 h-3 text-blue-500" /> Travel</span>
                            </div>
                        </div>

                        <table className="w-full text-[10px] border border-slate-200 rounded-lg overflow-hidden">
                            <thead className="bg-slate-100 text-slate-600 uppercase font-bold">
                                <tr>
                                    <th className="px-2 py-2 text-left w-20">Day</th>
                                    <th className="px-2 py-2 text-center">In</th>
                                    <th className="px-2 py-2 text-center">Out</th>
                                    <th className="px-2 py-2 text-center">Break</th>
                                    <th className="px-2 py-2 text-center">Hours</th>
                                    <th className="px-2 py-2 text-center">OT</th>
                                    <th className="px-2 py-2 text-right">Pay</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dailyRecords.map((day, index) => {
                                    const hasTime = day.startTime && day.endTime;
                                    const hasOT = day.otHours > 0;
                                    const isTravel = day.isTravel;
                                    const isAbsent = !hasTime;

                                    let rowBg = 'bg-white';
                                    if (isAbsent) rowBg = 'bg-red-50';
                                    else if (hasOT) rowBg = 'bg-amber-50';
                                    else if (isTravel) rowBg = 'bg-blue-50';

                                    return (
                                        <tr key={index} className={`border-t border-slate-100 ${rowBg}`}>
                                            <td className="px-2 py-1.5">
                                                <div className="flex items-center gap-1">
                                                    {isAbsent ? (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                                    ) : hasOT ? (
                                                        <Icons.Moon className="w-3 h-3 text-amber-500" />
                                                    ) : isTravel ? (
                                                        <Icons.Plane className="w-3 h-3 text-blue-500" />
                                                    ) : null}
                                                    <span className="font-bold">{day.dayName}</span>
                                                    <span className="text-slate-400">{new Date(day.date).getDate()}</span>
                                                </div>
                                            </td>
                                            <td className="px-2 py-1.5 text-center font-mono">{day.startTime || '-'}</td>
                                            <td className="px-2 py-1.5 text-center font-mono">{day.endTime || '-'}</td>
                                            <td className="px-2 py-1.5 text-center">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                                            <td className="px-2 py-1.5 text-center font-bold">{hasTime ? day.normalHours.toFixed(1) : '-'}</td>
                                            <td className="px-2 py-1.5 text-center font-bold text-amber-600">{hasOT ? day.otHours.toFixed(1) : '-'}</td>
                                            <td className="px-2 py-1.5 text-right font-bold">{hasTime ? formatCurrency(day.dailyEarnings) : '-'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {/* Summary Row */}
                        <div className="flex justify-between mt-2 px-2 py-2 bg-slate-800 text-white rounded-lg text-xs font-bold">
                            <span>{presentDays}/{totalDays} Days Worked</span>
                            <span>Total OT: {otHours.toFixed(1)} hrs</span>
                        </div>
                    </div>

                    {/* ========== FINANCIAL SECTIONS - COMPACT GRID ========== */}
                    <div className="grid grid-cols-2 gap-4 mb-5">

                        {/* OT Summary */}
                        {otAmount > 0 && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icons.Moon className="w-4 h-4 text-amber-600" />
                                    <span className="text-xs font-bold text-amber-800 uppercase">Overtime</span>
                                </div>
                                <div className="text-lg font-black text-amber-700">+{formatCurrency(otAmount)}</div>
                                <div className="text-[10px] text-amber-600">{otHours.toFixed(1)} hours @ {formatCurrency(hourlyRate * 1.5)}/hr</div>
                            </div>
                        )}

                        {/* Bonus */}
                        {attendanceBonus > 0 && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icons.Zap className="w-4 h-4 text-emerald-600" />
                                    <span className="text-xs font-bold text-emerald-800 uppercase">Attendance Bonus</span>
                                </div>
                                <div className="text-lg font-black text-emerald-700">+{formatCurrency(attendanceBonus)}</div>
                                <div className="text-[10px] text-emerald-600">{presentDays} days worked</div>
                            </div>
                        )}

                        {/* Advance */}
                        {advanceDeduction > 0 && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icons.Wallet className="w-4 h-4 text-slate-600" />
                                    <span className="text-xs font-bold text-slate-700 uppercase">Advance Salary</span>
                                </div>
                                <div className="text-lg font-black text-red-600">-{formatCurrency(advanceDeduction)}</div>
                                <div className="text-[10px] text-slate-500">{advanceEntries.length} advance(s)</div>
                            </div>
                        )}

                        {/* Loan */}
                        {loanDeduction > 0 && (
                            <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icons.Rupee className="w-4 h-4 text-orange-600" />
                                    <span className="text-xs font-bold text-orange-800 uppercase">Loan EMI</span>
                                </div>
                                <div className="text-lg font-black text-red-600">-{formatCurrency(loanDeduction)}</div>
                                <div className="text-[10px] text-orange-600">Balance: {formatCurrency(loanBalance)}</div>
                            </div>
                        )}
                    </div>

                    {/* ========== EARNINGS BREAKDOWN ========== */}
                    <div className="bg-slate-900 text-white rounded-xl p-5">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Earnings Breakdown</h3>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Basic Salary</span>
                                <span className="font-bold">{formatCurrency(basicSalary)}</span>
                            </div>
                            {otAmount > 0 && (
                                <div className="flex justify-between text-amber-400">
                                    <span>+ Overtime</span>
                                    <span className="font-bold">+{formatCurrency(otAmount)}</span>
                                </div>
                            )}
                            {advanceDeduction > 0 && (
                                <div className="flex justify-between text-red-400">
                                    <span>- Advance</span>
                                    <span className="font-bold">-{formatCurrency(advanceDeduction)}</span>
                                </div>
                            )}
                            {loanDeduction > 0 && (
                                <div className="flex justify-between text-red-400">
                                    <span>- Loan</span>
                                    <span className="font-bold">-{formatCurrency(loanDeduction)}</span>
                                </div>
                            )}
                            <div className="border-t border-slate-700 pt-3 mt-3 flex justify-between text-base">
                                <span className="font-bold text-emerald-400">NET PAY</span>
                                <span className="font-black text-emerald-400 text-xl">{formatCurrency(netPay)}</span>
                            </div>
                        </div>
                    </div>

                    {/* ========== FOOTER ========== */}
                    <div className="mt-4 pt-3 border-t border-slate-200 flex justify-between text-[9px] text-slate-400 uppercase tracking-wider">
                        <span>System Generated Payslip</span>
                        <span>Generated: {paidDate}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
