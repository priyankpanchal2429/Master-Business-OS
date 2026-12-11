import React, { useMemo } from 'react';
import {
    RiBankCardLine,
    RiUserFollowLine,
    RiUserSharedLine,
    RiUserUnfollowLine,
} from '@remixicon/react';
import { StatCards, type Stat } from '@/components/application/dashboard/stat-cards';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import type { UIEmployee } from './employee.mapper';

interface EmployeeStatsProps {
    employees: UIEmployee[];
    isLoading: boolean;
}

/** Summary KPI row driven by live employee records. */
export const EmployeeStats: React.FC<EmployeeStatsProps> = ({ employees, isLoading }) => {
    const stats = useMemo<Stat[]>(() => {
        const total = employees.length;
        const active = employees.filter((e) => e.status === 'Active').length;
        const inactive = employees.filter((e) => e.status === 'Inactive').length;
        const activeLoans = employees.filter((e) => e.hasActiveLoan).length;
        const resigned = employees.filter((e) => e.status === 'Resigned').length;

        const activeShare = total > 0 ? `${Math.round((active / total) * 100)}% of total` : '0%';

        return [
            {
                icon: RiUserFollowLine,
                label: 'Active staff',
                value: active.toLocaleString('en-IN'),
                delta: activeShare,
                deltaColor: active > 0 ? 'lime' : 'neutral',
            },
            {
                icon: RiUserUnfollowLine,
                label: 'Inactive staff',
                value: inactive.toLocaleString('en-IN'),
                delta: inactive === 0 ? 'All active' : 'Paused',
                deltaColor: inactive === 0 ? 'neutral' : 'rose',
            },
            {
                icon: RiBankCardLine,
                label: 'Active loans',
                value: activeLoans.toLocaleString('en-IN'),
                delta: activeLoans > 0 ? 'Deductions on' : 'None open',
                deltaColor: activeLoans > 0 ? 'rose' : 'neutral',
            },
            {
                icon: RiUserSharedLine,
                label: 'Resigned',
                value: resigned.toLocaleString('en-IN'),
                delta: 'Archived',
                deltaColor: 'neutral',
            },
        ];
    }, [employees]);

    if (isLoading && employees.length === 0) {
        return (
            <div className="grid w-full grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true">
                {Array.from({ length: 4 }).map((_, index) => (
                    <div
                        key={index}
                        className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4"
                    >
                        <div className="flex items-center gap-2">
                            <Skeleton className="size-8 rounded-lg" />
                            <Skeleton shape="text" className="h-3.5 w-24" />
                        </div>
                        <div className="flex items-center gap-2">
                            <Skeleton shape="text" className="h-7 w-14" />
                            <Skeleton className="h-5 w-16 rounded-md" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return <StatCards variant="plain" columns={4} stats={stats} />;
};
