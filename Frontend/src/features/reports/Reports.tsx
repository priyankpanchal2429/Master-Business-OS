import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';

interface ReportsMetrics {
    revenue: number;
    inventory_value: number;
    employees: number;
    pending_tasks: number;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';

const HighlightRow = ({ label, value, icon: Icon }: { label: string, value: string, icon: React.ElementType }) => (
    <div className="flex items-center justify-between p-4 bg-gray-50/50 rounded-2xl border border-gray-100/50 hover:bg-white hover:shadow-sm transition-all">
        <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-gray-400 shadow-sm border border-gray-100">
                <Icon className="w-5 h-5" />
            </div>
            <span className="text-gray-600 font-bold text-sm">{label}</span>
        </div>
        <span className="text-gray-900 font-black text-lg tracking-tight">{value}</span>
    </div>
);

export const Reports: React.FC = () => {
    const [metrics, setMetrics] = useState<ReportsMetrics | null>(null);

    useEffect(() => {
        fetch(`${API_BASE}/api/reports/dashboard`)
            .then(res => res.json())
            .then(setMetrics)
            .catch(console.error);
    }, []);

    if (!metrics) return <div className="p-10 text-center text-gray-400 animate-pulse">Loading Analytics...</div>;

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Business Analytics"
                subtitle="Deep dive into your company performance."
                actions={
                    <button className="bg-white hover:bg-gray-50 text-gray-700 px-6 py-3 rounded-full font-bold shadow-sm border border-gray-200 transition-all flex items-center gap-2">
                        <Icons.Reports className="w-4 h-4" /> Export Report
                    </button>
                }
            />

            <GlassCard className="mb-6">
                <div className="p-6 border-b border-gray-100 mb-4">
                    <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                        <Icons.Dashboard /> Executive Summary
                    </h3>
                </div>
                <div className="px-6 pb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <HighlightRow label="Total Revenue (YTD)" value={`₹${metrics.revenue?.toLocaleString()}`} icon={Icons.Rupee} />
                    <HighlightRow label="Inventory Value" value={`₹${metrics.inventory_value?.toLocaleString()}`} icon={Icons.Inventory} />
                    <HighlightRow label="Total Headcount" value={metrics.employees?.toString()} icon={Icons.Users} />
                    <HighlightRow label="Pending Actions" value={metrics.pending_tasks?.toString()} icon={Icons.Alert} />
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <GlassCard className="h-80 flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-white to-blue-50/30">
                    <div className="w-20 h-20 bg-blue-100 text-blue-500 rounded-full flex items-center justify-center mb-6 animate-pulse">
                        <Icons.Reports className="w-10 h-10" />
                    </div>
                    <span className="text-gray-900 font-bold text-xl mb-2">Revenue Growth</span>
                    <span className="text-sm text-gray-400 max-w-xs">Detailed visualization and month-over-month growth charts coming in V2.</span>
                </GlassCard>

                <GlassCard className="h-80 flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-white to-purple-50/30">
                    <div className="w-20 h-20 bg-purple-100 text-purple-500 rounded-full flex items-center justify-center mb-6 animate-pulse">
                        <Icons.Rupee className="w-10 h-10" />
                    </div>
                    <span className="text-gray-900 font-bold text-xl mb-2">Expense Breakdown</span>
                    <span className="text-sm text-gray-400 max-w-xs">Categorized expense analysis and burn rate charts coming in V2.</span>
                </GlassCard>
            </div>
        </div>
    );
};
