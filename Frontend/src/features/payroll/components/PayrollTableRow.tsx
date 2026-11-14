import React from 'react';
import { Icons } from '../../../components/Icons';
import { LazyAvatar } from '../../../components/ui/LazyAvatar';
import { SortableRow } from '../../../components/ui/SortableRow';
import { formatDecimalAsTime } from '../salary-utils';
import { UIEmployee, PayrollEmployeeData, CalculatedEmployeeTotals } from '../types';

interface PayrollTableRowProps {
    emp: UIEmployee;
    totals: CalculatedEmployeeTotals;
    isPaid: boolean;
    payrollDataEmp?: PayrollEmployeeData;
    onViewPayslip: (emp: UIEmployee) => void;
    onEditTimesheet: (empId: string) => void;
    onTogglePaid: (empId: string) => void;
}

export const PayrollTableRow: React.FC<PayrollTableRowProps> = ({
    emp,
    totals,
    isPaid,
    payrollDataEmp,
    onViewPayslip,
    onEditTimesheet,
    onTogglePaid
}) => {
    return (
        <SortableRow key={emp.id} id={emp.id}>
            {/* Employee Avatar & Name */}
            <td className="px-4 py-5">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-dark-hover text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold border border-blue-100 dark:border-dark-border overflow-hidden shadow-sm hover:scale-105 transition-transform duration-300 flex-shrink-0">
                        <LazyAvatar
                            employeeId={emp.id}
                            name={emp.first_name || emp.name}
                            size={48}
                            variant="simple"
                            className="w-full h-full object-cover"
                        />
                    </div>
                    <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-dark-text text-sm truncate">{emp.name}</div>
                        <div className="text-xs font-bold text-slate-500 dark:text-dark-muted mt-0.5 truncate">{emp.role}</div>
                    </div>
                </div>
            </td>

            {/* Basic Gross */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-slate-900 dark:text-dark-text text-sm">₹{totals.grossPay.toLocaleString()}</div>
                <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">{totals.presentDays} Days</div>
            </td>

            {/* Overtime */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-amber-600 text-sm">
                    {totals.totalOTPay > 0 ? `+₹${totals.totalOTPay.toLocaleString()}` : '-'}
                </div>
                <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">
                    {totals.totalOTHours > 0 ? `${formatDecimalAsTime(totals.totalOTHours)} Hrs` : ''}
                </div>
            </td>

            {/* Advance */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-slate-700 dark:text-slate-300 text-sm">₹{totals.advanceDeduction.toLocaleString()}</div>
            </td>

            {/* Loan EMI */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-red-600 text-sm">
                    {totals.loanDeduction > 0 ? `-₹${totals.loanDeduction.toLocaleString()}` : '-'}
                </div>
            </td>

            {/* Manual Adjustments */}
            <td className="px-2 py-4 text-center">
                {(totals.manualAdditions > 0 || totals.manualDeductions > 0) ? (
                    <div className="flex flex-col items-center">
                        <span className={`text-sm font-black ${totals.manualAdditions > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {totals.manualAdditions > 0 ? '+' : '-'}₹{(totals.manualAdditions || totals.manualDeductions).toLocaleString()}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted max-w-[80px] truncate" title={payrollDataEmp?.manualReason}>
                            {payrollDataEmp?.manualReason || 'Misc'}
                        </span>
                    </div>
                ) : '-'}
            </td>

            {/* Bonus Progress */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-emerald-600 text-sm">
                    {payrollDataEmp?.bonus_amount_till_date ? `₹${payrollDataEmp.bonus_amount_till_date.toLocaleString()}` : '-'}
                </div>
                <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">
                    {payrollDataEmp?.total_present_days_till_date || 0} days
                </div>
            </td>

            {/* Net Payable */}
            <td className="px-2 py-4 text-center">
                <div className="font-black text-blue-600 text-sm">₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}</div>
            </td>

            {/* Status Badge */}
            <td className="px-2 py-4 text-center">
                {isPaid ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/30 shadow-sm">
                        Paid
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/30 shadow-sm">
                        Unpaid
                    </span>
                )}
            </td>

            {/* Action Buttons */}
            <td className="px-2 py-4 text-center">
                <div className="grid grid-cols-2 gap-1.5 w-[120px] mx-auto">
                    <button
                        onClick={() => onViewPayslip(emp)}
                        className="flex items-center justify-center gap-1 px-2 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900 rounded-lg transition-colors bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm"
                        title="View Payslip"
                    >
                        <Icons.Eye className="w-4 h-4" />
                        <span className="text-[10px] font-bold">View</span>
                    </button>
                    <button
                        onClick={() => onEditTimesheet(emp.id)}
                        className="flex items-center justify-center gap-1 px-2 py-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg transition-colors bg-white dark:bg-dark-card border border-blue-200 dark:border-blue-800/30 shadow-sm"
                        title="Edit Timesheet"
                    >
                        <Icons.Calendar className="w-4 h-4 -mt-0.5" />
                        <span className="text-[10px] font-bold">Edit</span>
                    </button>

                    {!isPaid ? (
                        <button
                            onClick={() => onTogglePaid(emp.id)}
                            className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:border-emerald-300 dark:hover:border-emerald-800/30 rounded-lg transition-all active:scale-95 bg-white dark:bg-dark-card border border-emerald-200 dark:border-emerald-800/30 shadow-sm"
                            title="Mark as Paid"
                        >
                            <Icons.Rupee className="w-4 h-4" />
                            <span className="text-[11px] font-bold uppercase tracking-wide">Pay Now</span>
                        </button>
                    ) : (
                        <button
                            onClick={() => onTogglePaid(emp.id)}
                            className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 text-slate-500 dark:text-dark-muted hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-200 dark:hover:border-red-800/30 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border shadow-sm group"
                            title="Revert to Unpaid"
                        >
                            <Icons.Check className="w-4 h-4 text-emerald-500 group-hover:hidden" />
                            <Icons.RotateCcw className="w-4 h-4 hidden group-hover:block" />
                            <span className="text-[11px] font-bold uppercase tracking-wide group-hover:hidden">Paid</span>
                            <span className="text-[11px] font-bold uppercase tracking-wide hidden group-hover:block">Revert</span>
                        </button>
                    )}
                </div>
            </td>
        </SortableRow>
    );
};
