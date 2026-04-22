'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    Cell
} from 'recharts';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { getEmployees } from '../employees/employee.service';
import { getEmployeePayslipsHistory } from '../payroll/payroll.service';
import { LazyAvatar } from '../../components/ui/LazyAvatar';

// --- Types ---
interface LifetimeStats {
    totalSalary: number;
    totalBonus: number;
    totalAttendance: number;
    joiningDate: string;
}

interface PeriodStats {
    id: string;
    periodName: string;
    attendance: number;
    salary: number;
    bonus: number;
}

// --- Helper: Format Date ---
const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
};

// --- Helper: Format Currency ---
const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(val);
};

export const Reports: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState<any[]>([]);
    const [selectedEmpId, setSelectedEmpId] = useState<string>('');
    const [lifetimeStats, setLifetimeStats] = useState<LifetimeStats | null>(null);
    const [history, setHistory] = useState<PeriodStats[]>([]);

    // 1. Initial Load: Employees List
    useEffect(() => {
        getEmployees().then(res => {
            setEmployees(res || []);
            if (res && res.length > 0) setSelectedEmpId(res[0].id || res[0]._id);
        }).catch(err => console.error("Error loading employees", err));
    }, []);

    // 2. Secondary Load: Selected Employee Stats
    useEffect(() => {
        if (!selectedEmpId) return;

        const loadStats = async () => {
            setLoading(true);
            try {
                const res = await getEmployeePayslipsHistory(selectedEmpId);
                const data = res.data || [];
                const emp = employees.find(e => (e.id || e._id) === selectedEmpId);

                // Aggregate Lifetime
                let totalSalary = 0;
                let totalBonus = 0;
                let totalAttendance = 0;

                const periodHistory: PeriodStats[] = data.map((r: any) => {
                    const net = Number(r.net_pay || 0);
                    const bonus = Number(r.total_additions || 0);
                    const att = r.timesheet ? r.timesheet.filter((t: any) => t.startTime || t.travelStartTime).length : 0;

                    totalSalary += net;
                    totalBonus += bonus;
                    totalAttendance += att;

                    return {
                        id: r.id || r._id,
                        periodName: r.periodName && r.periodName !== 'Unknown Period' 
                                    ? r.periodName 
                                    : formatDate(r.payroll_period_id?.start_date),
                        attendance: att,
                        salary: net,
                        bonus: bonus
                    };
                });

                // Fallback to manual sum if database cumulative fields are missing
                const latest = data[0] || {};
                const dbBonus = Number(latest.bonus_amount_till_date || 0);
                const dbAttendance = Number(latest.total_present_days_till_date || 0);

                setLifetimeStats({
                    totalSalary,
                    totalBonus: dbBonus > 0 ? dbBonus : totalBonus,
                    totalAttendance: dbAttendance > 0 ? dbAttendance : totalAttendance,
                    joiningDate: '2025-10-27' // Official project start date for all workers
                });

                setHistory(periodHistory); // Already sorted newest first by backend
            } catch (err) {
                console.error("Error loading employee history", err);
            } finally {
                setLoading(false);
            }
        };

        loadStats();
    }, [selectedEmpId, employees]);

    // Comparison Logic
    const comparison = useMemo(() => {
        if (history.length < 2) return null;
        const current = history[0];
        const previous = history[1];

        const attDiff = current.attendance - previous.attendance;
        const salDiff = current.salary - previous.salary;

        return {
            attDiff,
            salDiff,
            attTrend: attDiff >= 0 ? 'up' : 'down',
            salTrend: salDiff >= 0 ? 'up' : 'down'
        };
    }, [history]);

    const chartData = useMemo(() => [...history].reverse(), [history]);

    return (
        <div className="min-h-screen flex flex-col gap-6 text-slate-200 pb-20">
            {/* Header: Pure White/Slate mix, no glows */}
            <div className="no-print">
                <PageHeader
                    title="Employee Performance Ledger"
                    subtitle="Data-driven report of earnings and workforce activity."
                    actions={
                        <div className="flex gap-4">
                            <div className="relative">
                                <select
                                    value={selectedEmpId}
                                    onChange={(e) => setSelectedEmpId(e.target.value)}
                                    className="appearance-none bg-slate-900 border border-slate-700 text-white pl-4 pr-10 py-2.5 rounded-xl font-bold focus:outline-none focus:border-blue-500 transition-all text-sm h-full"
                                >
                                    {employees.map(emp => (
                                        <option key={emp.id || emp._id} value={emp.id || emp._id}>
                                            {emp.first_name} {emp.last_name}
                                        </option>
                                    ))}
                                </select>
                                <Icons.ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                            <button className="bg-slate-900 border border-slate-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 text-sm hover:bg-slate-800 transition-colors">
                                <Icons.Download className="w-4 h-4 text-blue-400" /> Export PDF
                            </button>
                        </div>
                    }
                />
            </div>

            {/* Lifetime Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Joined Since</h4>
                    <div className="text-xl font-black text-white">{formatDate(lifetimeStats?.joiningDate || '')}</div>
                    <p className="text-[10px] text-slate-600 mt-1 uppercase font-bold">Base Record Entry</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 border-l-4 border-l-blue-500">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Lifetime Salary</h4>
                    <div className="text-xl font-black text-white">{formatCurrency(lifetimeStats?.totalSalary || 0)}</div>
                    <p className="text-[10px] text-blue-500/70 mt-1 uppercase font-bold">Total Disbursed Net</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 border-l-4 border-l-purple-500">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Lifetime Bonus</h4>
                    <div className="text-xl font-black text-white">{formatCurrency(lifetimeStats?.totalBonus || 0)}</div>
                    <p className="text-[10px] text-purple-500/70 mt-1 uppercase font-bold">Total Incentives</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 border-l-4 border-l-emerald-500">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Attendance</h4>
                    <div className="text-xl font-black text-white">{lifetimeStats?.totalAttendance || 0} <span className="text-xs text-slate-500 font-bold uppercase">Days</span></div>
                    <p className="text-[10px] text-emerald-500/70 mt-1 uppercase font-bold">Life-to-Date Present</p>
                </div>
            </div>

            {/* Bi-Weekly Comparison Hub */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Current Bi-Weekly Card */}
                <div className="lg:col-span-1 space-y-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 relative overflow-hidden">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h3 className="text-xs font-black text-blue-400 uppercase tracking-widest">Latest Bi-Weekly</h3>
                                <p className="text-sm font-bold text-slate-300 mt-1">{history[0]?.periodName || 'No Data'}</p>
                            </div>
                            <div className="bg-blue-500/10 p-2 rounded-xl text-blue-400">
                                <Icons.Calendar className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
                                    <span>ATTENDANCE</span>
                                    <span className="text-white">{history[0]?.attendance || 0} / 12 Days</span>
                                </div>
                                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                    <div 
                                        className="bg-blue-500 h-full transition-none" 
                                        style={{ width: `${Math.min(100, ((history[0]?.attendance || 0) / 12) * 100)}%` }}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <span className="block text-[10px] font-bold text-slate-500 uppercase">Earnings</span>
                                    <span className="text-lg font-black text-white">{formatCurrency(history[0]?.salary || 0)}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] font-bold text-slate-500 uppercase">Bonus</span>
                                    <span className="text-lg font-black text-purple-400">{formatCurrency(history[0]?.bonus || 0)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Comparison Meter */}
                    {comparison && (
                        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
                            <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Comparison with Previous</h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-slate-400">Attendance Trend</span>
                                    <div className={`flex items-center gap-1 font-bold ${comparison.attTrend === 'up' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {comparison.attTrend === 'up' ? '+' : ''}{comparison.attDiff} Days
                                        {comparison.attTrend === 'up' ? <Icons.ArrowUpRight className="w-4 h-4" /> : <Icons.ArrowDownRight className="w-4 h-4" />}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-slate-400">Net Pay Growth</span>
                                    <div className={`flex items-center gap-1 font-bold ${comparison.salTrend === 'up' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {comparison.salTrend === 'up' ? '+' : ''}{formatCurrency(comparison.salDiff)}
                                        {comparison.salTrend === 'up' ? <Icons.ArrowUpRight className="w-4 h-4" /> : <Icons.ArrowDownRight className="w-4 h-4" />}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Earnings Trend Chart */}
                <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col h-full min-h-[400px]">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h3 className="text-xs font-black text-white tracking-widest uppercase">Payout Velocity</h3>
                            <p className="text-xs text-slate-500 mt-1">Earnings and Bonus distribution trend</p>
                        </div>
                        <div className="flex gap-4 text-[10px] font-bold uppercase">
                            <div className="flex items-center gap-1.5"><span className="w-2 h-2 bg-blue-500 rounded-sm"></span> Salary</div>
                            <div className="flex items-center gap-1.5"><span className="w-2 h-2 bg-purple-500 rounded-sm"></span> Bonus</div>
                        </div>
                    </div>
                    <div className="flex-1 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }} barSize={12}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                <XAxis 
                                    dataKey="periodName" 
                                    stroke="#475569" 
                                    fontSize={10} 
                                    tickLine={false} 
                                    axisLine={false} 
                                    dy={10} 
                                />
                                <YAxis 
                                    stroke="#475569" 
                                    fontSize={10} 
                                    tickLine={false} 
                                    axisLine={false} 
                                    tickFormatter={(val) => `₹${val/1000}k`}
                                />
                                <Tooltip
                                    isAnimationActive={false}
                                    cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', fontSize: '12px' }}
                                    formatter={(val: any) => [formatCurrency(Number(val) || 0), '']}
                                />
                                <Bar dataKey="salary" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                                <Bar dataKey="bonus" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Performance Ledger Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                    <h3 className="text-xs font-black text-white tracking-widest uppercase">Detailed Payout History</h3>
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Showing last {history.length} periods</div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="bg-slate-950 text-slate-500 text-[10px] uppercase font-bold border-b border-slate-800">
                                <th className="p-4 pl-6">Period</th>
                                <th className="p-4 text-center">Attendance</th>
                                <th className="p-4 text-right">Base Pay</th>
                                <th className="p-4 text-right">Additions</th>
                                <th className="p-4 text-right pr-6">Net Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="p-12 text-center text-slate-500 font-bold">
                                        Loading historical records...
                                    </td>
                                </tr>
                            ) : history.length > 0 ? (
                                history.map((rec) => (
                                    <tr key={rec.id} className="hover:bg-slate-800/20 transition-none">
                                        <td className="p-4 pl-6 font-bold text-white">{rec.periodName}</td>
                                        <td className="p-4 text-center">
                                            <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold">
                                                {rec.attendance} Days
                                            </span>
                                        </td>
                                        <td className="p-4 text-right font-mono text-slate-400">{formatCurrency(rec.salary - rec.bonus)}</td>
                                        <td className="p-4 text-right font-mono text-purple-400">+{formatCurrency(rec.bonus)}</td>
                                        <td className="p-4 text-right pr-6 font-mono text-emerald-400 font-bold">{formatCurrency(rec.salary)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="p-12 text-center text-slate-600">No payout history found for this employee.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
