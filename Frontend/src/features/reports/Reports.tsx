'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { getEmployees } from '../employees/employee.service';
import { getEmployeePayslipsHistory } from '../payroll/payroll.service';
import { LazyAvatar } from '../../components/ui/LazyAvatar';

// --- Types ---
interface PayslipDay {
    date: string;
    startTime?: string;
    endTime?: string;
    breakMinutes?: number;
    isTravel?: boolean;
    travelStartTime?: string;
    travelEndTime?: string;
    otStartTime?: string;
    otEndTime?: string;
    normalHours?: number;
    otHours?: number;
    dailyEarnings?: number;
}

interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

interface PayslipRecord {
    id: string;
    periodName: string;
    payroll_period_id?: {
        _id: string;
        start_date: string;
        end_date: string;
        status: string;
    };
    net_pay: number;
    total_additions: number;
    total_deductions: number;
    total_present_days_till_date: number;
    bonus_amount_till_date: number;
    timesheet: PayslipDay[];
    advance_entries?: AdvanceEntry[];
    loan_emi_amount?: number;
    status: 'DRAFT' | 'APPROVED' | 'PAID';
    generatedAt?: string;
}

// --- Helpers ---
const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
};

const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(Math.abs(val) < 0.01 ? 0 : val);
};

export const Reports: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState<any[]>([]);
    const [selectedEmpId, setSelectedEmpId] = useState<string>('');
    const [history, setHistory] = useState<PayslipRecord[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isOpenDropdown, setIsOpenDropdown] = useState(false);
    
    // Date Range States
    const [startDate, setStartDate] = useState('2025-10-27'); // Company Base Epoch
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]); // Today
    
    // Payslip Integration Toggle
    const [attachToPayslip, setAttachToPayslip] = useState<boolean>(() => {
        const saved = localStorage.getItem('business_os_attach_earnings_report_to_payslip');
        return saved !== 'false'; // Default to true
    });

    const dropdownRef = useRef<HTMLDivElement>(null);

    // 1. Initial Load: Employees List
    useEffect(() => {
        getEmployees().then(res => {
            setEmployees(res || []);
            if (res && res.length > 0) {
                const firstId = res[0].id || res[0]._id;
                setSelectedEmpId(firstId);
            }
        }).catch(err => console.error("Error loading employees", err));
    }, []);

    // 2. Fetch Selected Employee's Payslips History
    useEffect(() => {
        if (!selectedEmpId) return;

        const loadStats = async () => {
            setLoading(true);
            try {
                const res = await getEmployeePayslipsHistory(selectedEmpId);
                const data = res.data || [];
                setHistory(data); // Sorted newest first by backend
            } catch (err) {
                console.error("Error loading employee history", err);
            } finally {
                setLoading(false);
            }
        };

        loadStats();
    }, [selectedEmpId]);

    // Handle Dropdown Click Outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpenDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Get currently selected employee details
    const selectedEmployee = useMemo(() => {
        return employees.find(e => (e.id || e._id) === selectedEmpId) || null;
    }, [selectedEmpId, employees]);

    // Filter employees based on search query
    const filteredEmployees = useMemo(() => {
        if (!searchQuery) return employees;
        return employees.filter(e => {
            const fullName = `${e.first_name || ''} ${e.last_name || ''}`.toLowerCase();
            return fullName.includes(searchQuery.toLowerCase()) || 
                   (e.job_title || '').toLowerCase().includes(searchQuery.toLowerCase());
        });
    }, [searchQuery, employees]);

    // Handle LocalStorage Sync for Toggle
    const handleToggleAttach = (checked: boolean) => {
        setAttachToPayslip(checked);
        localStorage.setItem('business_os_attach_earnings_report_to_payslip', checked ? 'true' : 'false');
    };

    // Quick presets handlers
    const setPreset = (presetType: 'lifetime' | 'this_month' | 'last_30') => {
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        
        if (presetType === 'lifetime') {
            setStartDate('2025-10-27');
            setEndDate(todayStr);
        } else if (presetType === 'this_month') {
            const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
            setStartDate(firstDay.toISOString().split('T')[0]);
            setEndDate(todayStr);
        } else if (presetType === 'last_30') {
            const last30 = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            setStartDate(last30.toISOString().split('T')[0]);
            setEndDate(todayStr);
        }
    };

    // --- Core Analytics Aggregator ---
    const ledgerStats = useMemo(() => {
        let totalDaysWorked = 0;
        let totalEarnings = 0;
        let totalBonus = 0;
        let totalAdvance = 0;
        let sundayOverrideCount = 0;

        const start = startDate ? new Date(startDate) : new Date('2025-10-27');
        const end = endDate ? new Date(endDate) : new Date();
        // Reset times for exact comparisons
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        // Filter payslips based on period overlapping with selected date range
        // ONLY include approved/paid records to avoid draft discrepancies
        const approvedPayslips = history.filter(p => {
            if (p.status !== 'PAID' && p.status !== 'APPROVED') return false;
            
            const pStart = p.payroll_period_id?.start_date ? new Date(p.payroll_period_id.start_date) : null;
            const pEnd = p.payroll_period_id?.end_date ? new Date(p.payroll_period_id.end_date) : null;
            
            if (!pStart || !pEnd) return false;
            
            // Overlap check
            return pStart <= end && pEnd >= start;
        });

        const detailedPeriods = approvedPayslips.map(p => {
            let periodWorkedDays = 0;
            let periodAdvance = 0;
            let periodSundaysWorked = 0;

            // 1. Calculate precise present days inside range boundaries
            if (p.timesheet && Array.isArray(p.timesheet)) {
                p.timesheet.forEach(day => {
                    if (!day.date) return;
                    const dayDate = new Date(day.date);
                    if (dayDate >= start && dayDate <= end) {
                        const isPresent = !!((day.startTime && day.startTime.trim() !== '') || 
                                           (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                                           (day.otStartTime && day.otStartTime.trim() !== ''));
                        
                        const isSunday = dayDate.getDay() === 0;

                        if (isSunday) {
                            // Sunday Override: Only count if attendance recorded
                            if (isPresent) {
                                periodWorkedDays++;
                                periodSundaysWorked++;
                            }
                        } else {
                            // Non-Sundays: Standard attendance punch
                            if (isPresent) {
                                periodWorkedDays++;
                            }
                        }
                    }
                });
            }

            // 2. Sum advance entries that fall within range
            if (p.advance_entries && Array.isArray(p.advance_entries)) {
                p.advance_entries.forEach(adv => {
                    if (!adv.date) return;
                    const advDate = new Date(adv.date);
                    if (advDate >= start && advDate <= end) {
                        periodAdvance += Number(adv.amount || 0);
                    }
                });
            } else if (p.total_deductions > 0) {
                // Fallback to record deductions if entries missing
                periodAdvance = Number(p.total_deductions || 0);
            }

            // 3. Accumulate totals
            totalDaysWorked += periodWorkedDays;
            sundayOverrideCount += periodSundaysWorked;
            totalAdvance += periodAdvance;

            // In our schema: Gross pay can be mathematically calculated as net_pay + total_deductions + loan_emi_amount
            const loanEmi = Number(p.loan_emi_amount || 0);
            const deductions = Number(p.total_deductions || 0);
            const net = Number(p.net_pay || 0);
            const periodGross = net + deductions + loanEmi;

            totalEarnings += periodGross;

            // Bonus is earned at a flat rate of ₹35 per present day inside the range
            const periodBonus = periodWorkedDays * 35;
            totalBonus += periodBonus;

            return {
                id: p.id || (p as any)._id,
                periodName: p.periodName !== 'Unknown Period' ? p.periodName : formatDate(p.payroll_period_id?.start_date || ''),
                attendanceDays: periodWorkedDays,
                sundaysWorked: periodSundaysWorked,
                grossEarnings: periodGross,
                advanceSalary: periodAdvance,
                netPay: net,
                bonusEarned: periodBonus
            };
        });

        const netEarnings = totalEarnings - totalAdvance;

        return {
            totalDaysWorked,
            totalEarnings,
            totalBonus,
            totalAdvance,
            netEarnings,
            sundayOverrideCount,
            detailedPeriods
        };
    }, [history, startDate, endDate]);

    return (
        <div className="min-h-screen flex flex-col gap-6 text-slate-200 pb-20">
            {/* Native print styles to enforce gorgeous A4 Portrait rendering */}
            <style>
                {`@media print {
                    body { background: white !important; color: black !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                    .no-print { display: none !important; }
                    .print-only { display: block !important; }
                    #earnings-ledger-print-wrapper { width: 210mm !important; min-height: 297mm !important; padding: 15mm !important; margin: 0 auto !important; background: white !important; color: #0f172a !important; box-shadow: none !important; border: none !important; }
                    .print-border { border-color: #cbd5e1 !important; }
                    .print-text-dark { color: #0f172a !important; }
                    .print-text-muted { color: #475569 !important; }
                    .print-bg-light { background-color: #f8fafc !important; }
                    @page { size: A4 portrait; margin: 0; }
                }`}
            </style>

            {/* SCREEN VIEW HEADER & CONTROLS */}
            <div className="no-print space-y-6">
                <PageHeader
                    title="Employee Earnings ledger"
                    subtitle="Cumulative analytics, attendance tracking, and cumulative statistics."
                    actions={
                        <div className="flex gap-4 items-center">
                            {/* Toggle switch for payslip auto-appendix */}
                            <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Attach to Payslips</span>
                                <button
                                    onClick={() => handleToggleAttach(!attachToPayslip)}
                                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${attachToPayslip ? 'bg-emerald-500' : 'bg-slate-700'}`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${attachToPayslip ? 'translate-x-5' : 'translate-x-0'}`}
                                    />
                                </button>
                            </div>
                            <button
                                onClick={() => window.print()}
                                className="bg-slate-900 border border-slate-700 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 text-sm transition-all"
                            >
                                <Icons.Download className="w-4 h-4 text-blue-400" /> Export PDF
                            </button>
                        </div>
                    }
                />

                {/* FILTERS & DATES SECTION */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-slate-900/50 backdrop-blur-md p-6 rounded-3xl border border-white/5">
                    {/* Search & Select Employee */}
                    <div className="flex flex-col gap-2" ref={dropdownRef}>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Select Employee</label>
                        <div className="relative">
                            <button
                                onClick={() => setIsOpenDropdown(!isOpenDropdown)}
                                className="w-full bg-slate-950 border border-slate-800 text-left px-4 py-3 rounded-xl font-bold text-white flex items-center justify-between hover:border-slate-700 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    {selectedEmployee ? (
                                        <>
                                            <div className="w-6 h-6 rounded-full overflow-hidden">
                                                <LazyAvatar employeeId={selectedEmpId} name={selectedEmployee.first_name} size={24} variant="simple" />
                                            </div>
                                            <span>{selectedEmployee.first_name} {selectedEmployee.last_name}</span>
                                        </>
                                    ) : (
                                        <span className="text-slate-500">Choose Employee...</span>
                                    )}
                                </div>
                                <Icons.ChevronDown className="w-4 h-4 text-slate-400" />
                            </button>

                            {isOpenDropdown && (
                                <div className="absolute top-full left-0 right-0 mt-2 bg-slate-950 border border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden">
                                    <div className="p-3 border-b border-slate-900 flex items-center gap-2">
                                        <Icons.Search className="w-4 h-4 text-slate-500" />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search by name or role..."
                                            className="w-full bg-transparent border-none text-sm text-white focus:outline-none focus:ring-0 placeholder:text-slate-600"
                                        />
                                    </div>
                                    <div className="max-h-[250px] overflow-y-auto divide-y divide-slate-900">
                                        {filteredEmployees.length > 0 ? (
                                            filteredEmployees.map(emp => (
                                                <button
                                                    key={emp.id || emp._id}
                                                    onClick={() => {
                                                        setSelectedEmpId(emp.id || emp._id);
                                                        setIsOpenDropdown(false);
                                                        setSearchQuery('');
                                                    }}
                                                    className={`w-full text-left px-4 py-3 hover:bg-slate-900 transition-colors flex items-center gap-3 ${selectedEmpId === (emp.id || emp._id) ? 'bg-slate-900 text-white' : 'text-slate-300'}`}
                                                >
                                                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                                                        <LazyAvatar employeeId={emp.id || emp._id} name={emp.first_name} size={32} variant="simple" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-sm truncate">{emp.first_name} {emp.last_name}</div>
                                                        <div className="text-[10px] text-slate-500 uppercase tracking-wider truncate">{emp.job_title || 'Staff'}</div>
                                                    </div>
                                                </button>
                                            ))
                                        ) : (
                                            <div className="p-4 text-center text-xs text-slate-600 italic">No employees found</div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Custom Date Ranges */}
                    <div className="flex flex-col gap-2 lg:col-span-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Date Range Selection</label>
                        <div className="flex flex-col md:flex-row gap-4 items-center">
                            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl p-1.5 w-full md:w-auto">
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="bg-transparent text-white text-sm border-none focus:ring-0 px-3 outline-none"
                                />
                                <span className="text-slate-600 font-bold">to</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="bg-transparent text-white text-sm border-none focus:ring-0 px-3 outline-none"
                                />
                            </div>

                            {/* Preset Buttons */}
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setPreset('lifetime')}
                                    className={`px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors ${startDate === '2025-10-27' && endDate === new Date().toISOString().split('T')[0] ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'}`}
                                >
                                    Lifetime
                                </button>
                                <button
                                    onClick={() => setPreset('last_30')}
                                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition-colors"
                                >
                                    Last 30 Days
                                </button>
                                <button
                                    onClick={() => setPreset('this_month')}
                                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition-colors"
                                >
                                    This Month
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* MASTER RENDER WRAPPER (Prints exactly to A4 portrait) */}
            <div id="earnings-ledger-print-wrapper" className="flex flex-col gap-6 bg-slate-950 border border-white/5 p-8 rounded-3xl shadow-2xl relative">
                
                {/* PDF PRINT HEADER (Only visible during print) */}
                <div className="hidden print-only print-text-dark border-b-2 border-slate-800 pb-6 mb-4">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-3xl font-black uppercase tracking-tight">Employment Statistics Ledger</h1>
                            <p className="text-sm font-bold print-text-muted mt-1">Generated Cumulative History Ledger Summary</p>
                            <div className="text-[10px] print-text-muted mt-1 font-mono">
                                PERIOD RANGE: {formatDate(startDate)} — {formatDate(endDate)}
                            </div>
                        </div>
                        {selectedEmployee && (
                            <div className="text-right">
                                <div className="text-xl font-black">{selectedEmployee.first_name} {selectedEmployee.last_name}</div>
                                <div className="text-xs font-bold uppercase tracking-wider print-text-muted mt-0.5">{selectedEmployee.job_title || 'Staff'}</div>
                                <div className="text-[10px] print-text-muted mt-1">Joined Date: {formatDate('2025-10-27')}</div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Employee Info Header Block */}
                {selectedEmployee && (
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-6 bg-slate-900/40 border border-white/5 rounded-2xl gap-4 print-border print-bg-light print-text-dark">
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-2xl bg-slate-800 p-0.5 border border-white/10 shadow-md flex-shrink-0 print-border">
                                <div className="w-full h-full rounded-xl overflow-hidden bg-white flex items-center justify-center">
                                    <LazyAvatar employeeId={selectedEmpId} name={selectedEmployee.first_name} size={64} variant="simple" className="w-full h-full" />
                                </div>
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-white truncate print-text-dark">{selectedEmployee.first_name} {selectedEmployee.last_name}</h2>
                                <p className="text-sm font-semibold text-slate-400 mt-0.5 print-text-muted">{selectedEmployee.job_title || 'Staff Member'} • {selectedEmployee.department || 'Operations'}</p>
                            </div>
                        </div>
                        <div className="text-left sm:text-right">
                            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Base Salary Scale</span>
                            <span className="text-lg font-black text-blue-400">
                                {selectedEmployee.per_day_salary ? `${formatCurrency(selectedEmployee.per_day_salary)}/Day` : `${formatCurrency(selectedEmployee.base_salary)}/Month`}
                            </span>
                            <span className="block text-[10px] text-slate-600 mt-1 uppercase font-bold">Epoch Start: {formatDate('2025-10-27')}</span>
                        </div>
                    </div>
                )}

                {/* PREMIUM METRICS SUMMARY CARDS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Worked Days Card */}
                    <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 relative border-l-4 border-l-sky-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 print-text-muted">Total Days Worked</h4>
                        <div className="text-3xl font-black text-white tracking-tight tabular-nums flex items-baseline gap-1.5 print-text-dark">
                            {ledgerStats.totalDaysWorked}
                            <span className="text-xs text-slate-500 font-bold uppercase">Days</span>
                        </div>
                        <p className="text-[10px] text-slate-600 mt-2 uppercase font-bold print-text-muted flex items-center gap-1">
                            <Icons.Info className="w-3.5 h-3.5 text-sky-400" />
                            Includes {ledgerStats.sundayOverrideCount} Sunday Overrides
                        </p>
                    </div>

                    {/* Total Gross Earnings */}
                    <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 border-l-4 border-l-blue-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 print-text-muted">Gross Earnings</h4>
                        <div className="text-3xl font-black text-white tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.totalEarnings)}
                        </div>
                        <p className="text-[10px] text-blue-500/70 mt-2 uppercase font-bold print-text-muted">Accumulated Total Pay</p>
                    </div>

                    {/* Total Bonus */}
                    <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 border-l-4 border-l-purple-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 print-text-muted">Bonus Credited</h4>
                        <div className="text-3xl font-black text-purple-400 tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.totalBonus)}
                        </div>
                        <p className="text-[10px] text-purple-500/70 mt-2 uppercase font-bold print-text-muted">₹35/Present Day</p>
                    </div>

                    {/* Net Earnings */}
                    <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 border-l-4 border-l-emerald-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 print-text-muted">Net Earnings</h4>
                        <div className="text-3xl font-black text-emerald-400 tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.netEarnings)}
                        </div>
                        <p className="text-[10px] text-emerald-500/70 mt-2 uppercase font-bold print-text-muted">
                            Less {formatCurrency(ledgerStats.totalAdvance)} Advance
                        </p>
                    </div>
                </div>

                {/* DETAILED LEDGER TABLE */}
                <div className="bg-slate-900/30 border border-white/5 rounded-2xl overflow-hidden print-border print-bg-light">
                    <div className="p-5 border-b border-white/5 flex justify-between items-center print-border bg-slate-900/50 print-bg-light">
                        <h3 className="text-xs font-black text-white tracking-widest uppercase print-text-dark">Detailed Historical Ledger</h3>
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider print-text-muted">
                            Approved Payout History ({ledgerStats.detailedPeriods.length} runs)
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-950/80 text-slate-500 text-[9px] uppercase font-bold border-b border-white/5 tracking-wider print-border print-text-muted print-bg-light">
                                    <th className="p-4 pl-6">Payroll Period</th>
                                    <th className="p-4 text-center">Days Worked</th>
                                    <th className="p-4 text-center">Sunday Overrides</th>
                                    <th className="p-4 text-right">Gross Earnings</th>
                                    <th className="p-4 text-right text-red-400 print-text-muted">Advance Deducted</th>
                                    <th className="p-4 text-right pr-6 text-emerald-400 print-text-dark font-black">Net Disbursed</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 print-border print-text-dark">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="p-12 text-center text-slate-500 font-bold uppercase tracking-wider">
                                            Loading ledger transactions...
                                        </td>
                                    </tr>
                                ) : ledgerStats.detailedPeriods.length > 0 ? (
                                    ledgerStats.detailedPeriods.map((rec) => (
                                        <tr key={rec.id} className="hover:bg-slate-900/10 transition-colors print-border">
                                            <td className="p-4 pl-6 font-bold text-white print-text-dark">{rec.periodName}</td>
                                            <td className="p-4 text-center">
                                                <span className="bg-slate-900 text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold border border-white/5 print-border print-text-dark print-bg-light">
                                                    {rec.attendanceDays} Days
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                {rec.sundaysWorked > 0 ? (
                                                    <span className="bg-sky-500/10 text-sky-400 px-2 py-0.5 rounded text-[10px] font-bold border border-sky-500/20">
                                                        +{rec.sundaysWorked} Sunday
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-600 font-bold">—</span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right font-mono text-slate-400 print-text-muted">{formatCurrency(rec.grossEarnings)}</td>
                                            <td className="p-4 text-right font-mono text-red-400 print-text-muted">-{formatCurrency(rec.advanceSalary)}</td>
                                            <td className="p-4 text-right pr-6 font-mono text-emerald-400 font-bold print-text-dark">{formatCurrency(rec.netPay)}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="p-12 text-center text-slate-650 italic">
                                            No finalized payout historical records found for this range.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* SIGNATURE APPENDIX BLOCK (Only visible on PDF print) */}
                <div className="hidden print-only mt-16 print-text-dark">
                    <div className="flex justify-between items-center text-xs">
                        <div className="flex flex-col items-center gap-1 w-[200px]">
                            <div className="w-full border-b border-slate-300 h-10 mb-1"></div>
                            <span className="font-bold print-text-muted">EMPLOYEE SIGNATURE</span>
                            <span className="text-[10px] text-slate-400">Date: ____ / ____ / ________</span>
                        </div>
                        <div className="flex flex-col items-center gap-1 w-[200px]">
                            <div className="w-full border-b border-slate-300 h-10 mb-1"></div>
                            <span className="font-bold print-text-muted">AUTHORIZED SIGNATORY</span>
                            <span className="text-[10px] text-slate-400">Maa Travels HR Department</span>
                        </div>
                    </div>
                    <div className="text-center text-[9px] text-slate-400 mt-12 uppercase tracking-widest">
                        This ledger is an official employment summary report. Mapped strictly under company payroll epoch parameters.
                    </div>
                </div>
            </div>
        </div>
    );
};
