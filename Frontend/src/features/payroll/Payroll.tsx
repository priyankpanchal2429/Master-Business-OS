import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
import { GlassCard } from '../../components/ui/GlassCard';
import { Table } from '../../components/Table';
import {
    getPayrollPeriods,
    getPayrollPeriodById,
    createPayrollPeriod,
    calculateRun,
    finalizePayroll,
    PayrollPeriod,
    PayrollRecord
} from './payroll.service';
import { getEmployees } from '../employees/employee.service';
import { getBiWeeklyPeriods, formatDateRange } from './payroll-utils';

interface UIEmployee {
    id: string;
    name: string;
    role: string;
    status: string;
    department: string;
    salary: number;
}

export const Payroll: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [windows, setWindows] = useState<any[]>([]);

    // Map Window ID -> Data
    const [expandedPeriods, setExpandedPeriods] = useState<Record<string, boolean>>({});
    const [windowData, setWindowData] = useState<Record<string, { period: PayrollPeriod | null, records: PayrollRecord[], loading: boolean }>>({});

    // Legacy support for Stats (just sum up everything or take current?)
    const [globalStats, setGlobalStats] = useState({ totalCost: 0, distinctEmployees: 0 });
    const [processing, setProcessing] = useState(false);
    const [employees, setEmployees] = useState<UIEmployee[]>([]);

    // Init
    useEffect(() => {
        const wins = getBiWeeklyPeriods();
        setWindows(wins);
        // Default expand "Current"
        const currentWin = wins.find(w => w.label === 'Current');
        if (currentWin) {
            setExpandedPeriods({ [currentWin.id]: true });
        }

        loadAllData();
    }, []);

    const loadAllData = async () => {
        setLoading(true);
        try {
            const [periodsRes, empRes] = await Promise.all([
                getPayrollPeriods(),
                getEmployees()
            ]);

            const allPeriods: PayrollPeriod[] = periodsRes || [];
            const empList = Array.isArray(empRes) ? empRes : (empRes.data || []);

            // Map Employees
            const mappedEmployees: UIEmployee[] = empList.map((e: any) => ({
                id: e.id,
                name: e.first_name + ' ' + e.last_name,
                role: e.role,
                status: e.status,
                department: e.department || 'General',
                salary: Number(e.base_salary || 0)
            }));
            setEmployees(mappedEmployees);

            // Populate Windows
            const newWindowData: any = {};
            const wins = getBiWeeklyPeriods();

            let totalRunningCost = 0;

            for (const win of wins) {
                // Find period starting in this window
                // Logic: Period Start Date is >= Window Start AND < Window End + buffer?
                // Or just closest match. Strict: Start Date falls within window.
                const match = allPeriods.find(p => {
                    const pStart = new Date(p.start_date);
                    return pStart >= win.start && pStart <= win.end;
                });

                if (match) {
                    // Fetch details
                    try {
                        const runDetails = await getPayrollPeriodById(match.id);
                        const recs = runDetails.data || [];
                        newWindowData[win.id] = { period: match, records: recs, loading: false };

                        // Add to Valid Cost if status is not draft? Or just projection
                        recs.forEach((r: any) => totalRunningCost += Number(r.net_pay || 0));
                    } catch (err) {
                        newWindowData[win.id] = { period: match, records: [], loading: false };
                    }
                } else {
                    newWindowData[win.id] = { period: null, records: [], loading: false };
                }
            }

            setWindowData(newWindowData);
            setGlobalStats({
                totalCost: totalRunningCost,
                distinctEmployees: mappedEmployees.length
            });

        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const toggleExpand = (id: string) => {
        setExpandedPeriods(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const handleStartPayroll = async (win: any) => {
        if (!confirm(`Start payroll for period ${formatDateRange(win.start, win.end)}?`)) return;

        setProcessing(true);
        try {
            // Use Window Dates!
            const newPeriod = await createPayrollPeriod(win.start.toISOString(), win.end.toISOString());
            if (newPeriod && newPeriod.data) {
                await calculateRun(newPeriod.data.id);
                await loadAllData();
            }
        } catch (error) {
            alert('Failed to start payroll');
        } finally {
            setProcessing(false);
        }
    };

    // Actions
    const handleRecalculate = async (periodId: string) => {
        setProcessing(true);
        try {
            await calculateRun(periodId);
            await loadAllData();
        } finally {
            setProcessing(false);
        }
    };

    const handleFinalize = async (periodId: string) => {
        if (!confirm('Finalize this run?')) return;
        setProcessing(true);
        try {
            await finalizePayroll(periodId);
            await loadAllData();
            alert('Finalized!');
        } finally {
            setProcessing(false);
        }
    };

    // Current Window for Header
    const currentWindow = windows.find(w => w.label === 'Current');

    return (
        <div className="h-full flex flex-col gap-8 pb-10">
            {/* 1. Top Header with Current Period Dates */}
            <PageHeader
                title="Payroll Management"
                subtitle={currentWindow
                    ? `Current Payroll Period: ${formatDateRange(currentWindow.start, currentWindow.end)}`
                    : "Manage bi-weekly payrolls"
                }
                actions={<div />} // Actions moved to sections
            />

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatWidget
                    label="Active Period Cost"
                    value={`₹${globalStats.totalCost.toLocaleString()}`}
                    icon={Icons.Rupee}
                    color="bg-blue-600"
                />
                <StatWidget
                    label="Total Employees"
                    value={employees.length.toString()}
                    icon={Icons.Users}
                    color="bg-purple-600"
                />
                <StatWidget
                    label="System Status"
                    value="Bi-Weekly"
                    icon={Icons.Check}
                    color="bg-green-600"
                />
            </div>

            {/* Sections */}
            <div className="space-y-8 flex-1">
                {windows.map((win) => {
                    const data = windowData[win.id];
                    const period = data?.period;
                    const records = data?.records || [];
                    const isExpanded = expandedPeriods[win.id];
                    const hasData = !!period;

                    // Color coding for visual grouping
                    const borderColor = win.label === 'Current' ? 'border-blue-200 ring-4 ring-blue-50/50' : 'border-gray-200';

                    return (
                        <div key={win.id} className={`bg-white rounded-xl border ${borderColor} shadow-sm overflow-hidden transition-all`}>
                            {/* Group Header */}
                            <div
                                className="p-4 bg-gray-50/50 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                                onClick={() => toggleExpand(win.id)}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={`p-2 rounded-lg ${win.label === 'Current' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                                        <Icons.Calendar className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                            {win.label} Period
                                            {period && <span className={`text-xs px-2 py-0.5 rounded ${period.status === 'PAID' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{period.status}</span>}
                                        </h3>
                                        <p className="text-sm text-gray-500 font-medium">{formatDateRange(win.start, win.end)}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    {/* Actions for THIS period */}
                                    {/* If No Period, Show Start Button (Only for Current/Next mostly) */}
                                    {!period && (win.label === 'Current' || win.label === 'Next') && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleStartPayroll(win); }}
                                            disabled={processing}
                                            className="px-4 py-2 text-sm font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg"
                                        >
                                            + Start Run
                                        </button>
                                    )}

                                    {/* If Period Exists, Show Management Buttons */}
                                    {period && period.status !== 'PAID' && (
                                        <div className="flex gap-2">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleRecalculate(period.id); }}
                                                className="px-3 py-1.5 text-xs font-bold text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                                            >
                                                Recalc
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleFinalize(period.id); }}
                                                className="px-3 py-1.5 text-xs font-bold text-white bg-green-600 rounded-lg hover:bg-green-700"
                                            >
                                                Finalize
                                            </button>
                                        </div>
                                    )}

                                    <Icons.ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                </div>
                            </div>

                            {/* Content */}
                            {isExpanded && (
                                <div className="p-0 border-t border-gray-100">
                                    {loading ? (
                                        <div className="p-8 text-center text-gray-400 animate-pulse">Loading data...</div>
                                    ) : hasData ? (
                                        <Table
                                            data={records}
                                            columns={[
                                                {
                                                    header: 'Employee',
                                                    accessor: (r) => (
                                                        <div>
                                                            <div className="font-bold text-gray-900">{r.first_name} {r.last_name}</div>
                                                            <div className="text-xs text-gray-500">{r.job_title}</div>
                                                        </div>
                                                    )
                                                },
                                                { header: 'Base', accessor: (r) => `₹${Number(r.base_salary).toLocaleString()}` },
                                                { header: 'Net Pay', accessor: (r) => <span className="font-bold text-blue-600">₹{Number(r.net_pay).toLocaleString()}</span> },
                                                {
                                                    header: 'Actions',
                                                    accessor: (r) => (
                                                        <div className="flex gap-2">
                                                            <button className="text-gray-400 hover:text-blue-600"><Icons.Eye className="w-4 h-4" /></button>
                                                            <button className="text-green-500 hover:text-green-600"><Icons.Whatsapp className="w-4 h-4" /></button>
                                                        </div>
                                                    )
                                                }
                                            ]}
                                        />
                                    ) : (
                                        <div className="p-8 text-center text-gray-500 bg-gray-50/30">
                                            No payroll records for this period.
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
