import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { useToast } from '../../components/ui/Toast';
import { getEmployees } from '../employees/employee.service';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, PayslipTotals } from './salary-utils';

// Icons for visual indicators
const MoonIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
);

const PlaneIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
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

// Advance Entry interface for multiple advances
interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

// Generates time options in 30-minute increments
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
    const totalMinutes = i * 30;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    const date = new Date();
    date.setHours(hour, minute);
    return {
        value: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`,
        label: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    };
});

// Helper: Calculate 2nd Saturday of the period
const getSecondSaturday = (periodStart: Date): Date => {
    let saturdayCount = 0;
    let currentDate = new Date(periodStart);

    while (saturdayCount < 2) {
        if (currentDate.getDay() === 6) { // Saturday
            saturdayCount++;
            if (saturdayCount === 2) {
                return new Date(currentDate);
            }
        }
        currentDate.setDate(currentDate.getDate() + 1);
    }
    return currentDate;
};

// Helper to format local date as YYYY-MM-DD
const toLocalISO = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// Helper: Get bi-weekly period
const getBiWeeklyPeriod = (offset: number = 0) => {
    const today = new Date();
    const dayOfMonth = today.getDate();
    let periodStart: Date;

    // Current period: 5th to 18th
    if (dayOfMonth >= 5 && dayOfMonth <= 18) {
        periodStart = new Date(today.getFullYear(), today.getMonth(), 5);
    } else if (dayOfMonth < 5) {
        // Before 5th - show previous month's 19th onwards period
        periodStart = new Date(today.getFullYear(), today.getMonth() - 1, 19);
    } else {
        // After 18th - show 19th onwards period
        periodStart = new Date(today.getFullYear(), today.getMonth(), 19);
    }

    // Apply offset
    periodStart.setDate(periodStart.getDate() + (offset * 14));

    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + 13);

    const payDate = getSecondSaturday(periodStart);

    const weekNum = periodStart.getDate() <= 15 ? 'Week 1-2' : 'Week 3-4';
    const monthName = periodStart.toLocaleString('default', { month: 'short' });

    return {
        start: periodStart,
        end: periodEnd,
        payDate,
        label: `${weekNum} • ${monthName} ${periodStart.getFullYear()}`,
        startStr: toLocalISO(periodStart),
        endStr: toLocalISO(periodEnd),
        payDateStr: toLocalISO(payDate)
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
    const [advanceEntries, setAdvanceEntries] = useState<AdvanceEntry[]>([]);
    const [loanWeeklyDeduction, setLoanWeeklyDeduction] = useState(500);
    const [bonusAmount, setBonusAmount] = useState(0);

    // New Advance Form State
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate, setNewAdvanceDate] = useState(toLocalISO(new Date()));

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

    useEffect(() => {
        if (selectedEmployee && period) {
            initializeRecords();
            setAdvanceEntries([]);
            setBonusAmount(0);
            setIsFinalized(false);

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

        const weeks = 2;
        const totalLoanDeduction = loanWeeklyDeduction * weeks;
        const actualLoanDeduction = Math.min(totalLoanDeduction, currentLoanBalance);

        // Calculate total advance deduction from entries
        const totalAdvanceDeduction = advanceEntries.reduce((sum, entry) => sum + entry.amount, 0);

        const grossPay = totalBasicPay + totalOTPay + bonusAmount;
        const netPay = grossPay - totalAdvanceDeduction - actualLoanDeduction;

        return {
            totalDays: dailyRecords.length,
            totalNormalHours,
            totalOTHours,
            totalBasicPay,
            totalOTPay,
            grossPay,
            netPay,
            advanceDeduction: totalAdvanceDeduction,
            loanDeduction: actualLoanDeduction,
            bonusAmount,
            loanBalanceForward: Math.max(0, currentLoanBalance - actualLoanDeduction),
            bonusBalanceForward: 0
        };
    }, [dailyRecords, advanceEntries, loanWeeklyDeduction, bonusAmount, currentLoanBalance, selectedEmployee]);

    const handleFinalize = () => {
        if (!confirm('Finalize this payroll? This action cannot be undone.')) return;
        setIsFinalized(true);
        showToast('Payroll finalized successfully!', 'success');
    };

    const handleGeneratePDF = () => {
        showToast('PDF generation coming soon!', 'info');
    };

    // Section Title Component
    const SectionTitle = ({ icon: Icon, title }: { icon: React.FC<any>; title: string }) => (
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-gray-100">
            <div className="p-1.5 bg-blue-50 rounded-lg">
                <Icon className="w-4 h-4 text-blue-600" />
            </div>
            <h3 className="font-bold text-gray-800 text-sm tracking-wide">{title}</h3>
        </div>
    );

    return (
        <div className="min-h-screen flex flex-col gap-6 pb-10">
            {/* ═══════════════════════════════════════════════════════════════════════
                HEADER: Period Selector + Employee Selector
            ═══════════════════════════════════════════════════════════════════════ */}
            <div className="flex-shrink-0">
                <PageHeader
                    title="Payroll"
                    subtitle="Bi-weekly salary calculation and payslip generation"
                />

                {/* Control Bar */}
                <div className="mt-4 flex items-stretch gap-6">
                    {/* Period Selector */}
                    <div className="flex items-center bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <button
                            onClick={() => setPeriodOffset(p => p - 1)}
                            className="px-3 py-4 hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors border-r border-gray-100 self-stretch"
                        >
                            <Icons.ChevronDown className="w-4 h-4 rotate-90" />
                        </button>
                        <div className="px-5 py-2 text-center min-w-[220px]">
                            <div className="text-[10px] font-bold text-blue-600 uppercase tracking-widest leading-none mb-1">
                                {period.label}
                            </div>
                            <div className="text-lg font-black text-gray-900 tabular-nums leading-tight mb-0.5">
                                {new Date(period.startStr).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })} — {new Date(period.endStr).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                            </div>
                            <div className="text-[10px] font-bold text-gray-400 leading-none">
                                Pay Date: <span className="text-green-600">{new Date(period.payDateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}</span>
                            </div>
                        </div>
                        <button
                            onClick={() => setPeriodOffset(p => p + 1)}
                            className="px-3 py-4 hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors border-l border-gray-100 self-stretch"
                        >
                            <Icons.ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Employee Selector */}
                    <div className="flex-1 flex items-center gap-4 bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-2">
                        <div className="flex items-center gap-3 flex-1">
                            {selectedEmployee && (
                                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center font-bold text-blue-600 text-lg border border-blue-200 overflow-hidden flex-shrink-0">
                                    {selectedEmployee.profile_picture ? (
                                        <img src={selectedEmployee.profile_picture} className="w-full h-full object-cover" />
                                    ) : (
                                        selectedEmployee.first_name[0]
                                    )}
                                </div>
                            )}
                            <select
                                value={selectedEmployee?.id || ''}
                                onChange={e => {
                                    const emp = employees.find(x => x.id === e.target.value);
                                    setSelectedEmployee(emp || null);
                                }}
                                disabled={isFinalized}
                                className="flex-1 bg-transparent border-none text-gray-900 font-bold text-base focus:ring-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {employees.map(emp => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.name} — {emp.role}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {selectedEmployee && (
                            <div className="flex items-center gap-4 pl-4 border-l border-gray-200 text-sm">
                                <div>
                                    <span className="text-gray-400">Rate:</span>
                                    <span className="ml-1 font-bold text-gray-900">₹{getHourlyRate(selectedEmployee).toFixed(0)}/hr</span>
                                </div>
                                <div>
                                    <span className="text-gray-400">Dept:</span>
                                    <span className="ml-1 font-medium text-gray-700">{selectedEmployee.department}</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center">
                        {isFinalized ? (
                            <div className="px-3 py-1.5 bg-green-100 text-green-700 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap">
                                <Icons.Check className="w-3.5 h-3.5" /> Finalized
                            </div>
                        ) : (
                            <div className="px-3 py-1.5 bg-amber-100 text-amber-700 rounded-full text-xs font-bold shadow-sm whitespace-nowrap">
                                Draft
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════════
                MAIN CONTENT: 2-Column Layout
            ═══════════════════════════════════════════════════════════════════════ */}
            <div className="flex-1 flex gap-6 items-stretch">

                {/* ─────────────────────────────────────────────────────────────────────
                    LEFT COLUMN: Attendance (Daily Work Log)
                ───────────────────────────────────────────────────────────────────── */}
                <GlassCard className="flex-1 flex flex-col min-w-0">
                    <div className="p-5 flex-shrink-0">
                        <div className="flex items-center justify-between">
                            <SectionTitle icon={Icons.Calendar} title="Attendance Log" />
                            <div className="flex items-center gap-4 text-xs">
                                <div className="flex items-center gap-1.5">
                                    <div className="w-3 h-3 rounded bg-yellow-100 border border-yellow-300"></div>
                                    <span className="text-gray-500">Overtime</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <div className="w-3 h-3 rounded bg-blue-100 border border-blue-300"></div>
                                    <span className="text-gray-500">Travel</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="px-5 pb-5">
                        {loading ? (
                            <div className="flex items-center justify-center h-full text-gray-400">
                                <div className="animate-pulse">Loading attendance data...</div>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Week 1 */}
                                <div>
                                    <div className="mb-3 px-2 py-2 bg-gray-100 rounded-lg">
                                        <div className="flex items-center justify-between">
                                            <div className="text-sm font-bold text-gray-700">Week 1</div>
                                            <div className="text-xs text-gray-500">
                                                {dailyRecords[0]?.date.split('-').reverse().join('/')} — {dailyRecords[6]?.date.split('-').reverse().join('/')}
                                            </div>
                                        </div>
                                    </div>
                                    {/* Table Header */}
                                    <div className="flex items-center gap-3 px-3 py-2 bg-gray-50 rounded-lg mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider mx-1">
                                        <div className="w-20">Date</div>
                                        <div className="w-24">In</div>
                                        <div className="w-24">Out</div>
                                        <div className="w-14 text-center">Break</div>
                                        <div className="w-12 text-center">Actions</div>
                                        <div className="px-2">Status</div>
                                        <div className="ml-auto flex items-center gap-4">
                                            <div className="w-14 text-center">Hours</div>
                                            <div className="w-14 text-center">OT</div>
                                            <div className="w-20 text-right">Pay</div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        {dailyRecords.slice(0, 7).map((rec, idx) => {
                                            const isSunday = rec.dayName === 'SUN';
                                            const isOT = rec.otHours > 0;

                                            // Determine background style: Travel > OT > Sunday > Default
                                            let rowStyle = 'bg-white border-gray-200';
                                            if (rec.isTravel) {
                                                rowStyle = 'bg-blue-50 border-blue-200 ring-1 ring-blue-200';
                                            } else if (isOT) {
                                                rowStyle = 'bg-amber-50 border-amber-200 ring-1 ring-amber-200';
                                            } else if (isSunday) {
                                                rowStyle = 'bg-red-50 border-red-200';
                                            }

                                            return (
                                                <div
                                                    key={rec.date}
                                                    className={`rounded-lg border px-3 py-2 transition-all ${rowStyle}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        {/* Date */}
                                                        <div className="w-20 flex-shrink-0">
                                                            <div className="text-[10px] font-bold text-gray-400 uppercase">{rec.dayName}</div>
                                                            <div className="text-sm font-bold text-gray-900">{rec.date.split('-').reverse().slice(0, 2).join('/')}</div>
                                                        </div>

                                                        {/* Time Dropdowns */}
                                                        <div className="w-24 relative">
                                                            <select
                                                                value={rec.startTime}
                                                                onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                                                                disabled={isFinalized}
                                                                className="w-full appearance-none bg-white border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            >
                                                                <option value="">--:--</option>
                                                                {TIME_OPTIONS.map(t => (
                                                                    <option key={t.value} value={t.value}>{t.label}</option>
                                                                ))}
                                                            </select>
                                                            <Icons.ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
                                                        </div>

                                                        <div className="w-24 relative">
                                                            <select
                                                                value={rec.endTime}
                                                                onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                                                                disabled={isFinalized}
                                                                className="w-full appearance-none bg-white border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            >
                                                                <option value="">--:--</option>
                                                                {TIME_OPTIONS.map(t => (
                                                                    <option key={t.value} value={t.value}>{t.label}</option>
                                                                ))}
                                                            </select>
                                                            <Icons.ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
                                                        </div>

                                                        <input
                                                            type="number"
                                                            value={rec.breakMinutes}
                                                            onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                                                            disabled={isFinalized}
                                                            className="w-14 bg-white border border-gray-200 rounded-md text-center text-xs text-gray-900 py-1.5 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            placeholder="Min"
                                                        />

                                                        {/* Quick Actions */}
                                                        <div className="w-12 flex items-center justify-center gap-1">
                                                            <button
                                                                onClick={() => {
                                                                    updateRecord(idx, 'startTime', '09:30');
                                                                    updateRecord(idx, 'endTime', '18:30');
                                                                    updateRecord(idx, 'breakMinutes', 60);
                                                                }}
                                                                disabled={isFinalized}
                                                                className="p-1 rounded-md hover:bg-emerald-50 text-emerald-600 disabled:opacity-50 transition-colors"
                                                                title="Quick Fill (9:30 - 6:30)"
                                                            >
                                                                <Icons.Check className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    updateRecord(idx, 'startTime', '');
                                                                    updateRecord(idx, 'endTime', '');
                                                                    updateRecord(idx, 'breakMinutes', 0);
                                                                }}
                                                                disabled={isFinalized}
                                                                className="p-1 rounded-md hover:bg-gray-100 text-gray-400 disabled:opacity-50 transition-colors"
                                                                title="Reset"
                                                            >
                                                                <Icons.Refresh className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>

                                                        {/* Travel Toggle */}
                                                        <button
                                                            onClick={() => updateRecord(idx, 'isTravel', !rec.isTravel)}
                                                            disabled={isFinalized}
                                                            className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${rec.isTravel ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                                                        >
                                                            {rec.isTravel ? (
                                                                <span className="flex items-center gap-1"><PlaneIcon className="w-3 h-3" />Travel</span>
                                                            ) : (
                                                                <span>Normal</span>
                                                            )}
                                                        </button>

                                                        {/* Calculated Values */}
                                                        <div className="ml-auto flex items-center gap-4">
                                                            <div className="w-14 text-center">
                                                                <div className="text-sm font-bold text-gray-700">{rec.normalHours.toFixed(1)}</div>
                                                            </div>
                                                            <div className="w-14 text-center">
                                                                {rec.otHours > 0 ? (
                                                                    <div className="text-sm font-bold text-amber-700 flex items-center justify-center gap-0.5">
                                                                        {rec.otHours.toFixed(1)}
                                                                        <MoonIcon className="w-3 h-3 text-amber-500" />
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-xs text-gray-300">-</div>
                                                                )}
                                                            </div>
                                                            <div className="w-20 text-right">
                                                                <div className="text-sm font-bold text-gray-900">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Week 2 */}
                                <div>
                                    <div className="mb-3 px-2 py-2 bg-gray-100 rounded-lg">
                                        <div className="flex items-center justify-between">
                                            <div className="text-sm font-bold text-gray-700">Week 2</div>
                                            <div className="text-xs text-gray-500">
                                                {dailyRecords[7]?.date.split('-').reverse().join('/')} — {dailyRecords[13]?.date.split('-').reverse().join('/')}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        {dailyRecords.slice(7, 14).map((rec, idx) => {
                                            const actualIdx = idx + 7;
                                            const isSunday = rec.dayName === 'SUN';
                                            const isOT = rec.otHours > 0;

                                            // Determine background style: Travel > OT > Sunday > Default
                                            let rowStyle = 'bg-white border-gray-200';
                                            if (rec.isTravel) {
                                                rowStyle = 'bg-blue-50 border-blue-200 ring-1 ring-blue-200';
                                            } else if (isOT) {
                                                rowStyle = 'bg-amber-50 border-amber-200 ring-1 ring-amber-200';
                                            } else if (isSunday) {
                                                rowStyle = 'bg-red-50 border-red-200';
                                            }

                                            return (
                                                <div
                                                    key={rec.date}
                                                    className={`rounded-lg border px-3 py-2 transition-all ${rowStyle}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        {/* Date */}
                                                        <div className="w-20 flex-shrink-0">
                                                            <div className="text-[10px] font-bold text-gray-400 uppercase">{rec.dayName}</div>
                                                            <div className="text-sm font-bold text-gray-900">{rec.date.split('-').reverse().slice(0, 2).join('/')}</div>
                                                        </div>

                                                        {/* Time Dropdowns */}
                                                        <div className="w-24 relative">
                                                            <select
                                                                value={rec.startTime}
                                                                onChange={e => updateRecord(actualIdx, 'startTime', e.target.value)}
                                                                disabled={isFinalized}
                                                                className="w-full appearance-none bg-white border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            >
                                                                <option value="">--:--</option>
                                                                {TIME_OPTIONS.map(t => (
                                                                    <option key={t.value} value={t.value}>{t.label}</option>
                                                                ))}
                                                            </select>
                                                            <Icons.ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
                                                        </div>

                                                        <div className="w-24 relative">
                                                            <select
                                                                value={rec.endTime}
                                                                onChange={e => updateRecord(actualIdx, 'endTime', e.target.value)}
                                                                disabled={isFinalized}
                                                                className="w-full appearance-none bg-white border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            >
                                                                <option value="">--:--</option>
                                                                {TIME_OPTIONS.map(t => (
                                                                    <option key={t.value} value={t.value}>{t.label}</option>
                                                                ))}
                                                            </select>
                                                            <Icons.ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
                                                        </div>

                                                        <input
                                                            type="number"
                                                            value={rec.breakMinutes}
                                                            onChange={e => updateRecord(actualIdx, 'breakMinutes', Number(e.target.value))}
                                                            disabled={isFinalized}
                                                            className="w-14 bg-white border border-gray-200 rounded-md text-center text-xs text-gray-900 py-1.5 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                                            placeholder="Min"
                                                        />

                                                        {/* Quick Actions */}
                                                        <div className="w-12 flex items-center justify-center gap-1">
                                                            <button
                                                                onClick={() => {
                                                                    updateRecord(actualIdx, 'startTime', '09:30');
                                                                    updateRecord(actualIdx, 'endTime', '18:30');
                                                                    updateRecord(actualIdx, 'breakMinutes', 60);
                                                                }}
                                                                disabled={isFinalized}
                                                                className="p-1 rounded-md hover:bg-emerald-50 text-emerald-600 disabled:opacity-50 transition-colors"
                                                                title="Quick Fill (9:30 - 6:30)"
                                                            >
                                                                <Icons.Check className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    updateRecord(actualIdx, 'startTime', '');
                                                                    updateRecord(actualIdx, 'endTime', '');
                                                                    updateRecord(actualIdx, 'breakMinutes', 0);
                                                                }}
                                                                disabled={isFinalized}
                                                                className="p-1 rounded-md hover:bg-gray-100 text-gray-400 disabled:opacity-50 transition-colors"
                                                                title="Reset"
                                                            >
                                                                <Icons.Refresh className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>

                                                        {/* Travel Toggle */}
                                                        <button
                                                            onClick={() => updateRecord(actualIdx, 'isTravel', !rec.isTravel)}
                                                            disabled={isFinalized}
                                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${rec.isTravel ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                                                        >
                                                            <PlaneIcon className="w-3 h-3 inline mr-1" />
                                                            {rec.isTravel ? 'Travel' : 'Normal'}
                                                        </button>

                                                        {/* Calculated Values */}
                                                        <div className="ml-auto flex items-center gap-4">
                                                            <div className="w-14 text-center">
                                                                <div className="text-sm font-bold text-gray-700">{rec.normalHours.toFixed(1)}</div>
                                                            </div>
                                                            <div className="w-14 text-center">
                                                                {rec.otHours > 0 ? (
                                                                    <div className="text-sm font-bold text-amber-700 flex items-center justify-center gap-0.5">
                                                                        {rec.otHours.toFixed(1)}
                                                                        <MoonIcon className="w-2 h-2 text-amber-500" />
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-xs text-gray-300">-</div>
                                                                )}
                                                            </div>
                                                            <div className="w-20 text-right">
                                                                <div className="text-sm font-bold text-gray-900">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Attendance Summary Footer */}
                    <div className="flex-shrink-0 px-5 py-4 bg-gray-50/70 border-t border-gray-100">
                        <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-6">
                                <div>
                                    <span className="text-gray-500">Total Days:</span>
                                    <span className="ml-2 font-bold text-gray-900">{totals.totalDays}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Normal Hrs:</span>
                                    <span className="ml-2 font-bold text-gray-900">{totals.totalNormalHours.toFixed(2)}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500">OT Hrs:</span>
                                    <span className="ml-2 font-bold text-amber-600">{totals.totalOTHours.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </GlassCard>

                {/* ─────────────────────────────────────────────────────────────────────
                    RIGHT COLUMN: Earnings, Deductions, Final Pay
                ───────────────────────────────────────────────────────────────────── */}
                <div className="w-[420px] flex flex-col gap-4 flex-shrink-0">

                    {/* DEDUCTIONS CARD */}
                    <GlassCard className="flex flex-col">
                        <div className="p-5 pb-3 flex-shrink-0">
                            <SectionTitle icon={Icons.Alert} title="Deductions" />
                        </div>
                        <div className="px-5 pb-5">{/* Scrollable content */}

                            {/* Advance Salary Section */}
                            <div className="pb-4 border-b border-gray-100">
                                <div className="flex justify-between items-center mb-3">
                                    <div>
                                        <div className="font-medium text-gray-800">Advance Salary</div>
                                        <div className="text-xs text-gray-400">{advanceEntries.length} entries this period</div>
                                    </div>
                                    {!isFinalized && (
                                        <button
                                            onClick={() => setShowAdvanceForm(!showAdvanceForm)}
                                            className="text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg font-bold hover:bg-blue-100 transition-colors flex items-center gap-1"
                                        >
                                            <Icons.Plus className="w-3 h-3" />
                                            Add Entry
                                        </button>
                                    )}
                                </div>

                                {/* Add New Advance Form */}
                                {showAdvanceForm && !isFinalized && (
                                    <div className="bg-blue-50 rounded-xl p-4 mb-3 border border-blue-100">
                                        <div className="grid grid-cols-2 gap-3 mb-3">
                                            <div>
                                                <label className="text-[10px] text-gray-500 uppercase font-bold mb-1 block">Date</label>
                                                <input
                                                    type="date"
                                                    value={newAdvanceDate}
                                                    onChange={e => setNewAdvanceDate(e.target.value)}
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-100"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] text-gray-500 uppercase font-bold mb-1 block">Amount</label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                                                    <input
                                                        type="number"
                                                        value={newAdvanceAmount || ''}
                                                        onChange={e => setNewAdvanceAmount(Number(e.target.value))}
                                                        placeholder="0"
                                                        className="w-full pl-7 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-bold focus:ring-2 focus:ring-blue-100"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="mb-3">
                                            <label className="text-[10px] text-gray-500 uppercase font-bold mb-1 block">Reason</label>
                                            <input
                                                type="text"
                                                value={newAdvanceReason}
                                                onChange={e => setNewAdvanceReason(e.target.value)}
                                                placeholder="e.g. Medical emergency, Family function..."
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-100"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => {
                                                    if (newAdvanceAmount > 0 && newAdvanceReason.trim()) {
                                                        setAdvanceEntries(prev => [...prev, {
                                                            id: Date.now().toString(),
                                                            amount: newAdvanceAmount,
                                                            reason: newAdvanceReason.trim(),
                                                            date: newAdvanceDate
                                                        }]);
                                                        setNewAdvanceAmount(0);
                                                        setNewAdvanceReason('');
                                                        setShowAdvanceForm(false);
                                                        showToast('Advance entry added', 'success');
                                                    } else {
                                                        showToast('Please enter amount and reason', 'error');
                                                    }
                                                }}
                                                className="flex-1 bg-blue-600 text-white font-bold py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors"
                                            >
                                                Add Entry
                                            </button>
                                            <button
                                                onClick={() => setShowAdvanceForm(false)}
                                                className="px-4 py-2 bg-white border border-gray-200 text-gray-600 font-medium rounded-lg text-sm hover:bg-gray-50"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* List of Advance Entries */}
                                {advanceEntries.length > 0 ? (
                                    <div className="space-y-2">
                                        {advanceEntries.map(entry => (
                                            <div key={entry.id} className="flex items-center justify-between bg-red-50 rounded-lg px-3 py-2 border border-red-100">
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <span className="font-bold text-red-700">₹{entry.amount.toLocaleString()}</span>
                                                        <span className="text-gray-400">•</span>
                                                        <span className="text-gray-600 text-xs">{entry.date.split('-').reverse().join('/')}</span>
                                                    </div>
                                                    <div className="text-xs text-gray-500 truncate">{entry.reason}</div>
                                                </div>
                                                {!isFinalized && (
                                                    <button
                                                        onClick={() => setAdvanceEntries(prev => prev.filter(e => e.id !== entry.id))}
                                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-colors ml-2"
                                                        title="Remove"
                                                    >
                                                        <Icons.X className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                        <div className="flex justify-between items-center pt-2 text-sm">
                                            <span className="text-gray-600 font-medium">Total Advance</span>
                                            <span className="font-bold text-red-700 text-lg">−₹{totals.advanceDeduction.toLocaleString()}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-4 text-gray-400 text-sm">
                                        No advance entries this period
                                    </div>
                                )}
                            </div>

                            {/* Loan Section */}
                            <div className="pt-4">
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <div className="font-medium text-gray-800">Loan Repayment</div>
                                        <div className="text-xs text-gray-400">Weekly deduction × 2</div>
                                    </div>
                                    {currentLoanBalance > 0 ? (
                                        <span className="text-xs bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-bold">ACTIVE</span>
                                    ) : (
                                        <span className="text-xs bg-gray-100 text-gray-500 px-2.5 py-1 rounded-full font-bold">NO LOAN</span>
                                    )}
                                </div>

                                {/* Loan Details Grid */}
                                <div className="grid grid-cols-3 gap-2 mb-4">
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-[10px] text-gray-400 uppercase font-bold mb-1">Original</div>
                                        <div className="font-bold text-gray-700 text-sm">₹{initialLoanAmount.toLocaleString()}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-[10px] text-gray-400 uppercase font-bold mb-1">Balance</div>
                                        <div className="font-bold text-gray-900 text-sm">₹{currentLoanBalance.toLocaleString()}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-[10px] text-gray-400 uppercase font-bold mb-1">After Pay</div>
                                        <div className="font-bold text-green-600 text-sm">₹{totals.loanBalanceForward.toLocaleString()}</div>
                                    </div>
                                </div>

                                {/* Weekly Deduction Input */}
                                <div className="flex justify-between items-center py-3 border-t border-gray-100">
                                    <span className="text-gray-600 text-sm">Weekly Deduction</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-gray-500 font-medium">₹</span>
                                        <input
                                            type="number"
                                            value={loanWeeklyDeduction}
                                            onChange={e => setLoanWeeklyDeduction(Number(e.target.value))}
                                            disabled={isFinalized}
                                            className="w-24 px-3 py-2 bg-white border border-gray-200 rounded-lg text-right text-sm font-bold text-gray-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                        />
                                    </div>
                                </div>

                                {/* This Period Deduction */}
                                <div className="flex justify-between items-center py-3 bg-red-50 rounded-lg px-4 mt-2">
                                    <span className="text-red-700 font-medium text-sm">This Period (2 weeks)</span>
                                    <span className="font-bold text-red-700 text-lg">−₹{totals.loanDeduction.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>{/* End scrollable content */}
                    </GlassCard>

                    {/* EARNINGS CARD */}
                    <GlassCard className="p-5">
                        <SectionTitle icon={Icons.Rupee} title="Earnings" />
                        <div className="space-y-3">
                            <div className="flex justify-between items-center py-2 border-b border-gray-100">
                                <span className="text-gray-600">Basic Pay</span>
                                <span className="font-bold text-gray-900 text-lg">₹{Math.round(totals.totalBasicPay).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-600">Overtime Pay</span>
                                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">1.5×</span>
                                </div>
                                <span className="font-bold text-amber-600 text-lg">+₹{Math.round(totals.totalOTPay).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center pt-2">
                                <div className="flex items-center gap-2">
                                    <label className="text-gray-600">Bonus</label>
                                </div>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
                                    <input
                                        type="number"
                                        value={bonusAmount || ''}
                                        onChange={e => setBonusAmount(Number(e.target.value))}
                                        disabled={isFinalized}
                                        placeholder="0"
                                        className="w-32 pl-7 pr-3 py-2 bg-green-50 border border-green-200 rounded-lg text-right text-sm font-bold text-green-700 focus:ring-2 focus:ring-green-200 disabled:opacity-50"
                                    />
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    {/* FINAL PAY SUMMARY CARD */}
                    <div className="bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700">
                        <div className="text-xs font-bold text-slate-400 uppercase mb-5 flex items-center gap-2">
                            <Icons.Rupee className="w-4 h-4" />
                            Final Pay Summary
                        </div>

                        {/* Earnings Breakdown */}
                        <div className="space-y-3 mb-5">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400">Basic Pay</span>
                                <span className="font-medium text-white">₹{Math.round(totals.totalBasicPay).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400">Overtime Pay</span>
                                <span className="font-medium text-amber-400">+₹{Math.round(totals.totalOTPay).toLocaleString()}</span>
                            </div>
                            {totals.bonusAmount > 0 && (
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-400">Bonus</span>
                                    <span className="font-medium text-green-400">+₹{totals.bonusAmount.toLocaleString()}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center pt-2 border-t border-slate-700">
                                <span className="text-slate-300 font-medium">Gross Earnings</span>
                                <span className="font-bold text-white text-lg">₹{Math.round(totals.grossPay).toLocaleString()}</span>
                            </div>
                        </div>

                        {/* Deductions Breakdown */}
                        {(totals.advanceDeduction > 0 || totals.loanDeduction > 0) && (
                            <div className="space-y-2 mb-5 pb-4 border-b border-slate-700">
                                {totals.advanceDeduction > 0 && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-400">Advance</span>
                                        <span className="font-medium text-red-400">−₹{totals.advanceDeduction.toLocaleString()}</span>
                                    </div>
                                )}
                                {totals.loanDeduction > 0 && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-400">Loan</span>
                                        <span className="font-medium text-red-400">−₹{totals.loanDeduction.toLocaleString()}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Net Payable */}
                        <div className="flex justify-between items-end">
                            <div>
                                <div className="text-xs text-slate-500 uppercase font-bold tracking-wide">Net Payable</div>
                                <div className="text-sm text-slate-400">{totals.totalDays} Days Worked</div>
                                <div className="text-xs text-green-400 mt-1">
                                    Pay Date: {new Date(period.payDateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })} (2nd Sat)
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-4xl font-black text-white tracking-tight">
                                    ₹{Math.round(totals.netPay).toLocaleString()}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ACTION BUTTONS */}
                    <div className="flex gap-3 mt-2">
                        {!isFinalized ? (
                            <>
                                <button
                                    onClick={() => showToast('Draft saved!', 'success')}
                                    className="flex-1 bg-white border border-gray-200 text-gray-700 font-bold py-3.5 rounded-xl shadow-sm hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                                >
                                    <Icons.Edit className="w-4 h-4" />
                                    Save Draft
                                </button>
                                <button
                                    onClick={handleFinalize}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"
                                >
                                    <Icons.Check className="w-5 h-5" />
                                    Finalize
                                </button>
                            </>
                        ) : (
                            <button
                                onClick={handleGeneratePDF}
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-green-200 transition-all flex items-center justify-center gap-2"
                            >
                                <Icons.Reports className="w-5 h-5" />
                                Generate Payslip PDF
                            </button>
                        )}
                    </div>
                </div>
            </div >
        </div >
    );
};
