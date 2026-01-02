import React, { useState, useEffect } from 'react';

export const Payroll: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [data, setData] = useState<any>(null);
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
        if (!confirm('Are you sure you want to finalize payroll for this month? This action cannot be undone.')) return;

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
        } catch (e) {
            alert('Error running payroll');
        }
        setFinalizing(false);
    };

    if (loading) return <div className="p-8">Loading Payroll Data...</div>;

    return (
        <div className="h-full flex flex-col gap-6">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Payroll Management</h1>
                    <p className="page-subtitle">Process payments and manage salaries.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="card p-6 border-l-4 border-blue-500">
                    <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">Current Month</h3>
                    <p className="text-3xl font-bold text-gray-900">{data?.month}</p>
                    <div className="mt-4 flex items-center gap-2">
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold rounded">
                            {data?.status}
                        </span>
                    </div>
                </div>

                <div className="card p-6 border-l-4 border-green-500">
                    <h3 className="text-gray-500 text-sm font-medium uppercase mb-2">Total Estimated Cost</h3>
                    <p className="text-3xl font-bold text-gray-900">${data?.total?.toLocaleString()}</p>
                    <p className="text-sm text-gray-500 mt-1">{data?.employees} Employees included</p>
                </div>
            </div>

            <div className="card p-8 bg-gray-50 border border-dashed border-gray-200 text-center">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Ready to Process?</h3>
                <p className="text-gray-500 mb-6 max-w-md mx-auto">
                    Review the draft figures above. Once finalized, payslips will be generated and funds will be allocated.
                </p>
                <button
                    onClick={handleRunPayroll}
                    disabled={finalizing}
                    className="btn btn-primary px-8 py-3 text-lg"
                >
                    {finalizing ? 'Processing...' : 'Run Payroll Now'}
                </button>
            </div>
        </div>
    );
};
