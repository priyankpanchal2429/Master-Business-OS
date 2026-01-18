import React from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';


export const UtilityHub: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Tools for manual operations and printing."
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 no-print">
                {/* Tool Card */}

            </div>

            {/* Expanded Tool Section */}

        </div>
    );
};
