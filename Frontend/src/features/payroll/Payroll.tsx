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
    const [activePeriod, setActivePeriod] = useState<PayrollPeriod | null>(null);
    const [records, setRecords] = useState<PayrollRecord[]>([]);
    const [employees, setEmployees] = useState<UIEmployee[]>([]);
    const [processing, setProcessing] = useState(false);

    // Initial Load
    useEffect(() => {
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        setLoading(true);
        try {
            // Parallel Fetch: Periods & All Employees
            const [periods, allEmployees] = await Promise.all([
                getPayrollPeriods(),
                getEmployees()
            ]);

            // Process Employees
            const empList = Array.isArray(allEmployees) ? allEmployees : (allEmployees.data || []);
            const mappedEmployees: UIEmployee[] = empList.map((e: { id: string; first_name: string; last_name: string; role: string; status: string; department?: string; base_salary?: number }) => ({
                id: e.id,
                name: e.first_name + ' ' + e.last_name,
                role: e.role,
                status: e.status,
                department: e.department || 'General',
                salary: Number(e.base_salary || 0)
            }));
            setEmployees(mappedEmployees);

            // Process Periods
            const latest = periods && periods.length > 0 ? periods[0] : null;
            if (latest) {
                setActivePeriod(latest);
                const runData = await getPayrollPeriodById(latest.id);
                setRecords(runData.data || []);
            } else {
                setActivePeriod(null);
                setRecords([]);
            }

        } catch {
            console.error('Failed to load payroll dashboard');
        } finally {
            setLoading(false);
        }
    };

    const handleStartPayroll = async () => {
        // Confirmation
        if (!confirm('Start payroll for the current month?')) return;

        setProcessing(true);
        try {
            const now = new Date();
            const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

            const newPeriod = await createPayrollPeriod(start, end);

            // Auto-Calculate Wrapper
            if (newPeriod && newPeriod.data) {
                await calculateRun(newPeriod.data.id); // Trigger calculation
                await loadDashboard(); // Reload to see data
            }
        } catch (error) {
            alert('Failed to start payroll');
            console.error(error);
        } finally {
            setProcessing(false);
        }
    };

    const handleFinalize = async () => {
        if (!activePeriod || !confirm('Finalize this payroll run? This will lock all records and mark them as PAID.')) return;
        setProcessing(true);
        try {
            await finalizePayroll(activePeriod.id);
            await loadDashboard();
            alert('Payroll Finalized Successfully!');
        } catch {
            alert('Failed to finalize');
        } finally {
            setProcessing(false);
        }
    };

    const handleRecalculate = async () => {
        if (!activePeriod) return;
        setProcessing(true);
        try {
            await calculateRun(activePeriod.id);
            await loadDashboard();
        } catch {
            alert('Recalculation failed');
        } finally {
            setProcessing(false);
        }
    };

    // Derived State
    const hasActiveRun = !!activePeriod;
    const displayData = hasActiveRun ? records : employees;
    const totalCost = hasActiveRun
        ? records.reduce((sum, r) => sum + Number(r.net_pay || 0), 0)
        : employees.reduce((sum, e) => sum + e.salary, 0); // Projected cost

    return (
        <div className="h-full flex flex-col gap-8">
            {/* Header - Always Visible */}
            <PageHeader
                title="Payroll Management"
                subtitle={hasActiveRun
                    ? `Period: ${new Date(activePeriod!.start_date).toLocaleDateString()} - ${new Date(activePeriod!.end_date).toLocaleDateString()}`
                    : "Manage employee salaries and payroll runs."
                }
                actions={
                    <div className="flex gap-3">
                        {!hasActiveRun && (
                            <button
                                onClick={handleStartPayroll}
                                disabled={processing || employees.length === 0}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2"
                            >
                                <Icons.Plus className="w-5 h-5" /> Start Payroll
                            </button>
                        )}

                        {hasActiveRun && activePeriod!.status !== 'PAID' && (
                            <>
                                <button
                                    onClick={handleRecalculate}
                                    disabled={processing}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 bg-white/50 backdrop-blur-sm"
                                >
                                    {processing ? 'Processing...' : 'Recalculate'}
                                </button>
                                <button
                                    onClick={handleFinalize}
                                    disabled={processing}
                                    className="px-4 py-2 text-sm font-bold text-white bg-green-600 rounded-lg hover:bg-green-700 shadow-sm"
                                >
                                    Finalize Run
                                </button>
                            </>
                        )}

                        {hasActiveRun && activePeriod!.status === 'PAID' && (
                            <span className="px-4 py-2 bg-green-50 text-green-700 font-bold rounded-lg border border-green-100 flex items-center gap-2">
                                <Icons.Check /> Paid
                            </span>
                        )}
                    </div>
                }
            />

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatWidget
                    label={hasActiveRun ? "Total Cost" : "Projected Cost"}
                    value={`₹${totalCost.toLocaleString()}`}
                    icon={Icons.Rupee}
                    color="bg-blue-600"
                    subtext={!hasActiveRun ? "Based on base salaries" : undefined}
                />
                <StatWidget
                    label="Eligible Employees"
                    value={employees.length.toString()}
                    icon={Icons.Users}
                    color="bg-purple-600"
                />
                <StatWidget
                    label="Run Status"
                    value={activePeriod ? activePeriod.status : 'Ready to Start'}
                    icon={activePeriod?.status === 'PAID' ? Icons.Check : Icons.Refresh}
                    color={activePeriod?.status === 'PAID' ? 'bg-green-600' : 'bg-gray-500'}
                />
            </div>

            {/* Main Content Area */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Icons.Payroll className="text-blue-600" />
                        {hasActiveRun ? 'Payroll Records' : 'Eligible Employees'}
                    </h3>
                    {!hasActiveRun && (
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded">
                            Preview Mode
                        </span>
                    )}
                </div>

                {loading ? (
                    <div className="p-12 text-center animate-pulse space-y-4">
                        <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto"></div>
                        <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                    </div>
                ) : (
                    hasActiveRun ? (
                        <Table
                            data={records}
                            columns={[
                                {
                                    header: 'Employee',
                                    accessor: (r) => (
                                        <div>
                                            <div className="font-bold text-gray-900">{r.first_name} {r.last_name}</div>
                                            <div className="text-xs text-gray-500">{r.job_title} • {r.department}</div>
                                        </div>
                                    )
                                },
                                {
                                    header: 'Status',
                                    accessor: (r) => (
                                        <span className={`px-2 py-0.5 text-xs font-bold rounded ${r.employee_status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                            {r.employee_status}
                                        </span>
                                    )
                                },
                                { header: 'Base Salary', accessor: (r) => `₹${Number(r.base_salary).toLocaleString()}` },
                                { header: 'Net Pay', accessor: (r) => <span className="font-bold text-blue-600">₹{Number(r.net_pay).toLocaleString()}</span> },
                                {
                                    header: 'Payment',
                                    accessor: (r) => (
                                        <span className={`text-xs font-bold px-2 py-1 rounded ${r.status === 'PAID' ? 'bg-green-100 text-green-800' : 'bg-yellow-50 text-yellow-700'}`}>
                                            {r.status}
                                        </span>
                                    )
                                }
                            ]}
                        />
                    ) : (
                        <Table
                            data={employees}
                            columns={[
                                {
                                    header: 'Employee',
                                    accessor: (e) => (
                                        <div>
                                            <div className="font-bold text-gray-900">{e.name}</div>
                                            <div className="text-xs text-gray-500">{e.role} • {e.department}</div>
                                        </div>
                                    )
                                },
                                {
                                    header: 'Status',
                                    accessor: (e) => (
                                        <span className={`px-2 py-0.5 text-xs font-bold rounded ${e.status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                            {e.status}
                                        </span>
                                    )
                                },
                                { header: 'Base Salary', accessor: (e) => `₹${e.salary.toLocaleString()}` },
                                {
                                    header: 'Estimated Pay',
                                    accessor: () => <span className="text-gray-400 italic">Calculating...</span>
                                },
                                {
                                    header: 'Processing',
                                    accessor: () => (
                                        <span className="text-xs font-bold px-2 py-1 rounded bg-gray-100 text-gray-500">
                                            Pending Run
                                        </span>
                                    )
                                }
                            ]}
                        />
                    )
                )}

                {!loading && displayData.length === 0 && (
                    <div className="p-12 text-center text-gray-500">
                        No visible employees. <br />
                        <button className="text-blue-600 font-bold hover:underline mt-2">Add Employees first</button>
                    </div>
                )}
            </GlassCard>
        </div>
    );
};
