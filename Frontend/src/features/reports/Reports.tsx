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
        <div className="space-y-6">
            <h1 className="text-2xl font-bold">Business Reports</h1>

            <div className="card overflow-hidden">
                <div className="bg-gray-50 p-4 border-b">
                    <h3 className="font-bold text-gray-700">Executive Summary</h3>
                </div>
                <div className="divide-y">
                    <MetricRow label="Total Revenue (YTD)" value={`$${metrics.revenue?.toLocaleString()}`} />
                    <MetricRow label="Active Inventory Value" value={`$${metrics.inventory_value?.toLocaleString()}`} />
                    <MetricRow label="Headcount" value={metrics.employees?.toString()} />
                    <MetricRow label="Pending Actions" value={metrics.pending_tasks?.toString()} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="card p-6 h-64 flex items-center justify-center bg-gray-50 border-dashed border-2">
                    <span className="text-gray-400 font-medium">Revenue Chart (V2)</span>
                </div>
                <div className="card p-6 h-64 flex items-center justify-center bg-gray-50 border-dashed border-2">
                    <span className="text-gray-400 font-medium">Expense Breakdown (V2)</span>
                </div>
            </div>
        </div>
    );
};
