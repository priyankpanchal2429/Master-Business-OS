import React, { useState, useEffect } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line
} from 'recharts';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { getPayrollPeriods, getPayrollPeriodById, PayrollPeriod } from '../payroll/payroll.service';

import { getEmployees } from '../employees/employee.service';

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
    const [totals, setTotals] = useState({ days: 0, hours: 0, cost: 0 });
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
                    // Last 6 months for trend analysis
                    const sixMonthsAgo = new Date();
                    sixMonthsAgo.setMonth(now.getMonth() - 5);
                    relevantPeriods = allPeriods.filter(p => new Date(p.start_date) >= sixMonthsAgo);
                } else if (filter === 'Bi-Weekly') {
                    // Bi-Weekly (Last 3 periods approx)
                    relevantPeriods = allPeriods.slice(0, 3);
                } else {
                    // ALL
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

                results.forEach(({ period, records }) => {
                    let pCost = 0;
                    let pBonus = 0;
                    let pDays = 0;
                    let pPossibleDays = 0;

                    // Filter records if specific employee selected AND ensure only active employees are processed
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

                        // --- Employee Stats ---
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
                                if (day.startTime && day.endTime) {
                                    recDays++;
                                    pDays++;
                                    // Sum normal hours
                                    recHours += Number(day.normalHours || 0);
                                }
                                // Count possible workdays based on records? 
                                // Simplified: If record exists, assume day was scheduled
                                pPossibleDays++;
                            });
                        }

                        // Cost & Earnings
                        const recBase = Number(r.base_salary || 0);
                        const recBonus = Number(r.total_additions || 0);
                        const recNet = Number(r.net_pay || 0);

                        // Absences (Weekdays - Worked Days)
                        // This is an approximation. Ideally, we track specific absent days.
                        const periodWeekdays = countWeekdays(new Date(period.start_date), new Date(period.end_date));
                        const recAbsent = Math.max(0, periodWeekdays - recDays);

                        current.workingDays += recDays;
                        current.workingHours += recHours;
                        current.baseEarnings += recBase;
                        current.totalBonus += recBonus;
                        current.totalEarnings += recNet;
                        current.absentDays += recAbsent;

                        empMap.set(empId, current);

                        // --- Totals ---
                        totalDays += recDays;
                        totalHours += recHours; // Use employee-specific hours for overall total
                        totalCost += recNet; // Use Net Pay for total cost to company approx

                        pCost += recBase;
                        pBonus += recBonus;
                    });

                    // Accumulate hours for chart (period-level total hours)
                    let periodTotalHours = 0;
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    filteredRecords.forEach((r: any) => {
                        if (r.timesheet && Array.isArray(r.timesheet)) {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            r.timesheet.forEach((day: any) => {
                                if (day.startTime && day.endTime) {
                                    periodTotalHours += Number(day.normalHours || 0);
                                }
                            });
                        }
                    });

                    // Chart Entry
                    periodChartData.push({
                        name: new Date(period.start_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }),
                        workingDays: pDays,
                        totalHours: Number(periodTotalHours.toFixed(1)), // Add total hours
                        attendanceRate: pPossibleDays > 0 ? Math.round((pDays / pPossibleDays) * 100) : 0,
                        payrollCost: pCost,
                        bonus: pBonus
                    });
                });

                // Update State
                setEmployeeStats(Array.from(empMap.values()));
                // Sort chart data by date
                setChartData(periodChartData.reverse()); // Assuming input was newest first
                setTotals({ days: totalDays, hours: totalHours, cost: totalCost });

            } catch (error) {
                console.error("Failed to load reports", error);
            } finally {
                setLoading(false);
            }
        };

        loadReportData();
    }, [filter, selectedEmpId]); // Re-run when filter or specific employee changes

    return (
        <div className="h-full flex flex-col gap-8 font-['Inter']">
            <PageHeader
                title="Reports & Analytics"
                subtitle="Comprehensive breakdown of workforce performance and costs."
                actions={
                    <div className="flex gap-3">
                        {/* Filter Toggles */}
                        <div className="flex bg-[#1e2a3a] p-1 rounded-lg border border-white/5">
                            {(['Bi-Weekly', 'Monthly', 'Yearly', 'All'] as TimeFilter[]).map((f) => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${filter === f
                                        ? 'bg-blue-600 text-white shadow-lg'
                                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                                        }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>

                        {/* Employee Select */}
                        <div className="relative">
                            <select
                                value={selectedEmpId}
                                onChange={(e) => setSelectedEmpId(e.target.value)}
                                className="appearance-none bg-[#1e2a3a] text-white px-4 py-2 pr-8 rounded-lg text-sm border border-white/10 font-medium focus:outline-none focus:border-blue-500"
                            >
                                <option value="all">All Employees</option>
                                {availableEmployees.map(emp => (
                                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                                ))}
                            </select>
                            <Icons.ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <button className="bg-[#1e293b] hover:bg-white/5 text-white px-4 py-2 rounded-lg font-bold shadow-sm border border-white/10 transition-all flex items-center gap-2 text-sm">
                            <Icons.Download className="w-4 h-4" /> Export CSV
                        </button>
                    </div>
                }
            />

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Attendance Trend (Note: User requested LINE chart with curves) */}
                <GlassCard className="p-6 flex flex-col h-96">
                    <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                        <Icons.ArrowUpRight className="w-5 h-5 text-blue-400" /> Attendance Trends
                    </h3>
                    <div className="flex-1 w-full min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorDays" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis yAxisId="left" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'Days', angle: -90, position: 'insideLeft', fill: '#64748b' }} />
                                <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'Hours', angle: 90, position: 'insideRight', fill: '#10b981' }} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#ffffff10', borderRadius: '12px' }}
                                    itemStyle={{ color: '#e2e8f0' }}
                                />
                                {/* Working Days as Curved Line (Area for visual pop) or just Line */}
                                <Line yAxisId="left" type="monotone" dataKey="workingDays" name="Working Days" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6' }} />
                                {/* Total Hours as Curved Line */}
                                <Line yAxisId="right" type="monotone" dataKey="totalHours" name="Total Hours" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </GlassCard>

                {/* Earnings & Bonus Distribution (Stacked Bar Chart) */}
                <GlassCard className="p-6 flex flex-col h-96">
                    <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                        <Icons.Money className="w-5 h-5 text-purple-400" /> Earnings & Bonus Distribution
                    </h3>
                    <div className="flex-1 w-full min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#ffffff10', borderRadius: '12px' }}
                                    itemStyle={{ color: '#e2e8f0' }}
                                    formatter={(value: number | undefined, name: string | undefined) => [`₹${(value || 0).toLocaleString()}`, name === 'payrollCost' ? 'Base Salary' : 'Bonus']}
                                />
                                <Bar dataKey="payrollCost" name="Base Salary" stackId="a" fill="#3b82f6" radius={[0, 0, 4, 4]} />
                                <Bar dataKey="bonus" name="Bonus" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </GlassCard>
            </div>

            {/* Breakdown Table */}
            <GlassCard className="overflow-hidden">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#1e2a3a]/40">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Icons.List className="w-5 h-5 text-purple-400" /> Employee Earnings & Work Breakdown
                    </h3>
                    <div className="flex gap-4 text-sm">
                        <div className="flex flex-col items-end">
                            <span className="text-slate-400 text-xs uppercase font-bold">Total Days</span>
                            <span className="text-white font-bold">{totals.days}</span>
                        </div>
                        <div className="flex flex-col items-end">
                            <span className="text-slate-400 text-xs uppercase font-bold">Total Hours</span>
                            <span className="text-white font-bold">{totals.hours.toFixed(1)}</span>
                        </div>
                        <div className="flex flex-col items-end">
                            <span className="text-slate-400 text-xs uppercase font-bold">Total Payout</span>
                            <span className="text-emerald-400 font-bold">₹{totals.cost.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-white/5 text-slate-400 text-xs uppercase tracking-wider border-b border-white/5">
                                <th className="p-4 font-semibold">Employee</th>
                                <th className="p-4 font-semibold">Role</th>
                                <th className="p-4 font-semibold text-right">Working Days</th>
                                <th className="p-4 font-semibold text-right">Absent</th>
                                <th className="p-4 font-semibold text-right">Bonus</th>
                                <th className="p-4 font-semibold text-right">Total Earned</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500">
                                        <div className="flex items-center justify-center gap-2">
                                            <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin"></div>
                                            Loading data...
                                        </div>
                                    </td>
                                </tr>
                            ) : employeeStats.length > 0 ? (
                                employeeStats.map((emp) => (
                                    <tr key={emp.id} className="group hover:bg-white/5 transition-colors">
                                        <td className="p-4">
                                            <div className="font-bold text-white group-hover:text-blue-400 transition-colors">{emp.name}</div>
                                            <div className="text-xs text-slate-500">{emp.department}</div>
                                        </td>
                                        <td className="p-4 text-slate-300">{emp.role}</td>
                                        <td className="p-4 text-right font-medium text-slate-200">{emp.workingDays}</td>
                                        <td className="p-4 text-right font-medium text-red-300">{emp.absentDays}</td>
                                        <td className="p-4 text-right font-medium text-purple-400">₹{emp.totalBonus.toLocaleString()}</td>
                                        <td className="p-4 text-right font-bold text-emerald-400">₹{emp.totalEarnings.toLocaleString()}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500">
                                        No data found for the selected period.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {/* Totals Row */}
                        {!loading && employeeStats.length > 0 && (
                            <tfoot className="bg-[#1e2a3a]/60 font-bold border-t border-white/10">
                                <tr>
                                    <td colSpan={2} className="p-4 text-right text-slate-300 uppercase text-xs">Overall Totals</td>
                                    <td className="p-4 text-right text-white">{totals.days}</td>
                                    <td className="p-4 text-right text-red-300">-</td>
                                    <td className="p-4 text-right text-purple-400">-</td>
                                    <td className="p-4 text-right text-emerald-400 text-lg">₹{totals.cost.toLocaleString()}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </GlassCard>
        </div>
    );
};
