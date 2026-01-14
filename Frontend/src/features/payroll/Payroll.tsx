import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { useToast } from '../../components/ui/Toast';
import { getEmployees } from '../employees/employee.service';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, PayslipTotals } from './salary-utils';

// Icons for visual indicators
const MoonIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
);

const PlaneIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M22 2L11 13"></path>
        <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
    </svg>
);

interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    role: string;
    status: string;
    department: string;
    profile_picture?: string;
    per_day_salary?: number;
    base_salary?: number;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    loan_active?: boolean;
    loan_total_amount?: number;
    loan_balance_amount?: number;
}

// Helper: Get bi-weekly period
const getBiWeeklyPeriod = (offset: number = 0) => {
    const today = new Date();
    // Find start of current bi-weekly period (e.g., 1st and 16th of each month)
    const dayOfMonth = today.getDate();
    let periodStart: Date;

    if (dayOfMonth <= 15) {
        periodStart = new Date(today.getFullYear(), today.getMonth(), 1);
    } else {
        periodStart = new Date(today.getFullYear(), today.getMonth(), 16);
    }

    // Apply offset (each offset = 15 days)
    periodStart.setDate(periodStart.getDate() + (offset * 15));

    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + 13); // 14 days total

    // Week label
    const weekNum = periodStart.getDate() <= 15 ? 'Week 1-2' : 'Week 3-4';
    const monthName = periodStart.toLocaleString('default', { month: 'short' });

    return {
        start: periodStart,
        end: periodEnd,
        label: `${weekNum} • ${monthName} ${periodStart.getFullYear()}`,
        startStr: periodStart.toISOString().split('T')[0],
        endStr: periodEnd.toISOString().split('T')[0]
    };
};

export const Payroll: React.FC = () => {
    const { showToast } = useToast();

    // Period Navigation
    const [periodOffset, setPeriodOffset] = useState(0);
    const period = useMemo(() => getBiWeeklyPeriod(periodOffset), [periodOffset]);

    // Employees
    const [employees, setEmployees] = useState<UIEmployee[]>([]);
    const [selectedEmployee, setSelectedEmployee] = useState<UIEmployee | null>(null);
    const [loading, setLoading] = useState(true);

    // Daily Records
    const [dailyRecords, setDailyRecords] = useState<DailyWorkRecord[]>([]);

    // Adjustments
    const [advanceDeduction, setAdvanceDeduction] = useState(0);
    const [loanWeeklyDeduction, setLoanWeeklyDeduction] = useState(500);
    const [bonusAmount, setBonusAmount] = useState(0);

    // Loan State
    const [currentLoanBalance, setCurrentLoanBalance] = useState(0);
    const [initialLoanAmount, setInitialLoanAmount] = useState(0);

    // Finalization State
    const [isFinalized, setIsFinalized] = useState(false);

    // Load Employees
    useEffect(() => {
        const loadEmployees = async () => {
            setLoading(true);
            try {
                const res = await getEmployees();
                const list = Array.isArray(res) ? res : (res.data || []);
                const mapped = list.map((e: any) => ({
                    id: e.id || e._id,
                    name: `${e.first_name} ${e.last_name}`,
                    first_name: e.first_name,
                    last_name: e.last_name,
                    role: e.role,
                    status: e.status,
                    department: e.department || 'General',
                    profile_picture: e.profile_picture,
                    per_day_salary: e.per_day_salary,
                    base_salary: e.base_salary,
                    shift_start_time: e.shift_start_time,
                    shift_end_time: e.shift_end_time,
                    break_time: e.break_time,
                    loan_active: e.loan_active,
                    loan_total_amount: e.loan_total_amount,
                    loan_balance_amount: e.loan_balance_amount
                })).filter((e: UIEmployee) => e.status === 'ACTIVE');
                setEmployees(mapped);
                if (mapped.length > 0) {
                    setSelectedEmployee(mapped[0]);
                }
            } catch (err) {
                console.error(err);
                showToast('Failed to load employees', 'error');
            } finally {
                setLoading(false);
            }
        };
        loadEmployees();
    }, []);

    // Initialize records when employee or period changes
    useEffect(() => {
        if (selectedEmployee && period) {
            initializeRecords();
            // Reset adjustments
            setAdvanceDeduction(0);
            setBonusAmount(0);
            setIsFinalized(false);

            // Load loan info
            if (selectedEmployee.loan_active) {
                setCurrentLoanBalance(Number(selectedEmployee.loan_balance_amount || 0));
                setInitialLoanAmount(Number(selectedEmployee.loan_total_amount || 0));
            } else {
                setCurrentLoanBalance(0);
                setInitialLoanAmount(0);
            }
        }
    }, [selectedEmployee, period.startStr]);

    const getHourlyRate = (emp: UIEmployee) => {
        if (emp.per_day_salary) {
            return Number(emp.per_day_salary) / 9;
        } else if (emp.base_salary) {
            return (Number(emp.base_salary) / 26) / 9;
        }
        return 0;
    };

    const initializeRecords = () => {
        if (!selectedEmployee) return;

        const dates = generateDateRange(period.startStr, period.endStr);
        const rate = getHourlyRate(selectedEmployee);

        const records = dates.map(date => {
            const defaultStart = selectedEmployee.shift_start_time || '08:15';
            const defaultEnd = selectedEmployee.shift_end_time || '18:00';
            const defaultBreak = selectedEmployee.break_time || 60;

            return calculateDailyStats(date, defaultStart, defaultEnd, defaultBreak, false, rate);
        });

        setDailyRecords(records);
    };

    const updateRecord = (index: number, field: keyof DailyWorkRecord, value: any) => {
        if (isFinalized) return;

        setDailyRecords(prev => {
            const updated = [...prev];
            const old = updated[index];
            const newRec = { ...old, [field]: value };

            const rate = selectedEmployee ? getHourlyRate(selectedEmployee) : 0;
            const stats = calculateDailyStats(
                newRec.date,
                newRec.startTime,
                newRec.endTime,
                newRec.breakMinutes,
                newRec.isTravel,
                rate
            );

            updated[index] = stats;
            return updated;
        });
    };

    // Calculate Totals
    const totals: PayslipTotals = useMemo(() => {
        const rate = selectedEmployee ? getHourlyRate(selectedEmployee) : 0;

        let totalNormalHours = 0;
        let totalOTHours = 0;
        let totalBasicPay = 0;
        let totalOTPay = 0;

        dailyRecords.forEach(r => {
            totalNormalHours += r.normalHours;
            totalOTHours += r.otHours;
            totalBasicPay += r.normalHours * rate;
            totalOTPay += r.otHours * (rate * 1.5);
        });

        // Loan calculation
        const weeks = 2; // Bi-weekly = 2 weeks
        const totalLoanDeduction = loanWeeklyDeduction * weeks;
        const actualLoanDeduction = Math.min(totalLoanDeduction, currentLoanBalance);

        const grossPay = totalBasicPay + totalOTPay + bonusAmount;
        const netPay = grossPay - advanceDeduction - actualLoanDeduction;

        return {
            totalDays: dailyRecords.length,
            totalNormalHours,
            totalOTHours,
            totalBasicPay,
            totalOTPay,
            grossPay,
            netPay,
            advanceDeduction,
            loanDeduction: actualLoanDeduction,
            bonusAmount,
            loanBalanceForward: Math.max(0, currentLoanBalance - actualLoanDeduction),
            bonusBalanceForward: 0
        };
    }, [dailyRecords, advanceDeduction, loanWeeklyDeduction, bonusAmount, currentLoanBalance, selectedEmployee]);

    const handleFinalize = () => {
        if (!confirm('Finalize this payroll? This action cannot be undone.')) return;
        setIsFinalized(true);
        showToast('Payroll finalized successfully!', 'success');
    };

    const handleGeneratePDF = () => {
        // Placeholder for PDF generation
        showToast('PDF generation coming soon!', 'info');
    };

    return (
        <div className="h-full flex flex-col gap-6 pb-10">
            {/* Header */}
            <PageHeader
                title="Payroll"
                subtitle="Bi-weekly salary calculation and payslip generation"
                actions={
                    <div className="flex items-center gap-4">
                        {/* Period Navigator */}
                        <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-gray-200 shadow-sm">
                            <button
                                onClick={() => setPeriodOffset(p => p - 1)}
                                className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                            >
                                <Icons.ChevronDown className="w-5 h-5 rotate-90" />
                            </button>
                            <div className="text-center px-4 min-w-[180px]">
                                <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                                    {period.label}
                                </div>
                                <div className="text-sm font-bold text-gray-900 tabular-nums">
                                    {period.startStr} — {period.endStr}
                                </div>
                            </div>
                            <button
                                onClick={() => setPeriodOffset(p => p + 1)}
                                className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                            >
                                <Icons.ChevronRight className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Status Badge */}
                        {isFinalized ? (
                            <span className="px-3 py-1.5 bg-green-100 text-green-700 text-xs font-bold rounded-full flex items-center gap-1">
                                <Icons.Check className="w-3 h-3" /> Finalized
                            </span>
                        ) : (
                            <span className="px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-full">
                                Draft
                            </span>
                        )}
                    </div>
                }
            />

            {/* Main Content */}
            <div className="flex-1 flex gap-6 min-h-0">

                {/* Left: Employee Selector + Daily Log */}
                <div className="flex-1 flex flex-col gap-4 min-w-0">

                    {/* Employee Selector */}
                    <GlassCard className="p-4">
                        <div className="flex items-center gap-4">
                            <label className="text-sm font-bold text-gray-600">Employee:</label>
                            <select
                                value={selectedEmployee?.id || ''}
                                onChange={e => {
                                    const emp = employees.find(x => x.id === e.target.value);
                                    setSelectedEmployee(emp || null);
                                }}
                                disabled={isFinalized}
                                className="flex-1 bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all"
                            >
                                {employees.map(emp => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.name} — {emp.role}
                                    </option>
                                ))}
                            </select>

                            {selectedEmployee && (
                                <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
                                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-500 border border-gray-200 overflow-hidden">
                                        {selectedEmployee.profile_picture ? (
                                            <img src={selectedEmployee.profile_picture} className="w-full h-full object-cover" />
                                        ) : (
                                            selectedEmployee.first_name[0]
                                        )}
                                    </div>
                                    <div>
                                        <div className="font-bold text-gray-900 text-sm">{selectedEmployee.name}</div>
                                        <div className="text-xs text-gray-500">
                                            ₹{getHourlyRate(selectedEmployee).toFixed(0)}/hr
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </GlassCard>

                    {/* Daily Work Log Table */}
                    <GlassCard className="flex-1 flex flex-col min-h-0 overflow-hidden">
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                <Icons.Calendar className="w-4 h-4 text-blue-600" />
                                Daily Work Log
                            </h3>
                            <div className="text-xs text-gray-500 flex gap-4">
                                <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-yellow-400"></div> Overtime
                                </div>
                                <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-blue-400"></div> Travel
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            {loading ? (
                                <div className="p-12 text-center text-gray-400 animate-pulse">Loading...</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase border-b border-gray-100 sticky top-0 z-10">
                                        <tr>
                                            <th className="px-4 py-3 text-left">Date</th>
                                            <th className="px-4 py-3 text-left">Shift</th>
                                            <th className="px-4 py-3 text-center w-20">Break</th>
                                            <th className="px-4 py-3 text-center w-16">Type</th>
                                            <th className="px-4 py-3 text-right w-20">Hrs</th>
                                            <th className="px-4 py-3 text-right w-20">OT</th>
                                            <th className="px-4 py-3 text-right w-24">Earned</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {dailyRecords.map((rec, idx) => (
                                            <tr
                                                key={rec.date}
                                                className={`
                                                    group transition-colors
                                                    ${rec.otHours > 0 && !rec.isTravel ? 'bg-yellow-50/60 hover:bg-yellow-50' : ''}
                                                    ${rec.isTravel ? 'bg-blue-50/60 hover:bg-blue-50' : 'hover:bg-gray-50'}
                                                `}
                                            >
                                                <td className="px-4 py-2.5">
                                                    <div className="text-xs text-gray-400 uppercase font-bold">{rec.dayName}</div>
                                                    <div className="font-medium text-gray-900">{rec.date.split('-').slice(1).join('/')}</div>
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="time"
                                                            value={rec.startTime}
                                                            onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                                                            disabled={isFinalized}
                                                            className="bg-transparent border border-gray-200 rounded px-1.5 py-1 text-xs w-20 focus:bg-white disabled:opacity-50"
                                                        />
                                                        <span className="text-gray-300">→</span>
                                                        <input
                                                            type="time"
                                                            value={rec.endTime}
                                                            onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                                                            disabled={isFinalized}
                                                            className="bg-transparent border border-gray-200 rounded px-1.5 py-1 text-xs w-20 focus:bg-white disabled:opacity-50"
                                                        />
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2.5 text-center">
                                                    <input
                                                        type="number"
                                                        value={rec.breakMinutes}
                                                        onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                                                        disabled={isFinalized}
                                                        className="w-12 bg-transparent border-b border-gray-300 text-center text-xs focus:outline-none focus:border-blue-500 disabled:opacity-50"
                                                    />
                                                </td>
                                                <td className="px-4 py-2.5 text-center">
                                                    <button
                                                        onClick={() => updateRecord(idx, 'isTravel', !rec.isTravel)}
                                                        disabled={isFinalized}
                                                        className={`p-1.5 rounded-md transition-all disabled:opacity-50 ${rec.isTravel ? 'bg-blue-100 text-blue-600 shadow-sm' : 'text-gray-300 hover:bg-gray-100'}`}
                                                        title="Toggle Travel Day"
                                                    >
                                                        <PlaneIcon className="w-4 h-4" />
                                                    </button>
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-mono text-gray-600">
                                                    {rec.normalHours.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-2.5 text-right">
                                                    {rec.otHours > 0 ? (
                                                        <div className="inline-flex items-center gap-1 font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded text-xs">
                                                            <MoonIcon className="w-3 h-3" />
                                                            {rec.otHours.toFixed(2)}
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-300">—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-bold text-gray-900">
                                                    ₹{Math.round(rec.dailyEarnings).toLocaleString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </GlassCard>
                </div>

                {/* Right: Adjustments & Summary */}
                <div className="w-[380px] flex flex-col gap-4">

                    {/* Adjustments */}
                    <GlassCard className="p-5 space-y-5">
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wide border-b border-gray-100 pb-2">
                            Adjustments
                        </h3>

                        {/* Bonus */}
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Bonus</label>
                            <div className="relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</div>
                                <input
                                    type="number"
                                    value={bonusAmount}
                                    onChange={e => setBonusAmount(Number(e.target.value))}
                                    disabled={isFinalized}
                                    className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-green-600 focus:ring-2 focus:ring-green-500/20 outline-none disabled:opacity-50"
                                    placeholder="0"
                                />
                            </div>
                        </div>

                        {/* Advance */}
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Advance Deduction</label>
                            <div className="relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</div>
                                <input
                                    type="number"
                                    value={advanceDeduction}
                                    onChange={e => setAdvanceDeduction(Number(e.target.value))}
                                    disabled={isFinalized}
                                    className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-red-600 focus:ring-2 focus:ring-red-500/20 outline-none disabled:opacity-50"
                                    placeholder="0"
                                />
                            </div>
                        </div>

                        {/* Loan */}
                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 border-dashed">
                            <div className="flex justify-between items-center mb-3">
                                <span className="text-xs font-bold text-gray-900 uppercase">Loan Details</span>
                                <span className={`text-xs font-bold ${currentLoanBalance > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                                    {currentLoanBalance > 0 ? 'Active' : 'None'}
                                </span>
                            </div>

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
                                        disabled={isFinalized}
                                        className="bg-white border border-gray-200 rounded px-2 py-1 text-sm w-full font-bold disabled:opacity-50"
                                    />
                                </div>
                            </div>

                            <div className="bg-white p-2 rounded border border-gray-200 flex justify-between items-center">
                                <span className="text-xs text-gray-500">This Period</span>
                                <span className="text-sm font-bold text-red-600">−₹{totals.loanDeduction.toLocaleString()}</span>
                            </div>
                            <div className="text-[10px] text-gray-400 text-right mt-1">
                                Remaining: ₹{totals.loanBalanceForward.toLocaleString()}
                            </div>
                        </div>
                    </GlassCard>

                    {/* Summary */}
                    <GlassCard className="p-5 space-y-4 flex-1">
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wide border-b border-gray-100 pb-2">
                            Summary
                        </h3>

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

                        <div className="pt-3 border-t border-gray-100 space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-600">Basic Pay</span>
                                <span className="font-bold">₹{Math.round(totals.totalBasicPay).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-600">OT Pay (1.5×)</span>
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
                                    <span className="font-bold text-red-600">−₹{totals.advanceDeduction.toLocaleString()}</span>
                                </div>
                            )}
                            {totals.loanDeduction > 0 && (
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Loan Repayment</span>
                                    <span className="font-bold text-red-600">−₹{totals.loanDeduction.toLocaleString()}</span>
                                </div>
                            )}
                        </div>

                        <div className="pt-4 border-t border-gray-200">
                            <div className="flex justify-between items-end">
                                <div>
                                    <div className="text-xs text-gray-400 uppercase font-bold">Net Payable</div>
                                    <div className="text-xs text-gray-500">{totals.totalDays} Days</div>
                                </div>
                                <div className="text-3xl font-black text-gray-900">
                                    ₹{Math.round(totals.netPay).toLocaleString()}
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    {/* Actions */}
                    <div className="flex gap-3">
                        {!isFinalized ? (
                            <button
                                onClick={handleFinalize}
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"
                            >
                                <Icons.Check className="w-5 h-5" />
                                Finalize & Lock
                            </button>
                        ) : (
                            <button
                                onClick={handleGeneratePDF}
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-green-200 transition-all flex items-center justify-center gap-2"
                            >
                                <Icons.Reports className="w-5 h-5" />
                                Generate PDF
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
