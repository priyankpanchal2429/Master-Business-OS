import React from 'react';
import { Icons } from '../../components/Icons';
// import { PayrollRecord } from './payroll.service'; // Start removing this dependency or update it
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
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const totalEarnings = record.base_salary + otAmount;
    const totalDeductions = advanceDeduction + loanDeduction;

    const renderDayRow = (day: DailyWorkRecord, index: number) => {
        const hasTime = day.startTime && day.endTime;
        const totalHrs = (day.normalHours + day.otHours).toFixed(1);
        const isWeekend = day.dayName === 'Sat' || day.dayName === 'Sun';

        return (
            <tr key={index} className={`border-b border-gray-100/50 text-[10px] h-8 transition-colors hover:bg-gray-50 ${isWeekend ? 'bg-gray-50/30' : ''}`}>
                <td className="px-3">
                    <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${hasTime ? 'bg-emerald-500' : 'bg-gray-200'}`}></span>
                        <span className="font-semibold text-gray-700">{new Date(day.date).getDate().toString().padStart(2, '0')}</span>
                        <span className="text-gray-400 font-medium uppercase text-[9px]">{day.dayName}</span>
                    </div>
                </td>
                <td className="px-3 text-center font-mono text-gray-500">{day.startTime || '·'}</td>
                <td className="px-3 text-center font-mono text-gray-500">{day.endTime || '·'}</td>
                <td className="px-3 text-center text-gray-400">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '·'}</td>
                <td className="px-3 text-center">
                    {hasTime ? (
                        <span className={`font-bold ${day.otHours > 0 ? 'text-blue-600' : 'text-gray-900'}`}>{totalHrs}</span>
                    ) : (
                        <span className="text-gray-200">0.0</span>
                    )}
                </td>
                <td className="px-3 text-right">
                    {hasTime ? (
                        <div className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100/50">
                            Present
                        </div>
                    ) : (
                        <span className="text-gray-300 text-[9px] font-medium">ABSENT</span>
                    )}
                </td>
            </tr>
        );
    };

    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-start justify-center z-50 overflow-y-auto print:p-0 print:bg-white print:static print:block py-12 transition-all duration-300">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 0; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                        .bg-screen-pattern { background: none !important; }
                    }
                    .bg-subtle-grid {
                        background-image: radial-gradient(#e5e7eb 1px, transparent 1px);
                        background-size: 20px 20px;
                    }
                `}
            </style>

            {/* Main Layout Card */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl flex flex-col print:shadow-none print:w-[210mm] print:h-[297mm] print:m-0 relative scale-[0.85] origin-top print:scale-100 font-sans group">

                {/* Visual Decoration (Left Bar) */}
                <div className="absolute left-0 top-0 bottom-0 w-2 bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 print:hidden opacity-0 group-hover:opacity-100 transition-opacity"></div>

                {/* Function Buttons */}
                <div className="absolute top-0 right-0 p-6 -mr-20 print-hidden flex flex-col gap-3">
                    <button onClick={() => window.print()} className="w-12 h-12 flex items-center justify-center bg-white text-gray-900 rounded-full shadow-xl hover:bg-gray-900 hover:text-white transition-all transform hover:scale-110 hover:shadow-2xl border border-gray-100 group/btn">
                        <Icons.Printer className="w-5 h-5" />
                    </button>
                    <button onClick={onClose} className="w-12 h-12 flex items-center justify-center bg-white/10 text-white rounded-full hover:bg-white/20 backdrop-blur-sm transition-all border border-white/20">
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-12 h-full flex flex-col print:p-10 text-slate-900 bg-subtle-grid">

                    {/* 1. Creative Header */}
                    <div className="flex justify-between items-end mb-12 border-b-2 border-slate-900 pb-6 relative">
                        <div className="absolute -bottom-[5px] right-0 w-1/3 h-[2px] bg-emerald-500"></div>
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-8 h-8 bg-slate-900 text-white flex items-center justify-center font-bold rounded-lg text-lg">M</div>
                                <span className="font-bold text-slate-900 tracking-tight uppercase">MasterBusiness OS</span>
                            </div>
                            <h1 className="text-5xl font-black tracking-tighter text-slate-900 uppercase">Payslip</h1>
                        </div>
                        <div className="text-right">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Pay Period</div>
                            <div className="text-lg font-bold text-slate-900 bg-gray-50 px-3 py-1 rounded border border-gray-100 inline-block">{periodLabel}</div>
                        </div>
                    </div>

                    {/* 2. Employee Profile Card */}
                    <div className="grid grid-cols-12 gap-6 mb-10">
                        <div className="col-span-7 bg-slate-50 rounded-2xl p-6 border border-slate-100 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-5">
                                <Icons.Users className="w-24 h-24" />
                            </div>
                            <div className="relative z-10">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Employee Details</label>
                                <h2 className="text-3xl font-bold text-slate-800 mb-1">{record.first_name} <span className="font-light text-slate-600">{record.last_name}</span></h2>
                                <div className="flex items-center gap-3 mt-3 text-sm font-medium text-slate-500">
                                    <span className="bg-white px-2 py-1 rounded shadow-sm border border-slate-100">{record.job_title}</span>
                                    <span className="text-slate-300">•</span>
                                    <span>{record.department}</span>
                                </div>
                            </div>
                        </div>
                        <div className="col-span-5 flex flex-col gap-4">
                            <div className="bg-white rounded-xl border border-gray-100 p-4 flex justify-between items-center shadow-sm">
                                <span className="text-xs font-bold text-gray-400 uppercase">Status</span>
                                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${record.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                                    {record.status}
                                </span>
                            </div>
                            <div className="bg-white rounded-xl border border-gray-100 p-4 flex justify-between items-center shadow-sm">
                                <span className="text-xs font-bold text-gray-400 uppercase">Date</span>
                                <span className="text-sm font-bold text-gray-700">{today}</span>
                            </div>
                        </div>
                    </div>

                    {/* 3. Financial Breakdown (Creative Layout) */}
                    <div className="grid grid-cols-2 gap-12 mb-10 relative">
                        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-100/50 hidden print:block"></div>

                        {/* Earnings */}
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1 h-4 bg-emerald-500 rounded-full"></div> Earnings
                                </h3>
                            </div>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end border-b border-gray-50 pb-2 border-dashed">
                                    <span className="text-sm text-gray-600 font-medium">Base Salary</span>
                                    <span className="text-base font-bold text-gray-900">{formatCurrency(record.base_salary)}</span>
                                </div>
                                <div className="flex justify-between items-end border-b border-gray-50 pb-2 border-dashed">
                                    <div className="flex flex-col">
                                        <span className="text-sm text-gray-600 font-medium">Overtime</span>
                                        <span className="text-[10px] text-gray-400">{otHours} hrs @ ₹{(hourlyRate * 1.5).toFixed(0)}</span>
                                    </div>
                                    <span className="text-base font-bold text-emerald-600">+{formatCurrency(otAmount)}</span>
                                </div>
                            </div>
                            <div className="mt-4 flex justify-between items-center bg-gray-50 p-3 rounded-lg border border-gray-100">
                                <span className="text-xs font-bold text-gray-500 uppercase">Gross Total</span>
                                <span className="font-bold text-gray-900">{formatCurrency(totalEarnings)}</span>
                            </div>
                        </div>

                        {/* Deductions */}
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1 h-4 bg-red-500 rounded-full"></div> Deductions
                                </h3>
                            </div>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end border-b border-gray-50 pb-2 border-dashed">
                                    <span className="text-sm text-gray-600 font-medium">Advance</span>
                                    <span className="text-base font-medium text-red-500">-{formatCurrency(advanceDeduction)}</span>
                                </div>
                                <div className="flex justify-between items-end border-b border-gray-50 pb-2 border-dashed">
                                    <div className="flex flex-col">
                                        <span className="text-sm text-gray-600 font-medium">Loan EMI</span>
                                        <span className="text-[10px] text-gray-400">Balance: {formatCurrency(loanBalance)}</span>
                                    </div>
                                    <span className="text-base font-medium text-red-500">-{formatCurrency(loanDeduction)}</span>
                                </div>
                            </div>
                            <div className="mt-4 flex justify-between items-center bg-gray-50 p-3 rounded-lg border border-gray-100">
                                <span className="text-xs font-bold text-gray-500 uppercase">Total Deducted</span>
                                <span className="font-bold text-gray-900">-{formatCurrency(totalDeductions)}</span>
                            </div>
                        </div>
                    </div>

                    {/* 4. NET PAY (Hero Section) */}
                    <div className="relative mb-12">
                        <div className="absolute inset-0 bg-slate-900 transform -skew-x-2 rounded-xl"></div>
                        <div className="relative z-10 px-8 py-6 flex items-center justify-between text-white">
                            <div>
                                <span className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Net Payable</span>
                                <span className="text-[10px] text-slate-500">Directly payable to employee</span>
                            </div>
                            <div className="text-5xl font-black tracking-tighter">
                                {formatCurrency(record.net_pay)}
                            </div>
                        </div>
                    </div>

                    {/* 5. Bonus Section (Distinct) */}
                    {attendanceBonus > 0 && (
                        <div className="mb-10 relative group">
                            <div className="absolute inset-0 bg-emerald-50 rounded-xl transform rotate-1 transition-transform group-hover:rotate-0"></div>
                            <div className="relative bg-white border-2 border-emerald-100 rounded-xl p-5 flex items-center justify-between shadow-sm">
                                <div className="flex items-start gap-4">
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                        <Icons.Rupee className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 uppercase text-sm">Attendance Bonus</h4>
                                        <p className="text-xs text-gray-500 mt-1 max-w-xs leading-relaxed">
                                            Reward for <strong className="text-gray-900">{presentDays} days</strong> attendance.
                                            <br /><strong className="text-emerald-600">Purely performance based.</strong>
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-2xl font-black text-emerald-600">{formatCurrency(attendanceBonus)}</div>
                                    <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wide bg-gray-50 px-2 py-1 rounded mt-1 border border-gray-100">Not in Final Pay</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 6. Timesheet (Refined) */}
                    <div className="mt-auto">
                        <div className="flex items-center gap-4 mb-4">
                            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-widest">Attendance Record</h4>
                            <div className="h-px bg-gray-100 flex-1"></div>
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                            <div className="bg-gray-50/50 rounded-lg p-2 border border-gray-100">
                                <table className="w-full">
                                    <thead className="text-[9px] font-bold text-gray-400 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-3 py-1.5 text-left">Date</th>
                                            <th className="px-3 py-1.5 text-center">In</th>
                                            <th className="px-3 py-1.5 text-center">Out</th>
                                            <th className="px-3 py-1.5 text-center">Brk</th>
                                            <th className="px-3 py-1.5 text-center">Hrs</th>
                                            <th className="px-3 py-1.5 text-right">Stat</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(0, 7).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                            <div className="bg-gray-50/50 rounded-lg p-2 border border-gray-100">
                                <table className="w-full">
                                    <thead className="text-[9px] font-bold text-gray-400 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-3 py-1.5 text-left">Date</th>
                                            <th className="px-3 py-1.5 text-center">In</th>
                                            <th className="px-3 py-1.5 text-center">Out</th>
                                            <th className="px-3 py-1.5 text-center">Brk</th>
                                            <th className="px-3 py-1.5 text-center">Hrs</th>
                                            <th className="px-3 py-1.5 text-right">Stat</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(7, 14).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Footer - Minimal */}
                    <div className="mt-8 pt-4 flex justify-between items-center text-[9px] text-gray-300 uppercase tracking-widest font-medium">
                        <div>MasterBusiness OS • System Generated</div>
                        <div>Secure Payment Document</div>
                    </div>

                </div>
            </div>
        </div>
    );
};
