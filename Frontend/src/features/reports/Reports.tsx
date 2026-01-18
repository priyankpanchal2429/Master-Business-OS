import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { getDashboardStats } from './reports.service';

interface ReportsMetrics {
    revenue: number;
    inventory_value: number;
    employees: number;
    pending_tasks: number;
}

const HighlightRow = ({ label, value, icon: Icon }: { label: string, value: string, icon: React.ElementType }) => (
    <div className="flex items-center justify-between p-4 bg-[#1e293b]/50 rounded-2xl border border-white/5 hover:bg-white/5 hover:shadow-lg transition-all cursor-default">
        <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-slate-400 shadow-sm border border-white/5">
                <Icon className="w-5 h-5" />
            </div>
            <span className="text-slate-400 font-bold text-sm">{label}</span>
        </div>
        <span className="text-white font-black text-lg tracking-tight">{value}</span>
    </div>
);

export const Reports: React.FC = () => {
    const [metrics, setMetrics] = useState<ReportsMetrics | null>(null);

    useEffect(() => {
        getDashboardStats()
            .then(setMetrics)
            .catch(console.error);
    }, []);

    if (!metrics) return <div className="p-10 text-center text-slate-500 animate-pulse">Loading Analytics...</div>;

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Business Analytics"
                subtitle="Deep dive into your company performance."
                actions={
                    <button className="bg-[#1e293b] hover:bg-white/5 text-white px-6 py-3 rounded-full font-bold shadow-sm border border-white/10 transition-all flex items-center gap-2">
                        <Icons.Reports className="w-4 h-4" /> Export Report
                    </button>
                }
            />

            <GlassCard className="mb-6 !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                <div className="p-6 border-b border-white/5 mb-4">
                    <h3 className="font-bold text-white text-lg flex items-center gap-2">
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
                <GlassCard className="h-80 flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-[#1e293b] to-blue-500/10 border border-white/5">
                    <div className="w-20 h-20 bg-blue-500/10 text-blue-400 rounded-full flex items-center justify-center mb-6 animate-pulse border border-blue-500/20">
                        <Icons.Reports className="w-10 h-10" />
                    </div>
                    <span className="text-white font-bold text-xl mb-2">Revenue Growth</span>
                    <span className="text-sm text-slate-400 max-w-xs">Detailed visualization and month-over-month growth charts coming in V2.</span>
                </GlassCard>

                <GlassCard className="h-80 flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-[#1e293b] to-purple-500/10 border border-white/5">
                    <div className="w-20 h-20 bg-purple-500/10 text-purple-400 rounded-full flex items-center justify-center mb-6 animate-pulse border border-purple-500/20">
                        <Icons.Rupee className="w-10 h-10" />
                    </div>
                    <span className="text-white font-bold text-xl mb-2">Expense Breakdown</span>
                    <span className="text-sm text-slate-400 max-w-xs">Categorized expense analysis and burn rate charts coming in V2.</span>
                </GlassCard>
            </div>
        </div>
    );
};
