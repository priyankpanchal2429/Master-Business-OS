import React, { useEffect, useState } from 'react';
import { getInventoryReport } from './reports.service';

import { PageHeader } from '../../components/ui/PageHeader';

interface InventoryStats {
    totalValue: number;
    totalItems: number;
}

export const ReportsDashboard: React.FC = () => {
    const [invStats, setInvStats] = useState<InventoryStats | null>(null);

    useEffect(() => {
        getInventoryReport().then(res => {
            if (res.success) setInvStats(res.data.summary);
        }).catch(console.error);
    }, []);

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Reports & Analytics"
                subtitle="Visualize business performance."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Inventory Card */}
                <div className="bg-slate-800/50 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-lg">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Inventory Value</h3>
                    <div className="mt-3 text-3xl font-black text-white">
                        {invStats ? `$${invStats.totalValue.toLocaleString()}` : 'Loading...'}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-dark-muted mt-1 font-medium">
                        {invStats ? `${invStats.totalItems} Items in stock` : '...'}
                    </p>
                </div>

                {/* Placeholder Cards */}
                <div className="bg-slate-800/30 backdrop-blur-sm p-6 rounded-2xl border border-white/5 shadow-none opacity-60">
                    <h3 className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Total Payroll (YTD)</h3>
                    <div className="mt-3 text-3xl font-black text-slate-700">$0.00</div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 font-medium">Select period to view details</p>
                </div>

            </div>
        </div>
    );
};
