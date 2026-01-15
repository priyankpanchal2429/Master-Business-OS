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

    const renderDayRow = (day: DailyWorkRecord, index: number) => {
        const hasTime = day.startTime && day.endTime;
        const totalHrs = (day.normalHours + day.otHours).toFixed(1);

        return (
            <tr key={index} className="border-b border-gray-100 last:border-0 text-[11px] h-7">
                <td className="px-2 text-gray-500 font-medium">{day.dayName.substring(0, 3)}</td>
                <td className="px-2 font-semibold text-gray-900">{new Date(day.date).getDate().toString().padStart(2, '0')}.{new Date(day.date).toLocaleString('default', { month: 'short' })}</td>
                <td className="px-2 text-center text-gray-600">{day.startTime || '-'}</td>
                <td className="px-2 text-center text-gray-600">{day.endTime || '-'}</td>
                <td className="px-2 text-center text-gray-500">{day.breakMinutes > 0 ? `${day.breakMinutes}m` : '-'}</td>
                <td className="px-2 text-center font-bold text-gray-800">{hasTime ? `${totalHrs}h` : '-'}</td>
                <td className="px-2 text-right">
                    {hasTime ? (
                        <span className="text-green-700 font-bold uppercase text-[10px]">Present</span>
                    ) : (
                        <span className="text-gray-300 font-medium uppercase text-[10px]">Off</span>
                    )}
                </td>
            </tr>
        );
    };

    return (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto print:p-0 print:bg-white print:static print:block py-10">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 0; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                    }
                `}
            </style>

            {/* A4 Container - Scaled for Screen (0.85), Full for Print (1.0) */}
            <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl flex flex-col print:shadow-none print:w-[210mm] print:h-[297mm] print:m-0 relative scale-[0.85] origin-top print:scale-100">

                {/* Screen-only Controls */}
                <div className="absolute top-4 right-4 flex gap-2 print-hidden">
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700 transition-colors font-medium text-sm"
                    >
                        <Icons.Printer className="w-4 h-4" />
                        Print Payslip
                    </button>
                    <button
                        onClick={onClose}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
                    >
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-10 flex flex-col h-full print:p-8">

                    {/* 1. Header */}
                    <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
                        <h1 className="text-3xl font-black text-gray-900 tracking-tight uppercase">Payslip Statement</h1>
                        <p className="text-sm font-medium text-gray-500 mt-1">Pay Period: {periodLabel}</p>
                    </div>

                    {/* 2. Employee Details */}
                    <div className="grid grid-cols-2 gap-8 mb-8">
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Employee</p>
                            <div className="text-xl font-bold text-gray-900">{record.first_name} {record.last_name}</div>
                            <div className="text-sm text-gray-600 mt-0.5">{record.job_title} • {record.department}</div>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Generated On</p>
                            <div className="text-sm font-bold text-gray-900">{today}</div>
                            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1 mt-3">Employee ID</p>
                            <div className="text-sm font-bold text-gray-900">#EMP-{record.employee_id}</div>
                        </div>
                    </div>

                    {/* 3. Timesheet - Compact Grid for 2 Weeks */}
                    <div className="mb-6">
                        <div className="flex items-center justify-between mb-2">
                            <h4 className="text-xs font-bold text-gray-900 uppercase border-b-2 border-gray-200 pb-1">Timesheet Record</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            {/* Week 1 */}
                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-gray-50 text-[10px] font-bold text-gray-500 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-2 py-1.5">Day</th>
                                            <th className="px-2 py-1.5">Date</th>
                                            <th className="px-2 py-1.5 text-center">In</th>
                                            <th className="px-2 py-1.5 text-center">Out</th>
                                            <th className="px-2 py-1.5 text-center">Brk</th>
                                            <th className="px-2 py-1.5 text-center">Tot</th>
                                            <th className="px-2 py-1.5 text-right">Stat</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(0, 7).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                            {/* Week 2 */}
                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-gray-50 text-[10px] font-bold text-gray-500 uppercase border-b border-gray-200">
                                        <tr>
                                            <th className="px-2 py-1.5">Day</th>
                                            <th className="px-2 py-1.5">Date</th>
                                            <th className="px-2 py-1.5 text-center">In</th>
                                            <th className="px-2 py-1.5 text-center">Out</th>
                                            <th className="px-2 py-1.5 text-center">Brk</th>
                                            <th className="px-2 py-1.5 text-center">Tot</th>
                                            <th className="px-2 py-1.5 text-right">Stat</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyRecords.slice(7, 14).map(renderDayRow)}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* 4. Overtime & Earnings & 5. Attendance Bonus */}
                    <div className="grid grid-cols-2 gap-8 mb-6">
                        {/* Earnings Section */}
                        <div>
                            <h4 className="text-xs font-bold text-gray-900 uppercase border-b-2 border-gray-200 pb-2 mb-3">Earnings Breakdown</h4>
                            <div className="space-y-3">
                                <div className="flex justify-between items-center text-sm border-b border-gray-100 pb-2">
                                    <span className="text-gray-600">Base Pay</span>
                                    <span className="font-bold text-gray-900">{formatCurrency(record.base_salary)}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm border-b border-gray-100 pb-2">
                                    <div>
                                        <span className="text-gray-600 block">Overtime Pay</span>
                                        <span className="text-[10px] text-gray-400">{otHours.toFixed(1)} hrs @ {formatCurrency(hourlyRate * 1.5)}/hr</span>
                                    </div>
                                    <span className="font-bold text-gray-900">{formatCurrency(otAmount)}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm pt-1">
                                    <span className="font-bold text-gray-800">Gross Earnings</span>
                                    <span className="font-bold text-gray-900">{formatCurrency(record.base_salary + otAmount)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Display Only Bonus */}
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                            <div className="flex justify-between items-center mb-2">
                                <h4 className="text-xs font-bold text-gray-500 uppercase">Attendance Bonus (Display Only)</h4>
                            </div>
                            <div className="text-2xl font-bold text-gray-900 mb-1">{formatCurrency(attendanceBonus)}</div>
                            <div className="text-xs text-gray-500 mb-3">{presentDays} Present Days × ₹35</div>
                            <div className="text-[10px] bg-white border border-gray-200 text-gray-500 px-2 py-1 rounded inline-block font-medium uppercase tracking-wide">
                                Not Included in Final Pay
                            </div>
                        </div>
                    </div>

                    {/* 6. & 7. Deductions */}
                    <div className="mb-8">
                        <h4 className="text-xs font-bold text-gray-900 uppercase border-b-2 border-gray-200 pb-2 mb-3">Deductions</h4>
                        <div className="grid grid-cols-2 gap-8">
                            <div className="flex justify-between items-center text-sm border-b border-gray-100 pb-2">
                                <span className="text-gray-600">Advance Salary</span>
                                <span className="font-bold text-red-600">-{formatCurrency(advanceDeduction)}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm border-b border-gray-100 pb-2">
                                <div>
                                    <span className="text-gray-600 block">Loan EMI</span>
                                    <span className="text-[10px] text-gray-400">Balance Fwd: {formatCurrency(loanBalance)}</span>
                                </div>
                                <span className="font-bold text-red-600">-{formatCurrency(loanDeduction)}</span>
                            </div>
                        </div>
                    </div>

                    {/* 8. Final Pay Summary */}
                    <div className="mt-auto bg-gray-900 text-white p-6 rounded-xl flex items-center justify-between print:bg-black print:text-white print:rounded-none">
                        <div>
                            <div className="text-sm font-medium text-gray-400 uppercase tracking-widest">Total Net Payable</div>
                            <div className="text-[10px] text-gray-500 mt-1">Earnings - Deductions</div>
                        </div>
                        <div className="text-4xl font-black tracking-tight">
                            {formatCurrency(record.net_pay)}
                        </div>
                    </div>

                    {/* 9. Footer Note */}
                    <div className="mt-8 text-center border-t border-gray-100 pt-4">
                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">
                            This is a system generated payslip • MasterBusiness OS
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
};
