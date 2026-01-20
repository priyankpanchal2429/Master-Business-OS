import React from 'react';
import { PageHeader } from '../../components/ui/PageHeader';

export const UtilityHub: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Tools for manual operations and printing."
                />
            </div>

            {/* Expanded Tool Section */}
            <div className="flex-1 min-h-0 bg-[#0f172a] rounded-2xl shadow-sm border border-white/10 overflow-hidden flex flex-col items-center justify-center p-12 text-center text-slate-500">
                <p>Select a tool to view contents</p>
            </div>
        </div>
    );
};
