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
                <div className="bg-white p-6 rounded-lg border shadow-sm">
                    <h3 className="text-sm font-medium text-gray-500 uppercase">Inventory Value</h3>
                    <div className="mt-2 text-3xl font-bold">
                        {invStats ? `$${invStats.totalValue.toLocaleString()}` : 'Loading...'}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                        {invStats ? `${invStats.totalItems} Items in stock` : '...'}
                    </p>
                </div>

                {/* Placeholder Cards */}
                <div className="bg-white p-6 rounded-lg border shadow-sm opacity-50">
                    <h3 className="text-sm font-medium text-gray-500 uppercase">Total Payroll (YTD)</h3>
                    <div className="mt-2 text-3xl font-bold">$0.00</div>
                    <p className="text-sm text-gray-500 mt-1">Select period to view details</p>
                </div>

            </div>
        </div>
    );
};
