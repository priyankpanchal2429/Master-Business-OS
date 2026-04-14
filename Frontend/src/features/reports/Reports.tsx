import React, { useState, useEffect } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area
} from 'recharts';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { getPayrollPeriods, getPayrollPeriodById, PayrollPeriod } from '../payroll/payroll.service';
import { getEmployees } from '../employees/employee.service';
import { LazyAvatar } from '../../components/ui/LazyAvatar';

// Filter Types
type TimeFilter = 'Bi-Weekly' | 'Monthly' | 'Yearly' | 'All';

interface EmployeeStats {
    id: string;
    name: string;
    role: string;
    department: string;
    workingDays: number;
    workingHours: number;
    baseEarnings: number;
    totalBonus: number;
    totalEarnings: number;
    absentDays: number;
}

// Helper to count weekdays
const countWeekdays = (start: Date, end: Date) => {
    let count = 0;
    const cur = new Date(start);
    while (cur <= end) {
        const day = cur.getDay();
        if (day !== 0 && day !== 6) count++; // Exclude Sun/Sat
        cur.setDate(cur.getDate() + 1);
    }
    return count;
};

interface ChartData {
    name: string; // Month or Period Name
    workingDays: number;
    totalHours: number;
    attendanceRate: number;
    payrollCost: number;
    bonus: number;
}

export const Reports: React.FC = () => {
    const [filter, setFilter] = useState<TimeFilter>('Monthly');
    const [loading, setLoading] = useState(true);

    // Data State
    const [employeeStats, setEmployeeStats] = useState<EmployeeStats[]>([]);
    const [chartData, setChartData] = useState<ChartData[]>([]);
    const [totals, setTotals] = useState({ days: 0, hours: 0, cost: 0, bonus: 0 });
    const [selectedEmpId, setSelectedEmpId] = useState<string>('all');
    
    // Store unique employees found in the fetched data for the dropdown
    const [availableEmployees, setAvailableEmployees] = useState<{ id: string, name: string }[]>([]);

    useEffect(() => {
        const loadReportData = async () => {
            setLoading(true);
            try {
                // Parallel Fetch: Periods and Active Employees
                const [periodsRes, employeesList] = await Promise.all([
                    getPayrollPeriods(),
                    getEmployees()
                ]);

                // Set Dropdown Content (Active Employees Only)
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const activeEmps = (employeesList || []).map((e: any) => ({
                    id: e.id || e._id,
                    name: `${e.first_name} ${e.last_name}`
                }));
                setAvailableEmployees(activeEmps);

                // Create Set for quick active status lookup
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const activeEmpIds = new Set(activeEmps.map((e: any) => e.id));

                const allPeriods: PayrollPeriod[] = periodsRes.data || [];

                // 2. Filter Periods based on selection
                const now = new Date();
                let relevantPeriods = allPeriods;

                if (filter === 'Yearly') {
                    relevantPeriods = allPeriods.filter(p => new Date(p.start_date).getFullYear() === now.getFullYear());
                } else if (filter === 'Monthly') {
                    const sixMonthsAgo = new Date();
                    sixMonthsAgo.setMonth(now.getMonth() - 5);
                    relevantPeriods = allPeriods.filter(p => new Date(p.start_date) >= sixMonthsAgo);
                } else if (filter === 'Bi-Weekly') {
                    relevantPeriods = allPeriods.slice(0, 3);
                } else {
                    relevantPeriods = allPeriods;
                }

                // 3. Fetch Records for periods
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const recordsPromises = relevantPeriods.map(p => getPayrollPeriodById(p.id || (p as any)._id).then(res => ({ period: p, records: res.data || [] })));
                const results = await Promise.all(recordsPromises);

                // 4. Aggregation Logic
                const empMap = new Map<string, EmployeeStats>();
                const periodChartData: ChartData[] = [];

                let totalDays = 0;
                let totalHours = 0;
                let totalCost = 0;
                let totalBonus = 0;

                results.forEach(({ period, records }) => {
                    let pCost = 0;
                    let pBonus = 0;
                    let pDays = 0;
                    let pPossibleDays = 0;

                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const filteredRecords = records.filter((r: any) => {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const rEmpId = (r.employee_id as any)?._id || r.employee_id;
                        const isActive = activeEmpIds.has(rEmpId);
                        const matchesSelection = selectedEmpId === 'all' || rEmpId === selectedEmpId;
                        return isActive && matchesSelection;
                    });

                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    filteredRecords.forEach((r: any) => {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const empId = (r.employee_id as any)?._id || r.employee_id;
                        const empName = `${r.first_name} ${r.last_name}`;

                        const current = empMap.get(empId) || {
                            id: empId,
                            name: empName,
                            role: r.job_title || 'N/A',
                            department: r.department || 'N/A',
                            workingDays: 0,
                            workingHours: 0,
                            baseEarnings: 0,
                            totalBonus: 0,
                            totalEarnings: 0,
                            absentDays: 0
                        };

                        let recDays = 0;
                        let recHours = 0;

                        if (r.timesheet && Array.isArray(r.timesheet)) {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            r.timesheet.forEach((day: any) => {
                                // A day is present if any core work condition is met
                                const isPresent = (day.startTime && day.startTime.trim() !== '') || 
                                                  (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                                                  (day.otStartTime && day.otStartTime.trim() !== '');

                                if (isPresent) {
                                    recDays++;
                                    pDays++;
                                    recHours += Number(day.normalHours || 0) + Number(day.otHours || 0);
                                }
                                pPossibleDays++;
                            });
                        }

                        const recBase = Number(r.base_salary || 0);
                        const recBonus = Number(r.total_additions || 0);
                        const recNet = Number(r.net_pay || 0);

                        const periodWeekdays = countWeekdays(new Date(period.start_date), new Date(period.end_date));
                        const recAbsent = Math.max(0, periodWeekdays - recDays);

                        current.workingDays += recDays;
                        current.workingHours += recHours;
                        current.baseEarnings += recBase;
                        current.totalBonus += recBonus;
                        current.totalEarnings += recNet;
                        current.absentDays += recAbsent;

                        empMap.set(empId, current);

                        totalDays += recDays;
                        totalHours += recHours;
                        totalCost += recNet;
                        totalBonus += recBonus;

                        pCost += recBase;
                        pBonus += recBonus;
                    });

                    let periodTotalHours = 0;
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    filteredRecords.forEach((r: any) => {
                        if (r.timesheet && Array.isArray(r.timesheet)) {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            r.timesheet.forEach((day: any) => {
                                const isPresent = (day.startTime && day.startTime.trim() !== '') || 
                                                  (day.travelStartTime && day.travelStartTime.trim() !== '') || 
                                                  (day.otStartTime && day.otStartTime.trim() !== '');
                                if (isPresent) {
                                    periodTotalHours += Number(day.normalHours || 0) + Number(day.otHours || 0);
                                }
                            });
                        }
                    });

                    periodChartData.push({
                        name: new Date(period.start_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }),
                        workingDays: pDays,
                        totalHours: Number(periodTotalHours.toFixed(1)),
                        attendanceRate: pPossibleDays > 0 ? Math.round((pDays / pPossibleDays) * 100) : 0,
                        payrollCost: pCost,
                        bonus: pBonus
                    });
                });

                setEmployeeStats(Array.from(empMap.values()));
                setChartData(periodChartData.reverse());
                setTotals({ days: totalDays, hours: totalHours, cost: totalCost, bonus: totalBonus });

            } catch (error) {
                console.error("Failed to load reports", error);
            } finally {
                setLoading(false);
            }
        };

        loadReportData();
    }, [filter, selectedEmpId]);

    // Calculate Average Attendance Gauge
    const avgAttendance = chartData.length > 0 
        ? Math.round(chartData.reduce((acc, curr) => acc + curr.attendanceRate, 0) / chartData.length)
        : 0;

    return (
        <div className="min-h-screen flex flex-col gap-6 font-['Inter'] text-slate-200 pb-12">
            {/* Elegant Header with Translucent Filter Segmentation */}
            <div className="flex-shrink-0">
                <PageHeader
                    title="Reports & Analytics"
                    subtitle="Futuristic breakdown of workforce performance, economics, and trends."
                    actions={
                        <div className="flex gap-4">
                            {/* Glassmorphism Segmented Controls */}
                            <div className="flex items-center bg-[#0f172a]/60 backdrop-blur-xl p-1 rounded-xl border border-white/10 shadow-inner">
                                {(['Bi-Weekly', 'Monthly', 'Yearly', 'All'] as TimeFilter[]).map((f) => (
                                    <button
                                        key={f}
                                        onClick={() => setFilter(f)}
                                        className={`px-5 py-2 rounded-lg text-xs tracking-wide font-bold transition-all duration-300 ease-out ${filter === f
                                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]'
                                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        {f}
                                    </button>
                                ))}
                            </div>

                            {/* Neon Outline Employee Selector */}
                            <div className="relative group">
                                <select
                                    value={selectedEmpId}
                                    onChange={(e) => setSelectedEmpId(e.target.value)}
                                    className="appearance-none bg-[#0f172a]/60 backdrop-blur-xl text-white pl-4 pr-10 py-2.5 rounded-xl border border-white/10 font-bold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all group-hover:border-white/20 h-full text-sm shadow-inner"
                                >
                                    <option value="all">Global View</option>
                                    {availableEmployees.map(emp => (
                                        <option key={emp.id} value={emp.id} className="bg-[#1e293b]">{emp.name}</option>
                                    ))}
                                </select>
                                <Icons.ChevronDown className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none group-hover:translate-y-[1px] transition-transform" />
                            </div>

                            <button className="bg-[#0f172a]/60 hover:bg-white/10 backdrop-blur-xl text-white px-5 rounded-xl font-bold border border-white/10 hover:border-white/20 transition-all flex items-center justify-center gap-2 text-sm shadow-[0_4px_15px_rgba(0,0,0,0.2)] active:scale-95">
                                <Icons.Download className="w-4 h-4 text-emerald-400" /> <span className="hidden sm:inline">Export CSV</span>
                            </button>
                        </div>
                    }
                />

                {/* Hero Dashboard KPI Cards (Neon Glassmorphism) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
                    {/* Total Revenue/Cost Card */}
                    <div className="bg-[#1e293b]/40 backdrop-blur-lg border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-emerald-500/30 transition-colors duration-500 shadow-xl">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -mr-10 -mt-10 group-hover:bg-emerald-500/20 transition-all duration-700"></div>
                        <div className="flex justify-between items-start relative z-10">
                            <div>
                                <h4 className="text-xs font-black text-emerald-400/80 uppercase tracking-widest mb-1 shadow-sm">Total Disbursed</h4>
                                <div className="text-3xl font-black tracking-tight text-white mt-1">₹{totals.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-900/40 border border-emerald-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.15)]">
                                <Icons.Rupee className="w-6 h-6 text-emerald-400" />
                            </div>
                        </div>
                        <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-emerald-400/70">
                            <Icons.ArrowUpRight className="w-3.5 h-3.5" /> <span className="uppercase tracking-wide">Overall Payload</span>
                        </div>
                    </div>

                    {/* Total Bonus Transferred */}
                    <div className="bg-[#1e293b]/40 backdrop-blur-lg border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-amethyst-500/30 transition-colors duration-500 shadow-xl">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -mr-10 -mt-10 group-hover:bg-purple-500/20 transition-all duration-700"></div>
                        <div className="flex justify-between items-start relative z-10">
                            <div>
                                <h4 className="text-xs font-black text-purple-400/80 uppercase tracking-widest mb-1">Bonus Distributed</h4>
                                <div className="text-3xl font-black tracking-tight text-white mt-1">₹{totals.bonus.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/20 to-purple-900/40 border border-purple-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.15)]">
                                <Icons.Star className="w-6 h-6 text-purple-300" />
                            </div>
                        </div>
                        <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-purple-400/70">
                            <Icons.Star className="w-3.5 h-3.5" /> <span className="uppercase tracking-wide">Incentives Earned</span>
                        </div>
                    </div>

                    {/* Productivity Tracking  */}
                    <div className="bg-[#1e293b]/40 backdrop-blur-lg border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-cyan-500/30 transition-colors duration-500 shadow-xl">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-3xl -mr-10 -mt-10 group-hover:bg-cyan-500/20 transition-all duration-700"></div>
                        <div className="flex justify-between items-start relative z-10">
                            <div>
                                <h4 className="text-xs font-black text-cyan-400/80 uppercase tracking-widest mb-1">Total Productivity</h4>
                                <div className="text-3xl font-black tracking-tight text-white mt-1">{totals.hours.toLocaleString()} <span className="text-sm text-cyan-500 font-bold ml-1 uppercase">Hrs</span></div>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-cyan-900/40 border border-cyan-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                                <Icons.Clock className="w-6 h-6 text-cyan-300" />
                            </div>
                        </div>
                        <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-cyan-400/70">
                            {/* Visual representation of days across hours */}
                            <span className="uppercase tracking-wide">Spanning {totals.days} Working Days</span>
                        </div>
                    </div>

                    {/* Efficiency/Attendance Gauge Equivalent */}
                    <div className="bg-[#1e293b]/40 backdrop-blur-lg border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-colors duration-500 shadow-xl">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl -mr-10 -mt-10 group-hover:bg-blue-500/20 transition-all duration-700"></div>
                        <div className="flex justify-between items-start relative z-10">
                            <div className="w-full">
                                <h4 className="text-xs font-black text-blue-400/80 uppercase tracking-widest mb-1">Avg Attendance</h4>
                                <div className="text-3xl font-black tracking-tight text-white mt-1">{avgAttendance}%</div>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-900/40 border border-blue-500/20 flex flex-shrink-0 items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                                <Icons.TrendingUp className="w-6 h-6 text-blue-400" />
                            </div>
                        </div>
                        {/* Mini Progress Bar replacing text */}
                        <div className="mt-6 w-full bg-[#0f172a] rounded-full h-2.5 border border-white/5 overflow-hidden">
                            <div className="bg-gradient-to-r from-blue-500 to-cyan-400 h-2.5 rounded-full transition-all duration-1000 ease-in-out shadow-[0_0_10px_rgba(56,189,248,0.6)]" style={{ width: `${avgAttendance}%` }}></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Futuristic Chart Array */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 relative z-10 w-full min-h-[450px]">
                {/* Attendance Volume - Upgraded to Neon Area Chart */}
                <div className="bg-[#1e293b]/40 backdrop-blur-2xl border border-white/5 rounded-3xl p-6 shadow-2xl flex flex-col h-full ring-1 ring-white/5">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h3 className="text-sm font-black text-white tracking-widest uppercase mb-1 drop-shadow-md">Productivity Volume Trend</h3>
                            <p className="text-xs text-slate-400">Hours logged per operational period</p>
                        </div>
                        <button className="text-blue-500 hover:text-blue-400 p-2 rounded-xl hover:bg-blue-500/10 transition-colors">
                            <Icons.MoreVertical className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="flex-1 w-full min-h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="neonCyan" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.6} />
                                        <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="neonBlue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} dy={10} minTickGap={20} />
                                <YAxis yAxisId="left" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                                <YAxis yAxisId="right" orientation="right" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} dx={10} hide />
                                <Tooltip
                                    cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '4 4' }}
                                    contentStyle={{ backgroundColor: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(10px)', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}
                                    itemStyle={{ color: '#e2e8f0', fontWeight: 'bold' }}
                                />
                                <Area yAxisId="right" type="monotone" dataKey="workingDays" name="Days Present" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#neonBlue)" activeDot={{ r: 6, fill: '#3b82f6', stroke: '#0f172a', strokeWidth: 2 }} />
                                <Area yAxisId="left" type="monotone" dataKey="totalHours" name="Total Hours" stroke="#06b6d4" strokeWidth={3} fillOpacity={1} fill="url(#neonCyan)" activeDot={{ r: 6, fill: '#06b6d4', stroke: '#0f172a', strokeWidth: 2 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Earnings & Bonus - Upgraded to Pill Stacked Bar */}
                <div className="bg-[#1e293b]/40 backdrop-blur-2xl border border-white/5 rounded-3xl p-6 shadow-2xl flex flex-col h-full ring-1 ring-white/5">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h3 className="text-sm font-black text-white tracking-widest uppercase mb-1 drop-shadow-md">Expenditure Distribution</h3>
                            <p className="text-xs text-slate-400">Regular salary vs Incentive allocations</p>
                        </div>
                        {/* Legend */}
                        <div className="flex items-center gap-3 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span> Salary</div>
                            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]"></span> Bonus</div>
                        </div>
                    </div>
                    <div className="flex-1 w-full min-h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }} barSize={14}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} dy={10} minTickGap={20} />
                                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val/1000}k`} />
                                <Tooltip
                                    cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                                    contentStyle={{ backgroundColor: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(10px)', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}
                                    formatter={(value: number | string | undefined) => [`₹${(Number(value) || 0).toLocaleString()}`]}
                                />
                                {/* Emulating sleek rounded bars inside Recharts */}
                                <Bar dataKey="payrollCost" name="Base Salary" stackId="a" fill="#10b981" radius={[0, 0, 10, 10]} />
                                <Bar dataKey="bonus" name="Bonus Issued" stackId="a" fill="#a855f7" radius={[10, 10, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Master Data Grid - Deep Glass Implementation */}
            <div className="bg-[#1e293b]/50 backdrop-blur-3xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/5 relative z-20">
                <div className="p-6 border-b border-white/5 bg-gradient-to-r from-blue-900/10 to-transparent flex flex-col md:flex-row md:justify-between items-center gap-4">
                    <h3 className="text-sm font-black text-white tracking-widest uppercase flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
                            <Icons.Users className="w-4 h-4" />
                        </div>
                        Workforce Performance Ledger
                    </h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse whitespace-nowrap">
                        <thead>
                            <tr className="bg-[#0f172a]/80 text-slate-400 text-[10px] uppercase tracking-widest border-b border-white/10">
                                <th className="p-5 font-black">Employee Detail</th>
                                <th className="p-5 font-black">Designation</th>
                                <th className="p-5 font-black text-center border-l border-white/5">Days Logged</th>
                                <th className="p-5 font-black text-center">Absences</th>
                                <th className="p-5 font-black text-right border-l border-white/5">Bonus Awarded</th>
                                <th className="p-5 font-black text-right">Net Payout</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-16 text-center">
                                        <div className="inline-flex items-center justify-center gap-3 border border-white/10 bg-[#1e293b] px-6 py-3 rounded-full shadow-lg">
                                            <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
                                            <span className="text-slate-300 font-medium text-sm tracking-wide">Syncing Ledgers...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : employeeStats.length > 0 ? (
                                employeeStats.map((emp) => (
                                    <tr key={emp.id} className="group hover:bg-white-[0.02] transition-all duration-300">
                                        <td className="p-4 pl-5">
                                            <div className="flex items-center gap-4">
                                                {/* Replaced standard circle with premium Avatar component */}
                                                <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 shadow-lg group-hover:scale-105 group-hover:shadow-[0_0_15px_rgba(59,130,246,0.3)] transition-all">
                                                    <LazyAvatar employeeId={emp.id} name={emp.name} size={40} className="w-full h-full object-cover" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-white tracking-wide group-hover:text-blue-300 transition-colors">{emp.name}</div>
                                                    <div className="text-[11px] text-slate-500 font-medium">{emp.department}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#0f172a] text-slate-300 border border-white/5">
                                                {emp.role}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center border-l border-white/5">
                                            <span className="text-blue-300 font-bold tabular-nums">{emp.workingDays}</span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`tabular-nums font-bold ${emp.absentDays > 0 ? 'text-red-400' : 'text-slate-600'}`}>
                                                {emp.absentDays}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right border-l border-white/5">
                                            <span className="text-purple-400 font-bold tabular-nums tracking-wide shadow-sm">
                                                ₹{emp.totalBonus.toLocaleString()}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right pr-5">
                                            <span className="text-emerald-400 font-black tabular-nums tracking-wide">
                                                ₹{emp.totalEarnings.toLocaleString()}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-16 text-center text-slate-500">
                                        <div className="flex flex-col items-center">
                                            <Icons.List className="w-10 h-10 mb-4 opacity-50" />
                                            <p className="text-sm font-medium tracking-wide">Zero records observed for this period scope.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {/* Dramatic Footer Totals */}
                        {!loading && employeeStats.length > 0 && (
                            <tfoot className="bg-[#0f172a] font-bold border-t border-blue-500/20">
                                <tr>
                                    <td colSpan={2} className="p-5 text-right text-blue-400/80 uppercase text-[10px] tracking-widest font-black">System Wide Totals</td>
                                    <td className="p-5 text-center text-white text-lg tabular-nums shadow-[0_0_15px_rgba(255,255,255,0.05)]">{totals.days}</td>
                                    <td className="p-5 text-center text-slate-700">-</td>
                                    <td className="p-5 text-right text-purple-300 text-lg tabular-nums">₹{totals.bonus.toLocaleString()}</td>
                                    <td className="p-5 text-right text-emerald-400 text-xl font-black tracking-tighter tabular-nums drop-shadow-md pr-5">
                                        ₹{totals.cost.toLocaleString()}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
};
