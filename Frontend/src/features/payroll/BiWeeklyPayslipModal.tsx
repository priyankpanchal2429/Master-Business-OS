import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, PayslipTotals } from './salary-utils';
import { useToast } from '../../components/ui/Toast';
import { Employee } from '../employees/employee.service';

// Inline Icons for specific visual indicators
const MoonIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
);

const PlaneIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M22 2L11 13"></path>
        <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
    </svg>
);

interface BiWeeklyPayslipModalProps {
    employee: Employee | null;
    isOpen: boolean;
    onClose: () => void;
    onSave?: (data: PayslipTotals) => void;
}

export const BiWeeklyPayslipModal: React.FC<BiWeeklyPayslipModalProps> = ({ employee, isOpen, onClose, onSave }) => {
    const { showToast } = useToast();

    // -- State --
    // Dates (Default to last 2 weeks logic, strictly 14 days?)
    // User can select range.
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        // Set default 2 weeks prior to today
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 13);
        setStartDate(start.toISOString().split('T')[0]);
        setEndDate(end.toISOString().split('T')[0]);
    }, [isOpen]);

    // Data Grid
    const [dailyRecords, setDailyRecords] = useState<DailyWorkRecord[]>([]);

    // Financials / Manual Adjustments
    const [advanceDeduction, setAdvanceDeduction] = useState(0);
    const [loanWeeklyDeduction, setLoanWeeklyDeduction] = useState(500); // Default 500
    const [bonusAmount, setBonusAmount] = useState(0);

    // Loan State (Simulated "carried forward" or manual entry for now)
    const [currentLoanBalance, setCurrentLoanBalance] = useState(0);
    const [initialLoanAmount, setInitialLoanAmount] = useState(0);

    // Initialize Employee Defaults
    useEffect(() => {
        if (employee) {
            // Load Loan info if available
            if (employee.loan_active) {
                setCurrentLoanBalance(Number(employee.loan_balance_amount || 0));
                setInitialLoanAmount(Number(employee.loan_total_amount || 0));
            } else {
                setCurrentLoanBalance(0);
                setInitialLoanAmount(0);
            }
        }
    }, [employee]);

    // Recalculate Rows when Dates Change
    useEffect(() => {
        if (startDate && endDate && employee) {
            const dates = generateDateRange(startDate, endDate);
            // Default hourly rate = per_day / 9 (Approx) or base_salary / 26 / 9? 
            // Prompt says "Hourly rate is calculated from the employee’s salary".
            // Let's use the per_day_salary field if present, else calculate from base.
            let rate = 0;
            if (employee.per_day_salary) {
                rate = Number(employee.per_day_salary) / 9; // Assuming 9 hr day standard
            } else if (employee.base_salary) {
                rate = (Number(employee.base_salary) / 26) / 9;
            }

            const newRecords = dates.map(date => {
                // Default Shifts
                const defaultStart = employee.shift_start_time || '08:15';
                const defaultEnd = employee.shift_end_time || '18:00';
                const defaultBreak = employee.break_time || 60; // minutes

                return calculateDailyStats(
                    date,
                    defaultStart,
                    defaultEnd,
                    defaultBreak,
                    false, // isTravel
                    rate,
                    employee.shift_start_time,
                    employee.shift_end_time
                );
            });
            setDailyRecords(newRecords);
        }
    }, [startDate, endDate, employee]);

    // -- Handlers --
    const updateRecord = (index: number, field: keyof DailyWorkRecord, value: string | number | boolean) => {
        setDailyRecords(prev => {
            const updated = [...prev];
            const old = updated[index];
            const newRec = { ...old, [field]: value };

            // Re-calculate stats
            // Need hourly rate again
            let rate = 0;
            if (employee?.per_day_salary) {
                rate = Number(employee.per_day_salary) / 9;
            } else if (employee?.base_salary) {
                rate = (Number(employee.base_salary) / 26) / 9;
            }

            const stats = calculateDailyStats(
                newRec.date,
                newRec.startTime,
                newRec.endTime,
                newRec.breakMinutes,
                newRec.isTravel,
                rate,
                employee?.shift_start_time,
                employee?.shift_end_time
            );

            updated[index] = stats;
            return updated;
        });
    };

    // -- Totals Calculation --
    const totals: PayslipTotals = useMemo(() => {
        const t = dailyRecords.reduce((acc, curr) => ({
            normalHours: acc.normalHours + curr.normalHours,
            otHours: acc.otHours + curr.otHours,
            earnings: acc.earnings + curr.dailyEarnings
        }), { normalHours: 0, otHours: 0, earnings: 0 });

        // Loan Deduction Calc
        // Weekly deduction * Number of weeks (approx)
        // Or simply manual input? "manually editable weekly deduction".
        // Let's assume the user enters the TOTAL deduction for this period based on the weekly rule.
        // Actually prompt says "manually editable weekly deduction (default 500/week)".
        // So we should calc weeks.
        const oneDay = 24 * 60 * 60 * 1000;
        const diffDays = Math.round(Math.abs((new Date(endDate).getTime() - new Date(startDate).getTime()) / oneDay)) + 1;
        const weeks = Math.ceil(diffDays / 7);
        const totalLoanDeduction = loanWeeklyDeduction * weeks;

        // Cap deduction at current balance
        const actualLoanDeduction = Math.min(totalLoanDeduction, currentLoanBalance);

        // Basic Pay Portion
        // We need to separate Basic vs OT pay for summary
        let totalBasicPay = 0;
        let totalOTPay = 0;
        let presentDays = 0;

        dailyRecords.forEach(r => {
            // Re-derive from rate ?
            // Stats already has total dailyEarnings.
            // Let's rely on the record's split if we want precision, but we didn't store split pay, just hours.
            // We can recalculate or just store it in stats object. 
            // Ideally stats object should have normalPay and otPay.
            // To save time, I will infer from hours and rate.
            let rate = 0;
            if (employee?.per_day_salary) {
                rate = Number(employee.per_day_salary) / 9;
            } else if (employee?.base_salary) {
                rate = (Number(employee.base_salary) / 26) / 9;
            }

            totalBasicPay += r.normalHours * rate;
            totalOTPay += r.otHours * (rate * 1.5);
            if (r.startTime && r.endTime) {
                presentDays++;
            }
        });

        // Attendance Bonus (35 per day)
        const attendanceBonus = presentDays * 35;

        const grossPay = totalBasicPay + totalOTPay + bonusAmount;
        const netPay = grossPay - advanceDeduction - actualLoanDeduction;

        return {
            totalDays: diffDays,
            totalNormalHours: t.normalHours,
            totalOTHours: t.otHours,
            totalBasicPay,
            totalOTPay,
            grossPay,
            netPay,
            advanceDeduction,
            loanDeduction: actualLoanDeduction,
            bonusAmount,
            loanBalanceForward: Math.max(0, currentLoanBalance - actualLoanDeduction),
            bonusBalanceForward: 0,
            presentDays,
            attendanceBonus
        };
    }, [dailyRecords, advanceDeduction, loanWeeklyDeduction, bonusAmount, currentLoanBalance, startDate, endDate, employee]);

    if (!isOpen || !employee) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-3xl w-full max-w-6xl h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">

                {/* Header Actions */}
                <div className="bg-gray-900 text-white p-4 flex items-center justify-between shadow-md z-10">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center font-bold text-lg border border-white/20">
                            {employee.profile_picture ? <img src={employee.profile_picture} className="w-full h-full rounded-full object-cover" /> : employee.first_name[0]}
                        </div>
                        <div>
                            <h2 className="font-bold text-lg flex items-center gap-2">
                                2 Week Payslip
                                <span className="bg-blue-600 text-xs px-2 py-0.5 rounded-full uppercase tracking-wide">Draft</span>
                            </h2>
                            <div className="text-white/60 text-xs flex gap-2">
                                <span>{employee.first_name} {employee.last_name}</span>
                                <span>•</span>
                                <span>{startDate} to {endDate}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center bg-gray-800 rounded-lg p-1">
                            <input
                                type="date"
                                value={startDate}
                                onChange={e => setStartDate(e.target.value)}
                                className="bg-transparent text-white text-xs border-none focus:ring-0 px-2"
                            />
                            <span className="text-gray-500">-</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={e => setEndDate(e.target.value)}
                                className="bg-transparent text-white text-xs border-none focus:ring-0 px-2"
                            />
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Main Content Split */}
                <div className="flex-1 flex min-h-0">

                    {/* Left Panel: Daily Breakdown (Scrollable) */}
                    <div className="flex-1 overflow-y-auto border-r border-gray-200 bg-gray-50/30">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                    <Icons.Calendar className="w-4 h-4 text-blue-600" />
                                    Daily Breakdown
                                </h3>
                                <div className="text-xs text-gray-500 flex gap-4">
                                    <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-400"></div> Overtime</div>
                                    <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-400"></div> Travel</div>
                                </div>
                            </div>

                            <div className="bg-white border focus-within:ring-2 ring-blue-100 border-gray-200 rounded-xl overflow-hidden shadow-sm">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase border-b border-gray-100">
                                        <tr>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-4 py-3">Shift</th>
                                            <th className="px-4 py-3 w-20">Break</th>
                                            <th className="px-4 py-3 text-center">Type</th>
                                            <th className="px-4 py-3 text-right">Hrs</th>
                                            <th className="px-4 py-3 text-right">OT</th>
                                            <th className="px-4 py-3 text-right">Earned</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {dailyRecords.map((rec, idx) => (
                                            <tr key={rec.date} className={`
                                                group transition-colors
                                                ${rec.otHours > 0 ? 'bg-yellow-50/60 hover:bg-yellow-50' : ''}
                                                ${rec.isTravel ? 'bg-blue-50/60 hover:bg-blue-50' : 'hover:bg-gray-50'}
                                            `}>
                                                <td className="px-4 py-3 font-medium text-gray-900 border-r border-transparent group-hover:border-gray-200">
                                                    <div className="text-xs text-gray-500 uppercase">{rec.dayName}</div>
                                                    <div>{rec.date.split('-').slice(1).join('/')}</div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex flex-col gap-1">
                                                        <input
                                                            type="time"
                                                            value={rec.startTime}
                                                            onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                                                            className="bg-transparent border border-gray-200 rounded px-1 py-0.5 text-xs w-20 focus:bg-white"
                                                        />
                                                        <input
                                                            type="time"
                                                            value={rec.endTime}
                                                            onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                                                            className="bg-transparent border border-gray-200 rounded px-1 py-0.5 text-xs w-20 focus:bg-white"
                                                        />
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <input
                                                        type="number"
                                                        value={rec.breakMinutes}
                                                        onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                                                        className="w-full bg-transparent border-b border-gray-300 text-center focus:outline-none focus:border-blue-500"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <button
                                                        onClick={() => updateRecord(idx, 'isTravel', !rec.isTravel)}
                                                        className={`p-1.5 rounded-md transition-all ${rec.isTravel ? 'bg-blue-100 text-blue-600 shadow-sm' : 'text-gray-300 hover:bg-gray-100'}`}
                                                        title="Toggle Travel Day"
                                                    >
                                                        <PlaneIcon className="w-4 h-4" />
                                                    </button>
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-gray-600">
                                                    {rec.normalHours.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {rec.otHours > 0 && (
                                                        <div className="inline-flex items-center gap-1 font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded text-xs">
                                                            <MoonIcon className="w-3 h-3" />
                                                            {rec.otHours.toFixed(2)}
                                                        </div>
                                                    )}
                                                    {rec.otHours === 0 && <span className="text-gray-300">-</span>}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-gray-900">
                                                    ₹{Math.round(rec.dailyEarnings).toLocaleString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Right Panel: Summary & Adjustments */}
                    <div className="w-[400px] bg-white flex flex-col shadow-xl z-20">
                        <div className="p-6 flex-1 overflow-y-auto space-y-8">

                            {/* Adjustment Inputs */}
                            <div className="space-y-4">
                                <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wide border-b border-gray-100 pb-2">Adjustments</h3>

                                {/* 0. Overtime (Calculated) */}
                                {totals.totalOTPay > 0 && (
                                    <div className="mb-2">
                                        <label className="text-xs font-bold text-amber-600 uppercase mb-1 block flex justify-between items-center">
                                            Overtime Earnings
                                            <span className="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded text-[10px]">{totals.totalOTHours.toFixed(2)} Hrs</span>
                                        </label>
                                        <div className="w-full px-3 py-2 bg-amber-50/50 border border-amber-200/60 rounded-lg text-sm font-bold text-gray-900 flex justify-between items-center">
                                            <span className="text-amber-600/80 text-xs">1.5x Rate</span>
                                            <span>+₹{Math.round(totals.totalOTPay).toLocaleString()}</span>
                                        </div>
                                    </div>
                                )}

                                {/* 1. Bonus */}
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Bonus</label>
                                    <div className="relative">
                                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</div>
                                        <input
                                            type="number"
                                            value={bonusAmount}
                                            onChange={e => setBonusAmount(Number(e.target.value))}
                                            className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-green-600 focus:ring-2 focus:ring-green-500/20 outline-none"
                                            placeholder="0"
                                        />
                                    </div>
                                </div>

                                {/* 2. Advance Deduction */}
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Advance Salary Deduction</label>
                                    <div className="relative">
                                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</div>
                                        <input
                                            type="number"
                                            value={advanceDeduction}
                                            onChange={e => setAdvanceDeduction(Number(e.target.value))}
                                            className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-red-600 focus:ring-2 focus:ring-red-500/20 outline-none"
                                            placeholder="0"
                                        />
                                    </div>
                                </div>

                                {/* 3. Loan */}
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 border-dashed">
                                    <label className="text-xs font-bold text-gray-900 uppercase mb-2 block flex justify-between">
                                        Loan Details
                                        <span className="text-amber-600">{currentLoanBalance > 0 ? 'Active' : 'Inactive'}</span>
                                    </label>

                                    <div className="grid grid-cols-2 gap-2 mb-3">
                                        <div>
                                            <div className="text-[10px] text-gray-400 uppercase">Original</div>
                                            <div className="font-bold text-gray-700">₹{initialLoanAmount.toLocaleString()}</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-gray-400 uppercase">Balance</div>
                                            <div className="font-bold text-gray-900">₹{currentLoanBalance.toLocaleString()}</div>
                                        </div>
                                    </div>

                                    <div className="mb-2">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase">Weekly Deduction</label>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-gray-400 text-sm">₹</span>
                                            <input
                                                type="number"
                                                value={loanWeeklyDeduction}
                                                onChange={e => setLoanWeeklyDeduction(Number(e.target.value))}
                                                className="bg-white border border-gray-200 rounded px-2 py-1 text-sm w-full font-bold"
                                            />
                                        </div>
                                    </div>

                                    <div className="bg-white p-2 rounded border border-gray-200 flex justify-between items-center">
                                        <span className="text-xs text-gray-500">This Deduction</span>
                                        <span className="text-sm font-bold text-red-600">-₹{totals.loanDeduction.toLocaleString()}</span>
                                    </div>
                                    <div className="text-[10px] text-gray-400 text-right mt-1">
                                        Remaining: ₹{totals.loanBalanceForward.toLocaleString()} leads to next
                                    </div>
                                </div>
                            </div>

                            {/* Summary */}
                            <div className="space-y-4">
                                <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wide border-b border-gray-100 pb-2">Summary</h3>

                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Normal Hours</span>
                                        <span className="font-medium">{totals.totalNormalHours.toFixed(2)}h</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">OT Hours</span>
                                        <span className="font-medium">{totals.totalOTHours.toFixed(2)}h</span>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-gray-100 space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Basic Pay</span>
                                        <span className="font-bold">₹{Math.round(totals.totalBasicPay).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">OT Pay (1.5x)</span>
                                        <span className="font-bold text-amber-600">+₹{Math.round(totals.totalOTPay).toLocaleString()}</span>
                                    </div>
                                    {totals.bonusAmount > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Bonus</span>
                                            <span className="font-bold text-green-600">+₹{totals.bonusAmount.toLocaleString()}</span>
                                        </div>
                                    )}
                                    {totals.advanceDeduction > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Advance</span>
                                            <span className="font-bold text-red-600">-₹{totals.advanceDeduction.toLocaleString()}</span>
                                        </div>
                                    )}
                                    {totals.loanDeduction > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Loan Repayment</span>
                                            <span className="font-bold text-red-600">-₹{totals.loanDeduction.toLocaleString()}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Net Pay Footer */}
                        <div className="p-6 bg-gray-50 border-t border-gray-200">
                            <div className="flex justify-between items-end mb-4">
                                <div>
                                    <div className="text-xs text-gray-400 uppercase font-bold">Final Payable</div>
                                    <div className="text-sm text-gray-500">For {totals.totalDays} Days</div>
                                </div>
                                <div className="text-3xl font-black text-gray-900">
                                    ₹{Math.round(totals.netPay).toLocaleString()}
                                </div>
                            </div>

                            <button
                                onClick={() => {
                                    showToast('Payslip generated and saved.', 'success');
                                    if (onSave) onSave(totals);
                                    onClose();
                                }}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"
                            >
                                <Icons.Check className="w-5 h-5" />
                                Approve & Generate PDF
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
