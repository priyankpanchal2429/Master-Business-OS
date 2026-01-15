import React from 'react';
import { Icons } from '../../components/Icons';
import { PayrollRecord } from './payroll.service';
import { DailyWorkRecord } from './salary-utils';

interface PayslipModalProps {
    record: PayrollRecord;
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
    otAmount
}) => {
    // Helper to format currency
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Calculate Totals for display
    const totalEarnings = record.base_salary + otAmount;
    const totalDeductions = advanceDeduction + loanDeduction;

    const renderDayRow = (day: DailyWorkRecord, index: number) => {
        const hasTime = day.startTime && day.endTime;
        const totalHrs = (day.normalHours + day.otHours).toFixed(1);
        const isWeekend = day.dayName === 'Sat' || day.dayName === 'Sun';

        return (
            <tr key={index} className={`border-b border-gray-100 text-[10px] h-7 ${isWeekend ? 'bg-gray-50/50' : ''}`}>
                <td className="px-3 py-1 text-gray-900 font-medium">{new Date(day.date).getDate().toString().padStart(2, '0')}/{new Date(day.date).getMonth() + 1} <span className="text-gray-400 ml-1">{day.dayName}</span></td>
                <td className="px-3 py-1 text-center font-mono text-gray-600">{day.startTime || '-'}</td>
                <td className="px-3 py-1 text-center font-mono text-gray-600">{day.endTime || '-'}</td>
                <td className="px-3 py-1 text-center text-gray-400">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                <td className={`px-3 py-1 text-center font-bold ${day.otHours > 0 ? 'text-blue-600' : 'text-gray-800'}`}>{hasTime ? totalHrs : '-'}</td>
                <td className="px-3 py-1 text-right">
                    {hasTime ? (
                        <span className="text-green-700 font-semibold">• Present</span>
                    ) : (
                        <span className="text-gray-300">• Off</span>
                    )}
                </td>
            </tr>
        );
    };

    return (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto print:p-0 print:bg-white print:static print:block py-10">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 0; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                    }
                `}
            </style>

            {/* A4 Container - Redesigned */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl flex flex-col print:shadow-none print:w-[210mm] print:h-[297mm] print:m-0 relative scale-[0.85] origin-top print:scale-100 font-sans">

                {/* Screen Controls */}
                <div className="absolute top-0 right-0 p-4 -mr-16 print-hidden flex flex-col gap-2">
                    <button onClick={() => window.print()} className="bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-all hover:scale-110" title="Print Payslip">
                        <Icons.Printer className="w-5 h-5" />
                    </button>
                    <button onClick={onClose} className="bg-white text-gray-600 p-3 rounded-full shadow-lg hover:bg-gray-100 transition-all hover:scale-110" title="Close">
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                {/* --- PAYSLIP CONTENT --- */}
                <div className="p-12 h-full flex flex-col print:p-10 text-gray-900">

                    {/* 1. Header Section */}
                    <div className="flex justify-between items-start mb-12 border-b-4 border-gray-900 pb-6">
                        <div>
                            <h1 className="text-4xl font-black tracking-tight text-gray-900 uppercase">Payslip</h1>
                            <p className="text-gray-500 font-medium mt-1 uppercase tracking-widest text-xs">Confidential Document</p>
                        </div>
                        <div className="text-right">
                            <h2 className="text-xl font-bold text-gray-900">G.B. SONI</h2>
                            <p className="text-sm text-gray-500 mt-1">Glass & Aluminium Section</p>
                            <p className="text-xs text-gray-400 mt-1">{today}</p>
                        </div>
                    </div>

                    {/* 2. Info Grid */}
                    <div className="bg-gray-50 rounded-xl p-6 mb-8 border border-gray-100 grid grid-cols-2 gap-10">
                        <div>
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Employee</label>
                            <div className="text-2xl font-bold text-gray-900">{record.first_name} {record.last_name}</div>
                            <div className="text-sm text-gray-600 font-medium mt-1">{record.job_title}</div>
                            <div className="text-xs text-gray-400 mt-0.5">{record.department}</div>
                        </div>
                        <div className="flex flex-col justify-center border-l border-gray-200 pl-10">
                            <div className="mb-3">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Pay Period</label>
                                <div className="text-lg font-bold text-gray-900">{periodLabel}</div>
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Payment Status</label>
                                <div className={`inline-flex px-2 py-0.5 rounded textxs font-bold uppercase tracking-wide border ${record.status === 'PAID' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                                    {record.status}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 3. Financial Summary */}
                    <div className="grid grid-cols-2 gap-10 mb-8">
                        {/* Earnings */}
                        <div>
                            <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest border-b border-gray-200 pb-2 mb-4 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span> Earnings
                            </h3>
                            <table className="w-full text-sm">
                                <tbody>
                                    <tr className="border-b border-gray-50">
                                        <td className="py-2 text-gray-600">Base Salary</td>
                                        <td className="py-2 text-right font-bold text-gray-900">{formatCurrency(record.base_salary)}</td>
                                    </tr>
                                    <tr className="border-b border-gray-50">
                                        <td className="py-2 text-gray-600">
                                            Overtime <span className="text-[10px] text-gray-400 font-normal ml-1">({otHours}h × ₹{(hourlyRate * 1.5).toFixed(0)}/hr)</span>
                                        </td>
                                        <td className="py-2 text-right font-bold text-green-700">+{formatCurrency(otAmount)}</td>
                                    </tr>
                                    <tr className="bg-gray-50/50">
                                        <td className="py-3 pl-2 font-bold text-gray-900">Gross Earnings</td>
                                        <td className="py-3 text-right font-black text-gray-900">{formatCurrency(totalEarnings)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {/* Deductions */}
                        <div>
                            <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest border-b border-gray-200 pb-2 mb-4 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500"></span> Deductions
                            </h3>
                            <table className="w-full text-sm">
                                <tbody>
                                    <tr className="border-b border-gray-50">
                                        <td className="py-2 text-gray-600">Advance Salary</td>
                                        <td className="py-2 text-right font-medium text-red-600">-{formatCurrency(advanceDeduction)}</td>
                                    </tr>
                                    <tr className="border-b border-gray-50">
                                        <td className="py-2 text-gray-600">
                                            Loan EMI <span className="text-[10px] text-gray-400 font-normal ml-1">(Bal: {formatCurrency(loanBalance)})</span>
                                        </td>
                                        <td className="py-2 text-right font-medium text-red-600">-{formatCurrency(loanDeduction)}</td>
                                    </tr>
                                    <tr className="bg-gray-50/50">
                                        <td className="py-3 pl-2 font-bold text-gray-900">Total Deductions</td>
                                        <td className="py-3 text-right font-bold text-gray-900">-{formatCurrency(totalDeductions)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 4. Net Pay Big Display */}
                    <div className="bg-gray-900 text-white rounded-xl p-8 flex items-center justify-between mb-10 print:bg-black print:text-white border-2 border-gray-900">
                        <div>
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Net Payable Amount</div>
                            <div className="text-[10px] text-gray-500 mt-1">To be credited to employee</div>
                        </div>
                        <div className="text-5xl font-black tracking-tighter">
                            {formatCurrency(record.net_pay)}
                        </div>
                    </div>

                    {/* 5. Attendance Bonus (Separate) */}
                    {attendanceBonus > 0 && (
                        <div className="mb-10 p-5 rounded-lg border border-dashed border-gray-300 bg-gray-50 flex items-center justify-between">
                            <div>
                                <h4 className="font-bold text-gray-900 text-sm uppercase flex items-center gap-2">
                                    <Icons.Rupee className="w-4 h-4 text-gray-500" /> Attendance Bonus
                                </h4>
                                <p className="text-xs text-gray-500 mt-1">
                                    Performance reward for {presentDays} days of attendance.
                                    <span className="font-bold text-gray-900 ml-1">Not included in Salary.</span>
                                </p>
                            </div>
                            <div className="text-xl font-bold text-gray-700">{formatCurrency(attendanceBonus)}</div>
                        </div>
                    )}

                    {/* 6. Detailed Timesheet (Full Width) */}
                    <div className="mt-auto">
                        <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 border-b border-gray-100 pb-1">Attendance Record</h4>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-0">
                            {/* Week 1 Table */}
                            <div>
                                <table className="w-full text-left">
                                    <thead className="text-[9px] font-bold text-gray-400 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-3 py-1">Date</th>
                                            <th className="px-3 py-1 text-center">In</th>
                                            <th className="px-3 py-1 text-center">Out</th>
                                            <th className="px-3 py-1 text-center">Brk</th>
                                            <th className="px-3 py-1 text-center">Hrs</th>
                                            <th className="px-3 py-1 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(0, 7).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                            {/* Week 2 Table */}
                            <div>
                                <table className="w-full text-left">
                                    <thead className="text-[9px] font-bold text-gray-400 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-3 py-1">Date</th>
                                            <th className="px-3 py-1 text-center">In</th>
                                            <th className="px-3 py-1 text-center">Out</th>
                                            <th className="px-3 py-1 text-center">Brk</th>
                                            <th className="px-3 py-1 text-center">Hrs</th>
                                            <th className="px-3 py-1 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(7, 14).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-8 pt-6 border-t border-gray-100 flex justify-between items-end text-[10px] text-gray-400">
                        <div>
                            <p className="font-bold text-gray-900 uppercase mb-1">G.B. SONI Enterprises</p>
                            <p>Computer Generated Payslip • No Signature Required</p>
                        </div>
                        <div className="text-right">
                            <p>Page 1 of 1</p>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};
