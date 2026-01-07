import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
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

export const Payroll: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [activePeriod, setActivePeriod] = useState<PayrollPeriod | null>(null);
    const [records, setRecords] = useState<PayrollRecord[]>([]);
    const [processing, setProcessing] = useState(false);

    // Initial Load
    useEffect(() => {
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        setLoading(true);
        try {
            // 1. Get Periods
            const periods = await getPayrollPeriods();
            const latest = periods && periods.length > 0 ? periods[0] : null;

            if (latest) {
                setActivePeriod(latest);
                // 2. Get Records for Latest Period
                const runData = await getPayrollPeriodById(latest.id);
                // API returns { success: true, data: [...] }
                setRecords(runData.data || []);
            }
        } catch (error) {
            console.error('Failed to load payroll dashboard', error);
        } finally {
            setLoading(false);
        }
    };

    const handleStartPayroll = async () => {
        if (!confirm('Start payroll for the current month?')) return;
        setProcessing(true);
        try {
            // Logic: Create period for current month
            const now = new Date();
            const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

            const newPeriod = await createPeriod(start, end);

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

    // Wrapper for createPayrollPeriod to handle API response structure
    const createPeriod = async (start: string, end: string) => {
        return await createPayrollPeriod(start, end);
    };

    // calculateRun is now imported from service

    const handleFinalize = async () => {
        if (!activePeriod || !confirm('Finalize this payroll run? This will lock all records and mark them as PAID.')) return;
        setProcessing(true);
        try {
            await finalizePayroll(activePeriod.id);
            await loadDashboard();
            alert('Payroll Finalized Successfully!');
        } catch (error) {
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
        } catch (error) {
            alert('Recalculation failed');
        } finally {
            setProcessing(false);
        }
    };

    // Stats
    const totalCost = records.reduce((sum, r) => sum + Number(r.net_pay || 0), 0);
    const employeeCount = records.length;

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-20 bg-gray-100 rounded-xl"></div>
                <div className="grid grid-cols-3 gap-6">
                    <div className="h-32 bg-gray-100 rounded-xl"></div>
                    <div className="h-32 bg-gray-100 rounded-xl"></div>
                    <div className="h-32 bg-gray-100 rounded-xl"></div>
                </div>
                <div className="h-96 bg-gray-100 rounded-xl"></div>
            </div>
        );
    }

    if (!activePeriod) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-6">
                <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                    <Icons.Payroll />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">No Active Payroll</h2>
                <p className="text-gray-500 max-w-md">There is no payroll run for the current period. Start a new run to calculate salaries for all active employees.</p>
                <button
                    onClick={handleStartPayroll}
                    disabled={processing}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
                >
                    {processing ? 'Starting...' : 'Start New Payroll'}
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Header */}
            <PageHeader
                title="Payroll Management"
                subtitle={`Period: ${new Date(activePeriod.start_date).toLocaleDateString()} - ${new Date(activePeriod.end_date).toLocaleDateString()}`}
                actions={
                    <div className="flex gap-3">
                        {activePeriod.status !== 'PAID' && (
                            <>
                                <button
                                    onClick={handleRecalculate}
                                    disabled={processing}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50"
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
                        {activePeriod.status === 'PAID' && (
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
                    label="Total Cost"
                    value={`₹${totalCost.toLocaleString()}`}
                    icon={Icons.Rupee}
                    color="bg-blue-600"
                />
                <StatWidget
                    label="Employees"
                    value={employeeCount.toString()}
                    icon={Icons.Users}
                    color="bg-purple-600"
                />
                <StatWidget
                    label="Status"
                    value={activePeriod.status}
                    icon={activePeriod.status === 'PAID' ? Icons.Check : Icons.Refresh}
                    color={activePeriod.status === 'PAID' ? 'bg-green-600' : 'bg-orange-500'}
                />
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900">Employee Payroll List</h3>
                </div>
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
                                <span className={`px-2 py-0.5 text-xs font-bold rounded ${r.employee_status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                                    }`}>
                                    {r.employee_status}
                                </span>
                            )
                        },
                        { header: 'Base Salary', accessor: (r) => `₹${Number(r.base_salary).toLocaleString()}` },
                        { header: 'Allowances', accessor: (r) => `+ ₹${Number(r.total_additions).toLocaleString()}` },
                        { header: 'Deductions', accessor: (r) => `- ₹${Number(r.total_deductions).toLocaleString()}` },
                        {
                            header: 'Net Pay',
                            accessor: (r) => <span className="font-bold text-blue-600">₹{Number(r.net_pay).toLocaleString()}</span>
                        },
                        {
                            header: 'Payslip',
                            accessor: (r) => (
                                <span className={`text-xs font-bold px-2 py-1 rounded ${r.status === 'PAID' ? 'bg-green-100 text-green-800' : 'bg-yellow-50 text-yellow-700'
                                    }`}>
                                    {r.status}
                                </span>
                            )
                        }
                    ]}
                />
                {records.length === 0 && (
                    <div className="p-12 text-center text-gray-500">
                        No employees found in this payroll run. Try Recalculating.
                    </div>
                )}
            </div>
        </div>
    );
};
