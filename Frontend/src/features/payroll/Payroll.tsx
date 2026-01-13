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
import { getPeriodByIndex, formatDateRange } from './payroll-utils';
import { PayslipModal } from './PayslipModal';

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
    const [selectedIndex, setSelectedIndex] = useState(0); // 0 = Current Period
    const [allPeriods, setAllPeriods] = useState<PayrollPeriod[]>([]);
    const [employees, setEmployees] = useState<UIEmployee[]>([]);
    const [records, setRecords] = useState<PayrollRecord[]>([]); // For current view
    const [periodStatus, setPeriodStatus] = useState<'EMPTY' | 'DRAFT' | 'PAID' | 'PROCESSING'>('EMPTY');
    const [activePeriodId, setActivePeriodId] = useState<string | null>(null);
    const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);

    // Stats
    const [processing, setProcessing] = useState(false);

    // Derived Window
    const selectedWindow = getPeriodByIndex(selectedIndex);

    // Initial Load
    useEffect(() => {
        loadAllData();
    }, []);

    // Effect: Update View when Index Changes or Data Loads
    // Effect moved below definition

    const loadAllData = async () => {
        setLoading(true);
        try {
            const [periodsRes, empRes] = await Promise.all([
                getPayrollPeriods(),
                getEmployees()
            ]);

            // Handling { success: true, data: [...] } response structure
            const periodsList = Array.isArray(periodsRes) ? periodsRes : (periodsRes.data || []);
            setAllPeriods(periodsList);

            const empList = Array.isArray(empRes) ? empRes : (empRes.data || []);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setEmployees(empList.map((e: any) => ({
                id: e.id || e._id,
                name: e.first_name + ' ' + e.last_name,
                role: e.role,
                status: e.status,
                department: e.department || 'General',
                salary: Number(e.base_salary || 0)
            })));
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const updateViewForWindow = React.useCallback(async () => {
        // Find existing period matching selected dates
        // Ensure allPeriods is an array before using .find (fail-safe)
        const periods = Array.isArray(allPeriods) ? allPeriods : [];
        const match = periods.find(p => {
            const pStart = new Date(p.start_date);
            return pStart >= selectedWindow.start && pStart <= selectedWindow.end;
        });

        if (match) {
            // Helper to get ID safely
            // @ts-ignore
            const periodId = match.id || match._id;
            setActivePeriodId(periodId);
            setPeriodStatus(match.status as 'EMPTY' | 'DRAFT' | 'PAID' | 'PROCESSING');
            // Fetch records for this period
            try {
                const res = await getPayrollPeriodById(periodId);
                // Handle { success: true, data: [] } response
                setRecords(Array.isArray(res) ? res : (res.data || []));
            } catch {
                setRecords([]);
            }
        } else {
            setActivePeriodId(null);
            setPeriodStatus('EMPTY');
            setRecords([]);
        }
    }, [allPeriods, selectedWindow.start, selectedWindow.end]);

    // Effect: Update View when Index Changes or Data Loads
    useEffect(() => {
        updateViewForWindow();
    }, [selectedIndex, allPeriods, employees, updateViewForWindow]);

    const handleNavigate = (direction: 'next' | 'prev') => {
        setSelectedIndex(prev => direction === 'next' ? prev + 1 : prev - 1);
    };

    // Actions
    const handleStartPayroll = async () => {
        if (!confirm(`Start payroll for ${selectedWindow.label}?`)) return;
        setProcessing(true);
        try {
            const newPeriod = await createPayrollPeriod(selectedWindow.start.toISOString(), selectedWindow.end.toISOString());
            if (newPeriod) {
                // Backend returns { success: true, data: { ... } }
                // @ts-ignore
                const periodId = newPeriod.data?.id || newPeriod.data?._id || newPeriod.id || newPeriod._id;
                if (periodId) {
                    await calculateRun(periodId);
                    await loadAllData(); // Reloads periods list
                }
            }
        } catch (error) {
            console.error("Failed to start payroll:", error);
            alert("Failed to start payroll run. Check console for details.");
        } finally {
            setProcessing(false);
        }
    };

    const handleRecalculate = async () => {
        if (!activePeriodId) return;
        setProcessing(true);
        try {
            await calculateRun(activePeriodId);
            await loadAllData();
            // Force re-fetch of records
            const res = await getPayrollPeriodById(activePeriodId);
            setRecords(Array.isArray(res) ? res : (res.data || []));
        } finally {
            setProcessing(false);
        }
    };

    const handleFinalize = async () => {
        if (!activePeriodId || !confirm('Finalize this run?')) return;
        setProcessing(true);
        try {
            await finalizePayroll(activePeriodId);
            await loadAllData();
        } finally {
            setProcessing(false);
        }
    };

    // Display Logic
    const hasData = records.length > 0;
    const totalCost = records.reduce((sum, r) => sum + Number(r.net_pay || 0), 0);

    return (
        <div className="h-full flex flex-col gap-8 pb-10">
            <PageHeader
                title="Payroll Management"
                subtitle="Manage bi-weekly employee payrolls"
                actions={
                    <div className="flex items-center gap-4 bg-white p-1.5 rounded-xl border border-gray-200 shadow-sm">
                        <button
                            onClick={() => handleNavigate('prev')}
                            className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                        >
                            <Icons.ChevronDown className="w-5 h-5 rotate-90" />
                        </button>

                        <div className="text-center px-4">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">
                                {selectedWindow.label}
                            </div>
                            <div className="text-sm font-bold text-gray-900 tabular-nums">
                                {formatDateRange(selectedWindow.start, selectedWindow.end)}
                            </div>
                        </div>

                        <button
                            onClick={() => handleNavigate('next')}
                            className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                        >
                            <Icons.ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                }
            />

            {/* Stats for Selected Period */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatWidget
                    label="Period Cost"
                    value={`₹${totalCost.toLocaleString()}`}
                    icon={Icons.Rupee}
                    theme="blue"
                />
                <StatWidget
                    label="Employees Paid"
                    value={hasData ? records.length.toString() : '0'}
                    icon={Icons.Users}
                    theme="purple"
                />
                <StatWidget
                    label="Status"
                    value={periodStatus === 'EMPTY' ? 'Ready to Start' : periodStatus}
                    icon={periodStatus === 'PAID' ? Icons.Check : Icons.Refresh}
                    theme={periodStatus === 'PAID' ? 'green' : (periodStatus === 'EMPTY' ? 'gray' : 'yellow')}
                />
            </div>

            {/* Main Content Area */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Icons.Calendar className="text-blue-600" />
                        Payroll Records
                        {periodStatus !== 'EMPTY' && <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-600">{periodStatus}</span>}
                    </h3>

                    {/* Context Actions */}
                    <div className="flex gap-2">
                        {periodStatus === 'EMPTY' && (
                            <button
                                onClick={handleStartPayroll}
                                disabled={processing}
                                className="px-4 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-2"
                            >
                                <Icons.Plus className="w-4 h-4" /> Start Run
                            </button>
                        )}

                        {periodStatus !== 'EMPTY' && periodStatus !== 'PAID' && (
                            <>
                                <button onClick={handleRecalculate} disabled={processing} className="px-3 py-1.5 text-xs font-bold border border-gray-200 rounded-lg hover:bg-gray-50">
                                    Recalculate
                                </button>
                                <button onClick={handleFinalize} disabled={processing} className="px-3 py-1.5 text-xs font-bold text-white bg-green-600 rounded-lg hover:bg-green-700">
                                    Finalize
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {loading ? (
                    <div className="p-12 text-center animate-pulse">Loading...</div>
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
                                accessor: (r: PayrollRecord) => (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setSelectedPayslip(r)}
                                            className="text-gray-400 hover:text-blue-600 transition-colors"
                                            title="View Payslip"
                                        >
                                            <Icons.Eye className="w-4 h-4" />
                                        </button>
                                        <button className="text-green-500 hover:text-green-600"><Icons.Whatsapp className="w-4 h-4" /></button>
                                    </div>
                                )
                            }
                        ]}
                    />
                ) : (
                    <div className="p-12 text-center text-gray-500 flex flex-col items-center gap-3">
                        <div className="p-3 bg-gray-50 rounded-full text-gray-400">
                            <Icons.Calendar className="w-8 h-8" />
                        </div>
                        <p>No payroll records found for <span className="font-bold text-gray-700">{selectedWindow.label}</span>.</p>
                        {periodStatus === 'EMPTY' && (
                            <button onClick={handleStartPayroll} className="text-blue-600 font-bold hover:underline">
                                Start Payroll for this period
                            </button>
                        )}
                    </div>
                )}
            </GlassCard>


            {/* Payslip Modal */}
            {
                selectedPayslip && (
                    <PayslipModal
                        record={selectedPayslip}
                        periodLabel={selectedWindow.label}
                        onClose={() => setSelectedPayslip(null)}
                    />
                )
            }
        </div >
    );
};
