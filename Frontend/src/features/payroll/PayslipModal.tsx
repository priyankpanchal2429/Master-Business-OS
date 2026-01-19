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
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Calculations
    const basicSalary = record.base_salary;
    const totalEarnings = basicSalary + otAmount;
    const totalDeductions = advanceDeduction + loanDeduction;
    const netPay = totalEarnings - totalDeductions;
    const totalDays = dailyRecords.length;
    const absentDays = totalDays - presentDays;

    // Check for OT and Travel days
    const otDays = dailyRecords.filter(d => d.otHours > 0).length;
    const travelDays = dailyRecords.filter(d => d.isTravel).length;

    const renderDayRow = (day: DailyWorkRecord, index: number) => {
        const hasTime = day.startTime && day.endTime;
        const totalHrs = (day.normalHours + day.otHours).toFixed(1);
        const hasOT = day.otHours > 0;
        const isTravel = day.isTravel;
        const isAbsent = !hasTime;

        // Row background color based on status
        let rowBg = '';
        if (isAbsent) rowBg = 'bg-red-50/50';
        else if (hasOT) rowBg = 'bg-amber-50/50';
        else if (isTravel) rowBg = 'bg-blue-50/50';

        return (
            <tr key={index} className={`border-b border-gray-100 text-[9px] h-7 ${rowBg}`}>
                <td className="px-2 py-1">
                    <div className="flex items-center gap-1.5">
                        {/* Status Icon - only for special cases */}
                        {isAbsent ? (
                            <span className="w-4 h-4 rounded-full bg-red-100 flex items-center justify-center">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                            </span>
                        ) : hasOT ? (
                            <span className="w-4 h-4 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                                <Icons.Moon className="w-2.5 h-2.5" />
                            </span>
                        ) : isTravel ? (
                            <span className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                <Icons.Plane className="w-2.5 h-2.5" />
                            </span>
                        ) : null}
                        <span className="font-bold text-gray-800">{day.dayName}</span>
                        <span className="text-gray-400">{new Date(day.date).getDate()}</span>
                    </div>
                </td>
                <td className="px-2 text-center font-mono text-gray-600">{day.startTime || '-'}</td>
                <td className="px-2 text-center font-mono text-gray-600">{day.endTime || '-'}</td>
                <td className="px-2 text-center text-gray-500">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                <td className="px-2 text-center font-bold text-gray-800">{hasTime ? day.normalHours.toFixed(1) : '-'}</td>
                <td className="px-2 text-center">
                    {hasOT ? (
                        <span className="font-bold text-amber-600">{day.otHours.toFixed(1)}</span>
                    ) : (
                        <span className="text-gray-300">-</span>
                    )}
                </td>
                <td className="px-2 text-right font-bold text-gray-800">
                    {hasTime ? formatCurrency(day.dailyEarnings) : '-'}
                </td>
            </tr>
        );
    };

    return (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md flex items-start justify-center z-50 overflow-y-auto print:p-0 print:bg-white print:static print:block py-8">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 8mm; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                    }
                `}
            </style>

            {/* A4 Paper - 210mm x 297mm */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl print:shadow-none print:w-[210mm] print:min-h-[297mm] relative font-sans">

                {/* Action Buttons */}
                <div className="absolute top-4 right-4 print-hidden flex gap-2 z-20">
                    {/* WhatsApp Share */}
                    <button
                        onClick={() => {
                            const text = `*PAYSLIP - ${record.first_name} ${record.last_name}*%0A%0A📅 Period: ${periodLabel}%0A💰 Basic: ${formatCurrency(basicSalary)}%0A⏰ OT: ${formatCurrency(otAmount)}%0A➖ Deductions: ${formatCurrency(totalDeductions)}%0A%0A✅ *Net Pay: ${formatCurrency(netPay)}*%0A%0ABonus: ${formatCurrency(attendanceBonus)} (${presentDays} days)`;
                            window.open(`https://wa.me/?text=${text}`, '_blank');
                        }}
                        className="w-10 h-10 flex items-center justify-center bg-emerald-500 text-white rounded-full shadow-lg hover:bg-emerald-600 transition-all"
                        title="Share on WhatsApp"
                    >
                        <Icons.Whatsapp className="w-4 h-4" />
                    </button>
                    {/* Download/Print */}
                    <button
                        onClick={() => window.print()}
                        className="w-10 h-10 flex items-center justify-center bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-all"
                        title="Download PDF"
                    >
                        <Icons.Download className="w-4 h-4" />
                    </button>
                    {/* Close */}
                    <button
                        onClick={onClose}
                        className="w-10 h-10 flex items-center justify-center bg-white text-slate-600 rounded-full shadow-lg border hover:bg-gray-50 transition-all"
                        title="Close"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-8 print:p-6">

                    {/* ============ HEADER ============ */}
                    <div className="flex justify-between items-start mb-6 pb-4 border-b-2 border-slate-900">
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tight">2 WEEKS PAYSLIP</h1>
                            <p className="text-sm text-slate-500 mt-1">Week 1-2 Period</p>
                        </div>
                        <div className="text-right">
                            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${record.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                {record.status === 'PAID' ? <Icons.Check className="w-3 h-3" /> : <Icons.Clock className="w-3 h-3" />}
                                {record.status}
                            </div>
                            <div className="mt-2 text-xs text-slate-400">Paid Date</div>
                            <div className="text-sm font-bold text-slate-700">{record.payment_date || today}</div>
                        </div>
                    </div>

                    {/* ============ EMPLOYEE INFO ============ */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Employee</div>
                            <div className="text-xl font-bold text-slate-900">{record.first_name} {record.last_name}</div>
                            <div className="text-xs text-slate-500 mt-1">{record.job_title} • {record.department}</div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Period</div>
                            <div className="text-lg font-bold text-slate-900">{periodLabel}</div>
                            <div className="flex items-center gap-4 mt-2">
                                <div className="flex items-center gap-1 text-xs">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                    <span className="text-slate-600">{presentDays}/{totalDays} Days</span>
                                </div>
                                {absentDays > 0 && (
                                    <div className="flex items-center gap-1 text-xs">
                                        <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                        <span className="text-red-600">{absentDays} Absent</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ============ ATTENDANCE TABLE ============ */}
                    <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                            <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Daily Attendance</h2>
                            <div className="flex-1 h-px bg-slate-200"></div>
                            <div className="flex items-center gap-3 text-[9px]">
                                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> Absent</span>
                                <span className="flex items-center gap-1"><Icons.Moon className="w-3 h-3 text-amber-500" /> OT</span>
                                <span className="flex items-center gap-1"><Icons.Plane className="w-3 h-3 text-blue-500" /> Travel</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            {/* Week 1 */}
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                                <div className="bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-600 uppercase">Week 1</div>
                                <table className="w-full">
                                    <thead className="bg-slate-50 text-[8px] text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">Day</th>
                                            <th className="px-2 py-1.5 text-center">In</th>
                                            <th className="px-2 py-1.5 text-center">Out</th>
                                            <th className="px-2 py-1.5 text-center">Brk</th>
                                            <th className="px-2 py-1.5 text-center">Hrs</th>
                                            <th className="px-2 py-1.5 text-center">OT</th>
                                            <th className="px-2 py-1.5 text-right">Pay</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(0, 7).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>

                            {/* Week 2 */}
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                                <div className="bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-600 uppercase">Week 2</div>
                                <table className="w-full">
                                    <thead className="bg-slate-50 text-[8px] text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">Day</th>
                                            <th className="px-2 py-1.5 text-center">In</th>
                                            <th className="px-2 py-1.5 text-center">Out</th>
                                            <th className="px-2 py-1.5 text-center">Brk</th>
                                            <th className="px-2 py-1.5 text-center">Hrs</th>
                                            <th className="px-2 py-1.5 text-center">OT</th>
                                            <th className="px-2 py-1.5 text-right">Pay</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(7, 14).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* ============ OT SECTION ============ */}
                    {otHours > 0 && (
                        <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                                        <Icons.Moon className="w-5 h-5 text-amber-600" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-amber-800 uppercase">Overtime Summary</div>
                                        <div className="text-[10px] text-amber-600">{otDays} days with overtime</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-[10px] text-amber-600">{otHours.toFixed(1)} hours @ {formatCurrency(hourlyRate * 1.5)}/hr</div>
                                    <div className="text-xl font-black text-amber-700">+{formatCurrency(otAmount)}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ============ ADVANCE SALARY SECTION ============ */}
                    {advanceDeduction > 0 && (
                        <div className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                            <div className="flex items-center gap-3 mb-3">
                                <Icons.Wallet className="w-5 h-5 text-slate-600" />
                                <div className="text-xs font-bold text-slate-800 uppercase">Advance Salary Deductions</div>
                            </div>
                            {advanceEntries.length > 0 ? (
                                <div className="space-y-2">
                                    {advanceEntries.map((entry, i) => (
                                        <div key={i} className="flex justify-between text-xs py-1 border-b border-slate-100">
                                            <span className="text-slate-600">{entry.reason || 'Advance'} ({new Date(entry.date).toLocaleDateString()})</span>
                                            <span className="font-bold text-red-600">-{formatCurrency(entry.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-600">Total Advance</span>
                                    <span className="font-bold text-red-600">-{formatCurrency(advanceDeduction)}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ============ LOAN SUMMARY ============ */}
                    {loanDeduction > 0 && (
                        <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-xl">
                            <div className="flex items-center gap-3 mb-3">
                                <Icons.Rupee className="w-5 h-5 text-orange-600" />
                                <div className="text-xs font-bold text-orange-800 uppercase">Loan Summary</div>
                            </div>
                            <div className="grid grid-cols-3 gap-4 text-center">
                                <div>
                                    <div className="text-[10px] text-orange-600 uppercase">Original Amount</div>
                                    <div className="text-sm font-bold text-orange-800">{formatCurrency(loanTotalAmount)}</div>
                                    {loanStartDate && <div className="text-[9px] text-orange-500">Taken: {new Date(loanStartDate).toLocaleDateString()}</div>}
                                </div>
                                <div>
                                    <div className="text-[10px] text-orange-600 uppercase">This Period</div>
                                    <div className="text-sm font-bold text-red-600">-{formatCurrency(loanDeduction)}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-orange-600 uppercase">Balance Due</div>
                                    <div className="text-sm font-bold text-orange-800">{formatCurrency(loanBalance)}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ============ EARNINGS BREAKDOWN ============ */}
                    <div className="mb-4 bg-slate-900 text-white rounded-xl p-5">
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Earnings Breakdown</div>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Basic Salary ({presentDays} days)</span>
                                <span className="font-bold">{formatCurrency(basicSalary)}</span>
                            </div>
                            {otAmount > 0 && (
                                <div className="flex justify-between text-amber-400">
                                    <span>+ Overtime ({otHours.toFixed(1)} hrs)</span>
                                    <span className="font-bold">+{formatCurrency(otAmount)}</span>
                                </div>
                            )}
                            {advanceDeduction > 0 && (
                                <div className="flex justify-between text-red-400">
                                    <span>- Advance Salary</span>
                                    <span className="font-bold">-{formatCurrency(advanceDeduction)}</span>
                                </div>
                            )}
                            {loanDeduction > 0 && (
                                <div className="flex justify-between text-red-400">
                                    <span>- Loan Deduction</span>
                                    <span className="font-bold">-{formatCurrency(loanDeduction)}</span>
                                </div>
                            )}
                            <div className="border-t border-slate-700 pt-3 mt-3 flex justify-between text-lg">
                                <span className="font-bold text-emerald-400">TOTAL AMOUNT</span>
                                <span className="font-black text-emerald-400">{formatCurrency(netPay)}</span>
                            </div>
                        </div>
                    </div>

                    {/* ============ BONUS SECTION ============ */}
                    {attendanceBonus > 0 && (
                        <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                                        <Icons.Zap className="w-5 h-5 text-emerald-600" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-emerald-800 uppercase">Attendance Bonus</div>
                                        <div className="text-[10px] text-emerald-600">₹35/day × {presentDays} days worked</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xl font-black text-emerald-700">+{formatCurrency(attendanceBonus)}</div>
                                    <div className="text-[9px] text-emerald-500 uppercase font-bold">Separate Payout</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ============ FOOTER ============ */}
                    <div className="mt-6 pt-4 border-t border-slate-200 flex justify-between items-center text-[9px] text-slate-400 uppercase tracking-wider">
                        <div>System Generated Payslip</div>
                        <div>Generated: {today}</div>
                    </div>
                </div>
            </div>
        </div>
    );
};
