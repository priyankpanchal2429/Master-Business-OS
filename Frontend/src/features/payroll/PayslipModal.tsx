import React from 'react';
import { Icons } from '../../components/Icons';
import { PayrollRecord } from './payroll.service';

interface PayslipModalProps {
    record: PayrollRecord;
    periodLabel: string;
    onClose: () => void;
    attendanceBonus?: number;
    presentDays?: number;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({ record, periodLabel, onClose, attendanceBonus, presentDays }) => {
    // Helper to format currency
    const formatCurrency = (amount: number) => `₹${Number(amount).toLocaleString()}`;

    // Calculated derived values (if backend sent 0 defaults)
    const earnings = [
        { label: 'Base Salary', amount: record.base_salary },
        { label: 'Other Allowances', amount: record.total_additions },
    ].filter(i => i.amount > 0);

    const deductions = [
        { label: 'Tax & PF', amount: record.total_deductions },
    ].filter(i => i.amount > 0);

    const totalEarnings = record.base_salary + record.total_additions;
    const totalDeductions = record.total_deductions;

    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-gray-100 flex flex-col animate-in fade-in zoom-in">

                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Icons.Reports className="w-5 h-5 text-blue-600" />
                            Payslip
                        </h3>
                        <p className="text-sm text-gray-500 mt-0.5">{periodLabel} • {record.status}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-500 transition-colors"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6">
                    {/* Employee Info */}
                    <div className="flex items-center gap-4 p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-lg">
                            {record.first_name[0]}{record.last_name[0]}
                        </div>
                        <div>
                            <div className="font-bold text-gray-900 text-lg">{record.first_name} {record.last_name}</div>
                            <div className="text-sm text-gray-500 flex gap-2">
                                <span>{record.job_title}</span>
                                <span>•</span>
                                <span>{record.department}</span>
                            </div>
                        </div>
                    </div>

                    {/* Financials Grid */}
                    <div className="grid grid-cols-2 gap-8">
                        {/* Earnings */}
                        <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Earnings</h4>
                            <div className="space-y-2">
                                {earnings.map((item, i) => (
                                    <div key={i} className="flex justify-between text-sm">
                                        <span className="text-gray-600">{item.label}</span>
                                        <span className="font-medium text-gray-900">{formatCurrency(item.amount)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="pt-2 border-t border-dashed border-gray-200 flex justify-between text-sm font-bold">
                                <span className="text-gray-900">Total Earnings</span>
                                <span className="text-green-600">{formatCurrency(totalEarnings)}</span>
                            </div>
                        </div>

                        {/* Deductions */}
                        <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Deductions</h4>
                            {deductions.length > 0 ? (
                                <div className="space-y-2">
                                    {deductions.map((item, i) => (
                                        <div key={i} className="flex justify-between text-sm">
                                            <span className="text-gray-600">{item.label}</span>
                                            <span className="font-medium text-red-600">-{formatCurrency(item.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-sm text-gray-400 italic">No deductions</div>
                            )}
                            <div className="pt-2 border-t border-dashed border-gray-200 flex justify-between text-sm font-bold">
                                <span className="text-gray-900">Total Deductions</span>
                                <span className="text-red-600">-{formatCurrency(totalDeductions)}</span>
                            </div>
                        </div>

                        {/* Attendance Bonus - DISPLAY ONLY */}
                        {attendanceBonus && attendanceBonus > 0 ? (
                            <div className="space-y-3 col-span-2 border-t border-dashed border-gray-200 pt-4">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Additional Information</h4>
                                <div className="p-3 bg-gray-50 rounded-lg flex justify-between items-center">
                                    <div>
                                        <div className="text-sm font-bold text-gray-700">Attendance Bonus</div>
                                        <div className="text-xs text-gray-400 mt-0.5">{presentDays} days × ₹35 (Paid seperately)</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-bold text-green-600">{formatCurrency(attendanceBonus)}</div>
                                        <div className="text-[10px] text-gray-400 italic">Not included in Final Pay</div>
                                    </div>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                {/* Footer / Net Pay */}
                <div className="p-6 bg-gray-50 rounded-b-2xl border-t border-gray-200 flex items-center justify-between">
                    <div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Net Pay Transfer</div>
                        <div className="text-sm text-gray-400">Via Bank Transfer</div>
                    </div>
                    <div className="text-3xl font-bold text-gray-900">
                        {formatCurrency(record.net_pay)}
                    </div>
                </div>
            </div>
        </div>
    );
};
