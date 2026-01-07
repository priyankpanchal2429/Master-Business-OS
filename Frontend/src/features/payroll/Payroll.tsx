import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
import { GlassCard } from '../../components/ui/GlassCard';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';

interface PayrollDraft {
    month: string;
    total: number;
    employees: number;
}

export const Payroll: React.FC = () => {
    const [data, setData] = useState<PayrollDraft | null>(null);
    const [loading, setLoading] = useState(true);
    const [finalizing, setFinalizing] = useState(false);

    useEffect(() => {
        fetch(`${API_BASE}/api/payroll/draft`)
            .then(res => res.json())
            .then(data => {
                setData(data);
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, []);

    const handleRunPayroll = async () => {
        if (!data || !confirm('Are you sure you want to finalize payroll for this month? This action cannot be undone.')) return;

        setFinalizing(true);
        try {
            const res = await fetch(`${API_BASE}/api/payroll/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ month: data.month })
            });
            const result = await res.json();
            if (res.ok) {
                alert(`Payroll Finalized! Transaction ID: ${result.transactionId}`);
            } else {
                alert('Failed to finalize payroll');
            }
        } catch {
            alert('Error running payroll');
        }
        setFinalizing(false);
    };

    if (loading) {
        return <div className="p-10 text-center text-gray-400 animate-pulse">Loading Payroll Data...</div>;
    }

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Payroll Management"
                subtitle="Process payments and manage salaries."
                actions={
                    <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-full shadow-sm border border-gray-100">
                        <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse"></div>
                        <span className="text-gray-600 font-medium text-sm">
                            System Ready
                        </span>
                    </div>
                }
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <StatWidget
                    label="Current Period"
                    value={data?.month || 'N/A'}
                    icon={Icons.Reports}
                    color="bg-blue-600"
                />
                <StatWidget
                    label="Total Estimated Cost"
                    value={`₹${data?.total?.toLocaleString() || '0'}`}
                    icon={Icons.Rupee}
                    color="bg-emerald-600"
                />
            </div>

            <GlassCard className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <div className="max-w-xl mx-auto">
                    <div className="w-24 h-24 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
                        <Icons.Payroll />
                    </div>
                    <h2 className="text-3xl font-black text-gray-900 mb-4 tracking-tight">Ready to Process Payments?</h2>
                    <p className="text-xl text-gray-500 mb-10 font-light">
                        You are about to finalize payroll for <span className="font-bold text-gray-800">{data?.month}</span>.
                        This includes salaries for <span className="font-bold text-gray-800">{data?.employees} employees</span>.
                    </p>

                    <div className="bg-orange-50 border border-orange-100 rounded-2xl p-6 mb-10 text-left flex gap-4">
                        <div className="text-orange-500 shrink-0"><Icons.Alert /></div>
                        <div>
                            <h4 className="font-bold text-orange-800 mb-1">Important Note</h4>
                            <p className="text-sm text-orange-700/80">Once finalized, payslips will be automatically generated and funds will be marked as allocated. This action cannot be undone.</p>
                        </div>
                    </div>

                    <button
                        onClick={handleRunPayroll}
                        disabled={finalizing}
                        className={`w-full md:w-auto px-10 py-4 rounded-xl font-bold text-lg shadow-xl transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 ${finalizing
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed shadow-none'
                            : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-blue-200'
                            }`}
                    >
                        {finalizing ? (
                            <>Processing...</>
                        ) : (
                            <>
                                <Icons.Rupee /> Run Payroll Now
                            </>
                        )}
                    </button>

                    <p className="mt-6 text-xs text-gray-400 font-medium uppercase tracking-widest">
                        Secure Transaction • 256-bit Encryption
                    </p>
                </div>
            </GlassCard>
        </div>
    );
};
