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
    hourlyRate,
    otHours,
    otAmount,
    advanceEntries = []
}) => {
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;
    const paidDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Calculate per day salary from base salary and present days
    const perDaySalary = presentDays > 0 ? Math.round(record.base_salary / presentDays) : 0;
    const perHourSalary = hourlyRate;

    // Calculations
    const basicSalary = record.base_salary;
    const totalDeductions = advanceDeduction + loanDeduction;
    const netPay = basicSalary + otAmount - totalDeductions;
    const totalDays = dailyRecords.length;

    // WhatsApp share
    const handleWhatsAppShare = () => {
        const text = `*PAYSLIP - ${record.first_name} ${record.last_name}*%0A%0A📅 Period: ${periodLabel}%0A💰 Basic: ${formatCurrency(basicSalary)}%0A⏰ OT: ${formatCurrency(otAmount)}%0A➖ Deductions: ${formatCurrency(totalDeductions)}%0A%0A✅ *Net Pay: ${formatCurrency(netPay)}*`;
        window.open(`https://wa.me/?text=${text}`, '_blank');
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto py-6 print:p-0 print:bg-white">
            <style>
                {`@media print { @page { size: A4; margin: 8mm; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } .no-print { display: none !important; } }`}
            </style>

            {/* A4 Container */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl print:shadow-none relative">

                {/* ===== TOP BAR ===== */}
                <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
                    <div>
                        <h1 className="text-xl font-black">PAYSLIP</h1>
                        <p className="text-slate-400 text-xs">{periodLabel}</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="no-print flex gap-2">
                            <button onClick={handleWhatsAppShare} className="w-10 h-10 bg-emerald-500 hover:bg-emerald-600 rounded-full flex items-center justify-center transition-colors">
                                <Icons.Whatsapp className="w-5 h-5" />
                            </button>
                            <button onClick={() => window.print()} className="w-10 h-10 bg-blue-500 hover:bg-blue-600 rounded-full flex items-center justify-center transition-colors">
                                <Icons.Download className="w-5 h-5" />
                            </button>
                            <button onClick={onClose} className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors">
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="text-right border-l border-white/20 pl-4">
                            <div className="text-[10px] text-slate-400 uppercase">Paid Date</div>
                            <div className="font-bold">{paidDate}</div>
                        </div>
                    </div>
                </div>

                <div className="p-6">

                    {/* ===== EMPLOYEE INFO + SALARY RATES ===== */}
                    <div className="flex justify-between items-start mb-6 pb-4 border-b-2 border-slate-200">
                        <div>
                            <h2 className="text-2xl font-black text-slate-900">{record.first_name} {record.last_name}</h2>
                            <p className="text-sm text-slate-500">{record.job_title} • {record.department}</p>
                        </div>

                        <div className="flex gap-4">
                            {/* Per Day Salary */}
                            <div className="text-center px-4 py-2 bg-blue-50 rounded-lg border border-blue-100">
                                <div className="text-[10px] text-blue-600 uppercase font-bold">Per Day</div>
                                <div className="text-lg font-black text-blue-700">{formatCurrency(perDaySalary)}</div>
                            </div>
                            {/* Per Hour Salary */}
                            <div className="text-center px-4 py-2 bg-amber-50 rounded-lg border border-amber-100">
                                <div className="text-[10px] text-amber-600 uppercase font-bold">Per Hour</div>
                                <div className="text-lg font-black text-amber-700">{formatCurrency(perHourSalary)}</div>
                            </div>
                            {/* Status */}
                            <div className={`px-4 py-2 rounded-lg text-center ${record.status === 'PAID' ? 'bg-emerald-50 border border-emerald-100' : 'bg-amber-50 border border-amber-100'}`}>
                                <div className="text-[10px] uppercase font-bold text-slate-500">Status</div>
                                <div className={`text-lg font-black ${record.status === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {record.status}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ===== ATTENDANCE TABLE ===== */}
                    <div className="mb-5">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-xs font-black text-slate-600 uppercase">Attendance Record</h3>
                            <div className="text-xs text-slate-400">
                                <span className="font-bold text-slate-700">{presentDays}</span>/{totalDays} Days Worked
                            </div>
                        </div>

                        <table className="w-full text-[10px] border-collapse">
                            <thead>
                                <tr className="bg-slate-100 text-slate-600 uppercase font-bold">
                                    <th className="px-2 py-2 text-left border border-slate-200">Day</th>
                                    <th className="px-2 py-2 text-center border border-slate-200">In</th>
                                    <th className="px-2 py-2 text-center border border-slate-200">Out</th>
                                    <th className="px-2 py-2 text-center border border-slate-200">Break</th>
                                    <th className="px-2 py-2 text-center border border-slate-200">Hours</th>
                                    <th className="px-2 py-2 text-center border border-slate-200">OT</th>
                                    <th className="px-2 py-2 text-right border border-slate-200">Earnings</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dailyRecords.map((day, i) => {
                                    const hasTime = day.startTime && day.endTime;
                                    const hasOT = day.otHours > 0;
                                    const isTravel = day.isTravel;

                                    let bg = 'bg-white';
                                    if (!hasTime) bg = 'bg-slate-50';
                                    else if (hasOT) bg = 'bg-amber-50';
                                    else if (isTravel) bg = 'bg-blue-50';

                                    return (
                                        <tr key={i} className={bg}>
                                            <td className="px-2 py-1.5 border border-slate-200">
                                                <div className="flex items-center gap-1">
                                                    {hasOT && <Icons.Moon className="w-3 h-3 text-amber-500" />}
                                                    {isTravel && <Icons.Plane className="w-3 h-3 text-blue-500" />}
                                                    <span className="font-bold">{day.dayName}</span>
                                                    <span className="text-slate-400">{new Date(day.date).getDate()}</span>
                                                </div>
                                            </td>
                                            <td className="px-2 py-1.5 text-center border border-slate-200 font-mono">{day.startTime || '-'}</td>
                                            <td className="px-2 py-1.5 text-center border border-slate-200 font-mono">{day.endTime || '-'}</td>
                                            <td className="px-2 py-1.5 text-center border border-slate-200">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                                            <td className="px-2 py-1.5 text-center border border-slate-200 font-bold">{hasTime ? day.normalHours.toFixed(1) : '-'}</td>
                                            <td className="px-2 py-1.5 text-center border border-slate-200 font-bold text-amber-600">{hasOT ? day.otHours.toFixed(1) : '-'}</td>
                                            <td className="px-2 py-1.5 text-right border border-slate-200 font-bold">{hasTime ? formatCurrency(day.dailyEarnings) : '-'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-800 text-white font-bold">
                                    <td colSpan={4} className="px-2 py-2 border border-slate-700">TOTAL</td>
                                    <td className="px-2 py-2 text-center border border-slate-700">{dailyRecords.reduce((sum, d) => sum + d.normalHours, 0).toFixed(1)} hrs</td>
                                    <td className="px-2 py-2 text-center border border-slate-700 text-amber-400">{otHours.toFixed(1)} hrs</td>
                                    <td className="px-2 py-2 text-right border border-slate-700 text-emerald-400">{formatCurrency(basicSalary)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* ===== DEDUCTIONS GRID ===== */}
                    {(otAmount > 0 || advanceDeduction > 0 || loanDeduction > 0 || attendanceBonus > 0) && (
                        <div className="grid grid-cols-4 gap-3 mb-5">
                            {otAmount > 0 && (
                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                    <div className="text-[10px] text-amber-600 uppercase font-bold">Overtime</div>
                                    <div className="text-lg font-black text-amber-700">+{formatCurrency(otAmount)}</div>
                                    <div className="text-[9px] text-amber-500">{otHours.toFixed(1)} hrs @ {formatCurrency(hourlyRate * 1.5)}</div>
                                </div>
                            )}
                            {attendanceBonus > 0 && (
                                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                                    <div className="text-[10px] text-emerald-600 uppercase font-bold">Bonus</div>
                                    <div className="text-lg font-black text-emerald-700">+{formatCurrency(attendanceBonus)}</div>
                                    <div className="text-[9px] text-emerald-500">{presentDays} days</div>
                                </div>
                            )}
                            {advanceDeduction > 0 && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                    <div className="text-[10px] text-red-600 uppercase font-bold">Advance</div>
                                    <div className="text-lg font-black text-red-600">-{formatCurrency(advanceDeduction)}</div>
                                    <div className="text-[9px] text-red-500">{advanceEntries.length} entry</div>
                                </div>
                            )}
                            {loanDeduction > 0 && (
                                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                                    <div className="text-[10px] text-orange-600 uppercase font-bold">Loan</div>
                                    <div className="text-lg font-black text-red-600">-{formatCurrency(loanDeduction)}</div>
                                    <div className="text-[9px] text-orange-500">Bal: {formatCurrency(loanBalance)}</div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ===== FINAL SUMMARY ===== */}
                    <div className="bg-slate-900 text-white rounded-xl p-5">
                        <div className="grid grid-cols-4 gap-4 text-center">
                            <div>
                                <div className="text-[10px] text-slate-400 uppercase">Basic Salary</div>
                                <div className="text-xl font-black">{formatCurrency(basicSalary)}</div>
                            </div>
                            <div>
                                <div className="text-[10px] text-slate-400 uppercase">+ Additions</div>
                                <div className="text-xl font-black text-emerald-400">+{formatCurrency(otAmount)}</div>
                            </div>
                            <div>
                                <div className="text-[10px] text-slate-400 uppercase">- Deductions</div>
                                <div className="text-xl font-black text-red-400">-{formatCurrency(totalDeductions)}</div>
                            </div>
                            <div className="bg-emerald-500/20 rounded-lg py-2">
                                <div className="text-[10px] text-emerald-300 uppercase">Net Pay</div>
                                <div className="text-2xl font-black text-emerald-400">{formatCurrency(netPay)}</div>
                            </div>
                        </div>
                    </div>

                    {/* ===== FOOTER ===== */}
                    <div className="mt-4 pt-3 border-t border-slate-200 flex justify-between text-[9px] text-slate-400">
                        <span>System Generated Payslip</span>
                        <span>Generated: {paidDate}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
