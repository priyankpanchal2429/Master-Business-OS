import React, { useState, useEffect } from 'react';

export const Reports: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [metrics, setMetrics] = useState<any>(null);

    useEffect(() => {
        fetch(`${API_BASE}/api/reports/dashboard`)
            .then(res => res.json())
            .then(setMetrics)
            .catch(console.error);
    }, []);

    if (!metrics) return <div className="p-8">Loading Reports...</div>;

    const MetricRow = ({ label, value }: { label: string, value: string }) => (
        <div className="flex justify-between items-center p-4 border-b last:border-0 hover:bg-gray-50">
            <span className="text-gray-600 font-medium">{label}</span>
            <span className="text-gray-900 font-bold">{value}</span>
        </div>
    );

    return (
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Business Reports</h1>
                    <p className="page-subtitle">Key performance metrics and analytics.</p>
                </div>
                <button className="btn btn-secondary">Export Data</button>
            </div>

            <div className="card overflow-hidden bg-white">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                    <h3 className="font-bold text-gray-900">Executive Summary</h3>
                </div>
                <div className="divide-y divide-gray-100">
                    <MetricRow label="Total Revenue (YTD)" value={`$${metrics.revenue?.toLocaleString()}`} />
                    <MetricRow label="Active Inventory Value" value={`$${metrics.inventory_value?.toLocaleString()}`} />
                    <MetricRow label="Headcount" value={metrics.employees?.toString()} />
                    <MetricRow label="Pending Actions" value={metrics.pending_tasks?.toString()} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="card p-6 h-64 flex flex-col items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200 text-center">
                    <span className="text-gray-400 font-medium mb-2">Revenue Chart</span>
                    <span className="text-xs text-gray-400">Visualization coming in V2</span>
                </div>
                <div className="card p-6 h-64 flex flex-col items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200 text-center">
                    <span className="text-gray-400 font-medium mb-2">Expense Breakdown</span>
                    <span className="text-xs text-gray-400">Visualization coming in V2</span>
                </div>
            </div>
        </div>
    );
};
