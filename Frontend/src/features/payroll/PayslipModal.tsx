import React, { useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { PayrollRecord } from './payroll.service';
import { DailyWorkRecord } from './salary-utils';

interface PayslipModalProps {
    record: PayrollRecord; // Summary Record
    dailyRecords: DailyWorkRecord[]; // Detailed Records
    periodLabel: string;
    onClose: () => void;
    attendanceBonus?: number;
    presentDays?: number;
    advanceDeduction?: number;
    loanDeduction?: number;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
    record,
    dailyRecords = [],
    periodLabel,
    onClose,
    attendanceBonus,
    presentDays,
    advanceDeduction = 0,
    loanDeduction = 0
}) => {
    // Helper to format currency
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;

    // Group records into 2 weeks
    const weeks = useMemo(() => {
        const week1: DailyWorkRecord[] = [];
        const week2: DailyWorkRecord[] = [];

        dailyRecords.forEach((rec, index) => {
            if (index < 7) {
                week1.push(rec);
            } else {
                week2.push(rec);
            }
        });
        return { week1, week2 };
    }, [dailyRecords]);

    const renderDayRow = (day: DailyWorkRecord, index: number) => {
        const hasTime = day.startTime && day.endTime;
        const totalHrs = (day.normalHours + day.otHours).toFixed(1);

        return (
            <tr key={index} className="border-b border-gray-50 last:border-0 hover:bg-blue-50/30 transition-colors">
                <td className="py-2.5 px-3">
                    <div className="text-xs font-bold text-gray-800">{new Date(day.date).getDate().toString().padStart(2, '0')}.{new Date(day.date).toLocaleString('default', { month: 'short' })}</div>
                    <div className="text-[10px] text-gray-400 font-medium uppercase">{day.dayName}</div>
                </td>
                <td className="py-2.5 px-3 text-center text-xs text-gray-600 font-mono">
                    {day.startTime || '—'}
                </td>
                <td className="py-2.5 px-3 text-center text-xs text-gray-600 font-mono">
                    {day.endTime || '—'}
                </td>
                <td className="py-2.5 px-3 text-center text-xs text-gray-500">
                    {day.breakMinutes > 0 ? `${day.breakMinutes}m` : '—'}
                </td>
                <td className="py-2.5 px-3 text-center">
                    {hasTime ? (
                        <span className={`text-xs font-bold ${day.otHours > 0 ? 'text-amber-600' : 'text-gray-900'}`}>
                            {totalHrs}h
                        </span>
                    ) : (
                        <span className="text-xs text-gray-300">—</span>
                    )}
                </td>
                <td className="py-2.5 px-3 text-right">
                    {hasTime ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-50 text-green-700 border border-green-100 uppercase tracking-tight">
                            Present
                        </span>
                    ) : (
                        <span className="text-[10px] text-gray-300 font-medium uppercase">Off</span>
                    )}
                </td>
            </tr>
        );
    };

    // Calculate derived OT pay (Total Additions in record should be just OT now)
    // We will assume 'record.total_additions' passed from parent is ONLY OT.
    const otPay = record.total_additions;

    return (
        <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-6 overflow-y-auto print:p-0 print:bg-white print:static">
            <style>
                {`
                    @media print {
                        @page { size: A4; margin: 0; }
                        body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                        .print-hidden { display: none !important; }
                        .no-scrollbar::-webkit-scrollbar { display: none; }
                        .print-break-inside-avoid { break-inside: avoid; }
                    }
                `}
            </style>

            <div className="bg-white rounded-[24px] w-full max-w-[210mm] shadow-2xl border border-white/20 flex flex-col min-h-[297mm] overflow-hidden animate-in fade-in zoom-in-95 duration-200 print:shadow-none print:border-none print:rounded-none print:w-[210mm] print:h-[297mm] print:m-0">

                {/* Header */}
                <div className="flex items-center justify-between px-8 py-6 border-b border-gray-100 bg-white shrink-0 print:px-6 print:py-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-200 print:shadow-none print:border print:border-blue-600 print:text-blue-600 print:bg-white">
                            {record.first_name?.[0]}{record.last_name?.[0]}
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-gray-900 leading-tight">Payslip Statement</h3>
                            <div className="text-sm font-medium text-gray-500 mt-0.5">{record.first_name} {record.last_name} • {periodLabel}</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 print-hidden">
                        <div className={`px-3 py-1.5 rounded-full text-xs font-bold border ${record.status === 'PAID'
                                ? 'bg-green-50 text-green-700 border-green-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                            {record.status === 'PAID' ? 'PAID' : 'DRAFT'}
                        </div>
                        <button
                            onClick={() => window.print()}
                            className="w-9 h-9 flex items-center justify-center rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 transition-colors"
                            title="Print Payslip"
                        >
                            <Icons.Printer className="w-4 h-4" />
                        </button>
                        <button
                            onClick={onClose}
                            className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-50 hover:bg-gray-100 text-gray-500 transition-colors"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Body - Split View */}
                <div className="flex-1 overflow-hidden flex bg-gray-50/50 print:bg-white print:block">

                    {/* LEFT: Timesheet View (Scrollable) */}
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar border-r border-gray-200 bg-white print:overflow-visible print:h-auto print:border-none print:p-6 print:w-full">
                        <div className="space-y-8 print:space-y-4">
                            {/* Week 1 */}
                            <div className="space-y-3 print:break-inside-avoid">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Week 1</h4>
                                <div className="border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm ring-1 ring-black/5 print:border print:shadow-none print:rounded-lg">
                                    <table className="w-full text-left">
                                        <thead className="bg-gray-50 border-b border-gray-100 print:bg-gray-100">
                                            <tr>
                                                <th className="py-2 px-3 text-xs font-semibold text-gray-500">Date</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">In</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Out</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Brk</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Hrs</th>
                                                <th className="py-2 px-3 text-right text-xs font-semibold text-gray-500">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {weeks.week1.map(renderDayRow)}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Week 2 */}
                            <div className="space-y-3 print:break-inside-avoid">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Week 2</h4>
                                <div className="border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm ring-1 ring-black/5 print:border print:shadow-none print:rounded-lg">
                                    <table className="w-full text-left">
                                        <thead className="bg-gray-50 border-b border-gray-100 print:bg-gray-100">
                                            <tr>
                                                <th className="py-2 px-3 text-xs font-semibold text-gray-500">Date</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">In</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Out</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Brk</th>
                                                <th className="py-2 px-3 text-center text-xs font-semibold text-gray-500">Hrs</th>
                                                <th className="py-2 px-3 text-right text-xs font-semibold text-gray-500">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {weeks.week2.map(renderDayRow)}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* RIGHT: Financial Summary (Fixed) */}
                    <div className="w-[360px] bg-gray-50 p-8 flex flex-col gap-6 overflow-y-auto custom-scrollbar shrink-0 print:w-full print:bg-white print:p-6 print:overflow-visible print:h-auto print:border-t print:border-gray-200">

                        {/* Summary Card */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 print:shadow-none print:border print:rounded-lg">
                            <h4 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">Payment Details</h4>

                            <div className="space-y-3">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">Base Salary</span>
                                    <span className="font-semibold text-gray-900">{formatCurrency(record.base_salary)}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">Overtime Pay</span>
                                    <span className="font-semibold text-green-600">+{formatCurrency(otPay)}</span>
                                </div>

                                <div className="border-t border-gray-100 pt-3 space-y-3 mr-[-1px]">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">Advance Salary</span>
                                        <span className="font-medium text-red-600">-{formatCurrency(advanceDeduction)}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">Active Loan EMI</span>
                                        <span className="font-medium text-red-600">-{formatCurrency(loanDeduction)}</span>
                                    </div>
                                </div>

                                <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
                                    <span className="text-base font-bold text-gray-900">Total Net Pay</span>
                                    <span className="text-xl font-black text-gray-900">{formatCurrency(record.net_pay)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Attendance Bonus - DISPLAY ONLY */}
                        {attendanceBonus && attendanceBonus > 0 ? (
                            <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-2xl border border-green-100 shadow-sm relative overflow-hidden group print:shadow-none print:border print:rounded-lg print:bg-white print:border-green-200">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-green-200/20 to-emerald-200/20 rounded-bl-full translate-x-4 -translate-y-4 group-hover:scale-110 transition-transform print:hidden" />

                                <div className="relative z-10">
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="text-xs font-bold text-green-800 uppercase tracking-widest">Attendance Bonus</h4>
                                        <Icons.Rupee className="w-4 h-4 text-green-600" />
                                    </div>
                                    <div className="flex items-baseline gap-1 mb-1">
                                        <span className="text-2xl font-black text-gray-900">{formatCurrency(attendanceBonus)}</span>
                                    </div>
                                    <div className="text-xs text-green-700 font-medium">
                                        {presentDays} Days × ₹35 Daily Bonus
                                    </div>
                                    <div className="mt-3 text-[10px] text-green-800/60 bg-white/60 px-2 py-1 rounded-md inline-block font-semibold border border-green-100/50 print:bg-gray-50 print:text-gray-600 print:border-gray-200">
                                        Display Only • Not in Net Pay
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {/* Footer Info */}
                        <div className="text-center print:mt-8">
                            <p className="text-xs text-gray-400">
                                Generated automatically by MasterBusiness OS. <br />
                                This is a computer-generated payslip.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
