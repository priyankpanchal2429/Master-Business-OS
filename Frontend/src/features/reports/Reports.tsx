'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis,
    CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { getEmployees } from '../employees/employee.service';
import { getEmployeePayslipsHistory } from '../payroll/payroll.service';
import { isDayPresent, DAILY_BONUS_RATE, calculatePeriodBonus } from '../payroll/salary-utils';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { useBusinessYear } from '../../contexts/BusinessYearContext';
import { formatIndianDate } from '../../utils/dateUtils';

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
    return formatIndianDate(dateStr);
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
    
    // UI Layout Navigation Tab
    const [activeTab, setActiveTab] = useState<'ledger' | 'charts'>('ledger');
    
    const { selectedYear } = useBusinessYear();
    const yearStart = selectedYear?.startDate ? selectedYear.startDate.split('T')[0] : '2025-10-27';
    const yearEnd = selectedYear?.endDate ? selectedYear.endDate.split('T')[0] : new Date().toISOString().split('T')[0];

    // Date Range Presets States
    const [startDate, setStartDate] = useState(yearStart);
    const [endDate, setEndDate] = useState(yearEnd);
    const [presetActive, setPresetActive] = useState<string>('all_time');

    // Sync when operational year switches
    useEffect(() => {
        if (selectedYear) {
            const s = selectedYear.startDate.split('T')[0];
            const e = selectedYear.endDate ? selectedYear.endDate.split('T')[0] : new Date().toISOString().split('T')[0];
            setStartDate(s);
            setEndDate(e);
        }
    }, [selectedYear]);

    // Payslip Integration Toggle
    const [attachToPayslip, setAttachToPayslip] = useState<boolean>(() => {
        const saved = localStorage.getItem('business_os_attach_earnings_report_to_payslip');
        return saved !== 'false'; // Default to true
    });

    // Ongoing/Draft Period Integration Toggle
    const [includeOngoing, setIncludeOngoing] = useState<boolean>(() => {
        const saved = localStorage.getItem('business_os_reports_include_ongoing');
        return saved !== 'false'; // Default to true
    });

    const handleToggleOngoing = (checked: boolean) => {
        setIncludeOngoing(checked);
        localStorage.setItem('business_os_reports_include_ongoing', checked ? 'true' : 'false');
    };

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

    // Get currently selected employee details
    const selectedEmployee = useMemo(() => {
        return employees.find(e => (e.id || e._id) === selectedEmpId) || null;
    }, [selectedEmpId, employees]);

    // Handle LocalStorage Sync for Toggle
    const handleToggleAttach = (checked: boolean) => {
        setAttachToPayslip(checked);
        localStorage.setItem('business_os_attach_earnings_report_to_payslip', checked ? 'true' : 'false');
    };

    // Preset Date Handler
    const setDatePreset = (preset: 'last_4_weeks' | 'last_3_months' | 'last_6_months' | 'last_12_months' | 'all_time') => {
        setPresetActive(preset);
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        setEndDate(todayStr);

        const start = new Date();
        if (preset === 'last_4_weeks') {
            start.setDate(today.getDate() - 28);
        } else if (preset === 'last_3_months') {
            start.setMonth(today.getMonth() - 3);
        } else if (preset === 'last_6_months') {
            start.setMonth(today.getMonth() - 6);
        } else if (preset === 'last_12_months') {
            start.setFullYear(today.getFullYear() - 1);
        } else if (preset === 'all_time') {
            setStartDate(yearStart);
            return;
        }
        setStartDate(start.toISOString().split('T')[0]);
    };

    // --- Core Analytics & Ledger Aggregator ---
    const ledgerStats = useMemo(() => {
        let totalDaysWorked = 0;
        let totalEarnings = 0;
        let totalBonus = 0;
        let totalAdvance = 0;
        let sundayOverrideCount = 0;

        const start = startDate ? new Date(startDate) : new Date(yearStart);
        const end = endDate ? new Date(endDate) : new Date();
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        // Filter payslips strictly based on period start/end overlapping with range
        // Optionally include ongoing/draft periods based on user toggle
        const activePayslips = history.filter(p => {
            if (!includeOngoing && p.status !== 'PAID' && p.status !== 'APPROVED') return false;
            
            const pStart = p.payroll_period_id?.start_date ? new Date(p.payroll_period_id.start_date) : null;
            const pEnd = p.payroll_period_id?.end_date ? new Date(p.payroll_period_id.end_date) : null;
            
            if (!pStart || !pEnd) return false;
            return pStart <= end && pEnd >= start;
        });

        const detailedPeriods = activePayslips.map(p => {
            let periodWorkedDays = 0;
            let periodAdvance = 0;
            let periodSundaysWorked = 0;

            if (p.timesheet && Array.isArray(p.timesheet)) {
                p.timesheet.forEach(day => {
                    if (!day.date) return;
                    const dayDate = new Date(day.date);
                    if (dayDate >= start && dayDate <= end) {
                        const isPresent = isDayPresent(day);
                        
                        const isSunday = dayDate.getDay() === 0;

                        if (isSunday) {
                            if (isPresent) {
                                periodWorkedDays++;
                                periodSundaysWorked++;
                            }
                        } else {
                            if (isPresent) {
                                periodWorkedDays++;
                            }
                        }
                    }
                });
            }

            if (p.advance_entries && Array.isArray(p.advance_entries)) {
                p.advance_entries.forEach(adv => {
                    if (!adv.date) return;
                    const advDate = new Date(adv.date);
                    if (advDate >= start && advDate <= end) {
                        periodAdvance += Number(adv.amount || 0);
                    }
                });
            } else if (p.total_deductions > 0) {
                periodAdvance = Number(p.total_deductions || 0);
            }

            totalDaysWorked += periodWorkedDays;
            sundayOverrideCount += periodSundaysWorked;
            totalAdvance += periodAdvance;

            const loanEmi = Number(p.loan_emi_amount || 0);
            const deductions = Number(p.total_deductions || 0);
            const net = Number(p.net_pay || 0);
            const periodGross = net + deductions + loanEmi;

            totalEarnings += periodGross;
            const periodStartDate = p.payroll_period_id?.start_date || '';
            const periodBonus = calculatePeriodBonus(periodStartDate, periodWorkedDays, periodGross);
            totalBonus += periodBonus;

            return {
                id: p.id || (p as any)._id,
                periodName: p.periodName !== 'Unknown Period' ? p.periodName : formatDate(p.payroll_period_id?.start_date || ''),
                status: p.status,
                attendanceDays: periodWorkedDays,
                sundaysWorked: periodSundaysWorked,
                grossEarnings: periodGross,
                advanceSalary: periodAdvance,
                netPay: net,
                bonusEarned: periodBonus,
                timesheet: p.timesheet || []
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
    }, [history, startDate, endDate, includeOngoing]);

    // --- TIME SERIES CHARTS PROCESSING ---
    const visualAnalyticsData = useMemo(() => {
        const chronologicalPeriods = [...ledgerStats.detailedPeriods].reverse();
        
        // 1. Group Attendance Days worked by Calendar Week and Month
        const weekMap: Record<string, { label: string, daysWorked: number, sundaysWorked: number, standardDays: number }> = {};
        const monthMap: Record<string, { label: string, daysWorked: number, sundaysWorked: number, standardDays: number, grossEarnings: number, advancesTaken: number }> = {};

        chronologicalPeriods.forEach(p => {
            if (!p.timesheet) return;
            p.timesheet.forEach((day: PayslipDay) => {
                if (!day.date) return;
                const dDate = new Date(day.date);
                const isPresent = isDayPresent(day);

                const isSunday = dDate.getDay() === 0;

                // Calendar Week Key Finder (Get Monday)
                const tempDate = new Date(dDate);
                const dayOfWeek = tempDate.getDay();
                const diff = tempDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
                const monday = new Date(tempDate.setDate(diff));
                const weekKey = monday.toISOString().split('T')[0];
                const weekLabel = monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

                if (!weekMap[weekKey]) {
                    weekMap[weekKey] = { label: weekLabel, daysWorked: 0, sundaysWorked: 0, standardDays: 0 };
                }

                if (isSunday) {
                    if (isPresent) {
                        weekMap[weekKey].daysWorked++;
                        weekMap[weekKey].sundaysWorked++;
                    }
                } else {
                    weekMap[weekKey].standardDays++;
                    if (isPresent) {
                        weekMap[weekKey].daysWorked++;
                    }
                }

                // Month Key Finder (YYYY-MM)
                const monthKey = `${dDate.getFullYear()}-${String(dDate.getMonth() + 1).padStart(2, '0')}`;
                const monthLabel = dDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

                if (!monthMap[monthKey]) {
                    monthMap[monthKey] = { label: monthLabel, daysWorked: 0, sundaysWorked: 0, standardDays: 0, grossEarnings: 0, advancesTaken: 0 };
                }

                if (isSunday) {
                    if (isPresent) {
                        monthMap[monthKey].daysWorked++;
                        monthMap[monthKey].sundaysWorked++;
                    }
                } else {
                    monthMap[monthKey].standardDays++;
                    if (isPresent) {
                        monthMap[monthKey].daysWorked++;
                    }
                }
            });
        });

        // 2. Earnings and Advance Period trends & Cumulative totals
        let runningEarningsTotal = 0;
        let runningAdvancesTotal = 0;

        const periodGrowthTrends = chronologicalPeriods.map(p => {
            runningEarningsTotal += p.grossEarnings;
            runningAdvancesTotal += p.advanceSalary;

            // Merge values into monthly aggregations based on period start date
            const dateRef = p.timesheet?.[0]?.date ? new Date(p.timesheet[0].date) : new Date();
            const monthKey = `${dateRef.getFullYear()}-${String(dateRef.getMonth() + 1).padStart(2, '0')}`;
            if (monthMap[monthKey]) {
                monthMap[monthKey].grossEarnings += p.grossEarnings;
                monthMap[monthKey].advancesTaken += p.advanceSalary;
            }

            return {
                name: p.periodName,
                "Earnings Per Cycle": p.grossEarnings,
                "Cumulative Earnings": runningEarningsTotal,
                "Advance Taken": p.advanceSalary,
                "Running Advances": runningAdvancesTotal
            };
        });

        // Map Weekly Attendance trend
        const weeklyAttendanceTrend = Object.keys(weekMap).sort().map(k => {
            const w = weekMap[k];
            // Standard working days Mon-Sat = 6. Attendance percentage = (Worked standard days / 6) * 100
            const workDaysRatio = w.standardDays > 0 ? (w.daysWorked - w.sundaysWorked) / w.standardDays : 0;
            const percentage = Math.min(100, Math.round(workDaysRatio * 100));
            return {
                name: w.label,
                "Days Worked": w.daysWorked,
                "Sunday Overrides": w.sundaysWorked,
                "Attendance Ratio": percentage
            };
        });

        // Map Monthly Earnings / Attendance trends
        const monthlyTrends = Object.keys(monthMap).sort().map(k => {
            const m = monthMap[k];
            const ratio = m.standardDays > 0 ? (m.daysWorked - m.sundaysWorked) / m.standardDays : 0;
            const percentage = Math.min(100, Math.round(ratio * 100));
            return {
                name: m.label,
                "Days Worked": m.daysWorked,
                "Sunday Overrides": m.sundaysWorked,
                "Attendance Ratio": percentage,
                "Monthly Earnings": m.grossEarnings,
                "Advances Taken": m.advancesTaken
            };
        });

        return {
            weeklyAttendanceTrend,
            monthlyTrends,
            periodGrowthTrends
        };
    }, [ledgerStats.detailedPeriods]);

    // --- CHART IMAGE DOWNLOAD TRIGGER (SVG XML SERIALIZATION) ---
    const triggerSVGDownload = (chartId: string, filename: string) => {
        const container = document.getElementById(chartId);
        if (!container) return;
        const svgElement = container.querySelector('svg');
        if (!svgElement) return;
        
        const serializer = new XMLSerializer();
        const svgString = serializer.serializeToString(svgElement);
        const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);
        
        const downloadLink = document.createElement('a');
        downloadLink.href = svgUrl;
        downloadLink.download = `${filename}.svg`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    };

    // --- DATA TABLE TO EXCEL / CSV EXPORT TRIGGER ---
    const triggerCSVExport = () => {
        if (!selectedEmployee) return;
        
        let csvContent = "data:text/csv;charset=utf-8,";
        
        // 1. Title Header
        csvContent += `EMPLOYEE EARNINGS LEDGER REPORT\n`;
        csvContent += `Employee Name,${selectedEmployee.first_name} ${selectedEmployee.last_name}\n`;
        csvContent += `Role / Department,${selectedEmployee.job_title || 'Staff'} / ${selectedEmployee.department || 'Operations'}\n`;
        csvContent += `Start Date,${startDate}\n`;
        csvContent += `End Date,${endDate}\n\n`;

        // 2. Summary cards
        csvContent += `SUMMARY METRICS\n`;
        csvContent += `Total Days Worked,${ledgerStats.totalDaysWorked}\n`;
        csvContent += `Gross Earnings to Date,INR ${ledgerStats.totalEarnings}\n`;
        csvContent += `Total Bonus Credited,INR ${ledgerStats.totalBonus}\n`;
        csvContent += `Total Advance Taken,INR ${ledgerStats.totalAdvance}\n`;
        csvContent += `Net Earnings to Date,INR ${ledgerStats.netEarnings}\n\n`;

        // 3. Ledger details
        csvContent += `DETAILED HISTORY PAYOUT LEDGER\n`;
        csvContent += `Payroll Period,Status,Days Worked,Sundays Worked,Gross Earnings,Advance Deducted,Net Disbursed\n`;
        
        ledgerStats.detailedPeriods.forEach(p => {
            const statusLabel = p.status === 'DRAFT' ? 'Ongoing' : (p.status || 'Paid');
            csvContent += `"${p.periodName}","${statusLabel}",${p.attendanceDays},${p.sundaysWorked},${p.grossEarnings},${p.advanceSalary},${p.netPay}\n`;
        });

        // 4. Download Trigger
        const encodedUri = encodeURI(csvContent);
        const downloadLink = document.createElement('a');
        downloadLink.setAttribute('href', encodedUri);
        const fileLabel = `${selectedEmployee.first_name}_${selectedEmployee.last_name}_Earnings_Report.csv`;
        downloadLink.setAttribute('download', fileLabel);
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    };

    return (
        <div className="min-h-screen flex flex-col gap-6 text-slate-900 dark:text-dark-text pb-20">
            {/* Print configuration for gorgeous outputs */}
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
                    .print-chart-card { page-break-before: always; margin-top: 15px; }
                    @page { size: A4 portrait; margin: 0; }
                }`}
            </style>

            {/* HEADER & TOP CONTROLS */}
            <div className="no-print space-y-6">
                <PageHeader
                    title="Employee Reports Ledger"
                    subtitle="Visualize and analyze employee earnings, attendance, and advance records."
                    actions={
                        <div className="flex gap-4 items-center">
                            {/* Toggle Switch: Attach to Payslips */}
                            <div className="flex items-center gap-3 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2 shadow-sm">
                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Attach to Payslips</span>
                                <button
                                    onClick={() => handleToggleAttach(!attachToPayslip)}
                                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${attachToPayslip ? 'bg-emerald-500' : 'bg-slate-200'}`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-card shadow ring-0 transition duration-200 ease-in-out ${attachToPayslip ? 'translate-x-5' : 'translate-x-0'}`}
                                    />
                                </button>
                            </div>

                            {/* Toggle Switch: Include Ongoing Cycle */}
                            <div className="flex items-center gap-3 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2 shadow-sm">
                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Include Ongoing Cycle</span>
                                <button
                                    onClick={() => handleToggleOngoing(!includeOngoing)}
                                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${includeOngoing ? 'bg-blue-600' : 'bg-slate-200'}`}
                                    title="Toggle inclusion of current unfinalized cycle in cumulative statistics"
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-card shadow ring-0 transition duration-200 ease-in-out ${includeOngoing ? 'translate-x-5' : 'translate-x-0'}`}
                                    />
                                </button>
                            </div>
                            <button
                                onClick={triggerCSVExport}
                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-900 dark:text-dark-text px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 text-sm transition-all shadow-sm"
                            >
                                <Icons.Grid className="w-4 h-4 text-emerald-500" /> Export Excel
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-900 dark:text-dark-text px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 text-sm transition-all shadow-sm"
                            >
                                <Icons.Download className="w-4 h-4 text-blue-500" /> Export PDF
                            </button>
                        </div>
                    }
                />

                {/* SEARCH, PRESET FILTERS & CUSTOM DATETIMES */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-white dark:bg-dark-card p-6 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card">
                    {/* Native Select Employee */}
                    <div className="flex flex-col gap-2">
                        <label className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest">Select Employee</label>
                        <div className="relative">
                            <select
                                value={selectedEmpId}
                                onChange={(e) => setSelectedEmpId(e.target.value)}
                                className="w-full appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-4 pr-10 py-3.5 rounded-xl font-bold focus:outline-none focus:border-blue-500 transition-colors text-sm h-full cursor-pointer shadow-sm"
                            >
                                {employees.map(emp => (
                                    <option key={emp.id || emp._id} value={emp.id || emp._id} className="bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text">
                                        {emp.first_name} {emp.last_name} ({emp.job_title || 'Staff'})
                                    </option>
                                ))}
                            </select>
                            <Icons.ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </div>

                    {/* Date presets & pickers */}
                    <div className="flex flex-col gap-2 lg:col-span-2">
                        <label className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest">Select Date Range</label>
                        <div className="flex flex-col md:flex-row gap-4 items-center">
                            <div className="flex items-center gap-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl p-1.5 w-full md:w-auto shadow-sm">
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => {
                                        setStartDate(e.target.value);
                                        setPresetActive('custom');
                                    }}
                                    className="bg-transparent text-slate-900 dark:text-dark-text text-sm border-none focus:ring-0 px-3 outline-none"
                                />
                                <span className="text-slate-400 font-bold">to</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => {
                                        setEndDate(e.target.value);
                                        setPresetActive('custom');
                                    }}
                                    className="bg-transparent text-slate-900 dark:text-dark-text text-sm border-none focus:ring-0 px-3 outline-none"
                                />
                            </div>

                            {/* Presets Segment Pills */}
                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    onClick={() => setDatePreset('last_4_weeks')}
                                    className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm ${presetActive === 'last_4_weeks' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                                >
                                    Last 4 W
                                </button>
                                <button
                                    onClick={() => setDatePreset('last_3_months')}
                                    className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm ${presetActive === 'last_3_months' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                                >
                                    3 Months
                                </button>
                                <button
                                    onClick={() => setDatePreset('last_6_months')}
                                    className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm ${presetActive === 'last_6_months' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                                >
                                    6 Months
                                </button>
                                <button
                                    onClick={() => setDatePreset('last_12_months')}
                                    className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm ${presetActive === 'last_12_months' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                                >
                                    12 Months
                                </button>
                                <button
                                    onClick={() => setDatePreset('all_time')}
                                    className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm ${presetActive === 'all_time' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                                >
                                    All Time
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* TABS SELECTOR FOR SCREEN HUB */}
                <div className="flex border-b border-slate-200 dark:border-dark-border">
                    <button
                        onClick={() => setActiveTab('ledger')}
                        className={`px-6 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${activeTab === 'ledger' ? 'border-blue-600 text-slate-900 dark:text-dark-text' : 'border-transparent text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                    >
                        <Icons.List className="w-4 h-4" /> Detailed Ledger Table
                    </button>
                    <button
                        onClick={() => setActiveTab('charts')}
                        className={`px-6 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${activeTab === 'charts' ? 'border-blue-600 text-slate-900 dark:text-dark-text' : 'border-transparent text-slate-500 dark:text-dark-muted hover:text-slate-900'}`}
                    >
                        <Icons.Reports className="w-4 h-4" /> Graphs & Analytics
                    </button>
                </div>
            </div>

            {/* LEDGER PRINT & VIEW AREA */}
            <div id="earnings-ledger-print-wrapper" className="flex flex-col gap-6 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-[0_4px_24px_rgba(0,0,0,0.02)] p-8 rounded-3xl relative">
                
                {/* Printable Header */}
                <div className="hidden print-only print-text-dark border-b-2 border-slate-800 pb-4 mb-4">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-3xl font-black uppercase tracking-tight">Cumulative Earnings Report</h1>
                            <p className="text-xs font-bold print-text-muted mt-1">Official Employment Statistics & Performance Summary</p>
                            <div className="text-[10px] print-text-muted mt-1 font-mono">
                                RANGE: {formatDate(startDate)} — {formatDate(endDate)}
                            </div>
                        </div>
                        {selectedEmployee && (
                            <div className="text-right">
                                <div className="text-lg font-black">{selectedEmployee.first_name} {selectedEmployee.last_name}</div>
                                <div className="text-xs font-bold uppercase tracking-wider print-text-muted mt-0.5">{selectedEmployee.job_title || 'Staff'}</div>
                                <div className="text-[9px] print-text-muted mt-0.5">Start Epoch: {formatDate(yearStart)}</div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Profile card summary */}
                {selectedEmployee && (
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-2xl gap-4 print-border print-bg-light print-text-dark">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-dark-card p-0.5 border border-slate-200 dark:border-dark-border shadow-sm flex-shrink-0 print-border">
                                <div className="w-full h-full rounded-xl overflow-hidden bg-white dark:bg-dark-card flex items-center justify-center">
                                    <LazyAvatar employeeId={selectedEmpId} name={selectedEmployee.first_name} size={56} variant="simple" className="w-full h-full" />
                                </div>
                            </div>
                            <div>
                                <h2 className="text-xl font-black text-slate-900 dark:text-dark-text truncate print-text-dark">{selectedEmployee.first_name} {selectedEmployee.last_name}</h2>
                                <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted mt-0.5 print-text-muted">{selectedEmployee.job_title || 'Staff Member'} • {selectedEmployee.department || 'Operations'}</p>
                            </div>
                        </div>
                        <div className="text-left sm:text-right">
                            <span className="block text-[9px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest">Base Salary Scale</span>
                            <span className="text-md font-black text-blue-600">
                                {selectedEmployee.per_day_salary ? `${formatCurrency(selectedEmployee.per_day_salary)}/Day` : `${formatCurrency(selectedEmployee.base_salary)}/Month`}
                            </span>
                            <span className="block text-[9px] text-slate-400 mt-1 uppercase font-bold">Standard epoch: {formatDate(yearStart)}</span>
                        </div>
                    </div>
                )}

                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-2xl p-5 border-l-4 border-l-sky-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1 print-text-muted">Total Days Worked</h4>
                        <div className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight tabular-nums flex items-baseline gap-1 print-text-dark">
                            {ledgerStats.totalDaysWorked} <span className="text-[10px] text-slate-400 font-bold uppercase">Days</span>
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 uppercase font-bold print-text-muted">Includes {ledgerStats.sundayOverrideCount} Sundays worked</p>
                    </div>

                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-2xl p-5 border-l-4 border-l-blue-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1 print-text-muted">Gross Earnings</h4>
                        <div className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.totalEarnings)}
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 uppercase font-bold print-text-muted">Total Gross Earnings</p>
                    </div>

                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-2xl p-5 border-l-4 border-l-purple-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1 print-text-muted">Bonus Credited</h4>
                        <div className="text-2xl font-black text-purple-600 tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.totalBonus)}
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 uppercase font-bold print-text-muted">Credited till Date</p>
                    </div>

                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-2xl p-5 border-l-4 border-l-emerald-500 print-border print-bg-light print-text-dark">
                        <h4 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1 print-text-muted">Net Earnings</h4>
                        <div className="text-2xl font-black text-emerald-600 tracking-tight tabular-nums print-text-dark">
                            {formatCurrency(ledgerStats.netEarnings)}
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 uppercase font-bold print-text-muted">Less {formatCurrency(ledgerStats.totalAdvance)} advances</p>
                    </div>
                </div>

                {/* TAB CONTENT: 1. LEDGER TABLE (Screen default & always printed) */}
                {(activeTab === 'ledger' || typeof window === 'undefined') && (
                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-2xl overflow-hidden print-border print-bg-light flex flex-col">
                        <div className="p-4 border-b border-slate-200 dark:border-dark-border flex justify-between items-center print-border bg-slate-50 dark:bg-dark-bg print-bg-light">
                            <h3 className="text-xs font-black text-slate-900 dark:text-dark-text tracking-widest uppercase print-text-dark">Detailed historical ledger</h3>
                            <div className="text-[9px] text-slate-500 dark:text-dark-muted font-bold uppercase print-text-muted">Showing {ledgerStats.detailedPeriods.length} periods</div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted text-[9px] uppercase font-bold border-b border-slate-200 dark:border-dark-border tracking-wider print-border print-text-muted print-bg-light">
                                        <th className="p-4 pl-6">Payroll Period</th>
                                        <th className="p-4 text-center">Days Worked</th>
                                        <th className="p-4 text-center">Sunday Overrides</th>
                                        <th className="p-4 text-right">Gross Earnings</th>
                                        <th className="p-4 text-right text-red-600 print-text-muted">Advance Deducted</th>
                                        <th className="p-4 text-right pr-6 text-emerald-600 print-text-dark font-black">Net Disbursed</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 print-border print-text-dark">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={6} className="p-12 text-center text-slate-500 dark:text-dark-muted font-bold uppercase tracking-wider">
                                                Loading historical records...
                                            </td>
                                        </tr>
                                    ) : ledgerStats.detailedPeriods.length > 0 ? (
                                        ledgerStats.detailedPeriods.map((rec) => (
                                            <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors print-border">
                                                <td className="p-4 pl-6 font-bold text-slate-900 dark:text-dark-text print-text-dark">
                                                    <div className="flex items-center gap-2">
                                                        <span>{rec.periodName}</span>
                                                        {rec.status === 'DRAFT' && (
                                                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 uppercase tracking-wider print:border-amber-400">
                                                                Ongoing
                                                            </span>
                                                        )}
                                                        {rec.status === 'APPROVED' && (
                                                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 uppercase tracking-wider print:border-blue-400">
                                                                Approved
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="p-4 text-center">
                                                    <span className="bg-slate-100 dark:bg-dark-hover text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold border border-slate-200 dark:border-dark-border print-border print-text-dark print-bg-light">
                                                        {rec.attendanceDays} Days
                                                    </span>
                                                </td>
                                                <td className="p-4 text-center">
                                                    {rec.sundaysWorked > 0 ? (
                                                        <span className="bg-sky-50 text-sky-600 px-2 py-0.5 rounded text-[10px] font-bold border border-sky-200">
                                                            +{rec.sundaysWorked} Sunday
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 font-bold">—</span>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right font-mono text-slate-700 print-text-muted">{formatCurrency(rec.grossEarnings)}</td>
                                                <td className="p-4 text-right font-mono text-red-600 print-text-muted">-{formatCurrency(rec.advanceSalary)}</td>
                                                <td className="p-4 text-right pr-6 font-mono text-emerald-600 font-bold print-text-dark">{formatCurrency(rec.netPay)}</td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={6} className="p-12 text-center text-slate-400 italic">
                                                No approved history records found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB CONTENT: 2. GRAPHS & VISUAL ANALYTICS (Toggled in screen, added to print appendix) */}
                {(activeTab === 'charts' || typeof window === 'undefined') && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print print:flex print:flex-col print:gap-8 print-only print-chart-card">
                        
                        {/* CHART 1: ATTENDANCE TRENDS */}
                        <div id="attendance-chart-card" className="bg-white dark:bg-dark-card shadow-sm border border-slate-200 dark:border-dark-border p-6 rounded-2xl flex flex-col gap-4 print-border print-bg-light print-text-dark">
                            <div className="flex justify-between items-center border-b border-slate-200 dark:border-dark-border pb-3 print-border">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 dark:text-dark-text uppercase tracking-wider print-text-dark">1. Attendance Trends</h3>
                                    <p className="text-[10px] text-slate-500 dark:text-dark-muted print-text-muted mt-0.5">Days worked per week, Sundays worked, and ratios</p>
                                </div>
                                <div className="flex gap-2 no-print">
                                    <button 
                                        onClick={() => triggerSVGDownload('attendance-chart-container', 'Attendance_Trends')}
                                        className="bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-[10px] font-bold text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                                        title="Download graph image"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" /> SVG
                                    </button>
                                </div>
                            </div>
                            
                            <div id="attendance-chart-container" className="w-full h-[280px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={visualAnalyticsData.weeklyAttendanceTrend} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
                                        <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} />
                                        <YAxis stroke="#64748b" fontSize={9} tickLine={false} />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)', color: '#0f172a' }}
                                            formatter={(value, name) => [value, name]}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px', color: '#64748b' }} />
                                        <Bar dataKey="Days Worked" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Days Worked" />
                                        <Bar dataKey="Sunday Overrides" fill="#e11d48" radius={[4, 4, 0, 0]} name="Sunday Overrides" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* CHART 2: EARNINGS TRENDS & GROWTH */}
                        <div id="earnings-chart-card" className="bg-white dark:bg-dark-card shadow-sm border border-slate-200 dark:border-dark-border p-6 rounded-2xl flex flex-col gap-4 print-border print-bg-light print-text-dark print-chart-card">
                            <div className="flex justify-between items-center border-b border-slate-200 dark:border-dark-border pb-3 print-border">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 dark:text-dark-text uppercase tracking-wider print-text-dark">2. Earnings Trends & YTD Growth</h3>
                                    <p className="text-[10px] text-slate-500 dark:text-dark-muted print-text-muted mt-0.5">Bi-weekly gross pay cycle against cumulative growth curve</p>
                                </div>
                                <div className="flex gap-2 no-print">
                                    <button 
                                        onClick={() => triggerSVGDownload('earnings-chart-container', 'Earnings_Trends')}
                                        className="bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-[10px] font-bold text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                                        title="Download graph image"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" /> SVG
                                    </button>
                                </div>
                            </div>
                            
                            <div id="earnings-chart-container" className="w-full h-[280px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={visualAnalyticsData.periodGrowthTrends} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorEgrowth" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
                                        <XAxis dataKey="name" stroke="#64748b" fontSize={8} tickLine={false} />
                                        <YAxis stroke="#64748b" fontSize={9} tickLine={false} tickFormatter={(val) => `₹${val / 1000}k`} />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)', color: '#0f172a' }}
                                            formatter={(value: unknown) => [formatCurrency(Number(value) || 0), '']}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px', color: '#64748b' }} />
                                        <Area type="monotone" dataKey="Cumulative Earnings" stroke="#10b981" fillOpacity={1} fill="url(#colorEgrowth)" name="Cumulative Earnings Growth" strokeWidth={2} />
                                        <Line type="monotone" dataKey="Earnings Per Cycle" stroke="#3b82f6" strokeWidth={2.5} name="Gross Per Cycle" dot={{ r: 3 }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* CHART 3: ADVANCE SALARY TRENDS */}
                        <div id="advance-chart-card" className="bg-white dark:bg-dark-card shadow-sm border border-slate-200 dark:border-dark-border p-6 rounded-2xl flex flex-col gap-4 print-border print-bg-light print-text-dark print-chart-card">
                            <div className="flex justify-between items-center border-b border-slate-200 dark:border-dark-border pb-3 print-border">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 dark:text-dark-text uppercase tracking-wider print-text-dark">3. Advance Salary History</h3>
                                    <p className="text-[10px] text-slate-500 dark:text-dark-muted print-text-muted mt-0.5">Advances taken by pay period and running sums</p>
                                </div>
                                <div className="flex gap-2 no-print">
                                    <button 
                                        onClick={() => triggerSVGDownload('advance-chart-container', 'Advance_Salary_Trends')}
                                        className="bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-[10px] font-bold text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                                        title="Download graph image"
                                    >
                                        <Icons.Download className="w-3.5 h-3.5" /> SVG
                                    </button>
                                </div>
                            </div>
                            
                            <div id="advance-chart-container" className="w-full h-[280px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={visualAnalyticsData.periodGrowthTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
                                        <XAxis dataKey="name" stroke="#64748b" fontSize={8} tickLine={false} />
                                        <YAxis stroke="#64748b" fontSize={9} tickLine={false} tickFormatter={(val) => `₹${val / 1000}k`} />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)', color: '#0f172a' }}
                                            formatter={(value: unknown) => [formatCurrency(Number(value) || 0), '']}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px', color: '#64748b' }} />
                                        <Bar dataKey="Advance Taken" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Advance Deducted" />
                                        <Line type="monotone" dataKey="Running Advances" stroke="#a855f7" strokeWidth={2} name="Total Advances Taken" dot={{ r: 2.5 }} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                    </div>
                )}

                {/* SIGNATURE appendix block for print layouts */}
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
