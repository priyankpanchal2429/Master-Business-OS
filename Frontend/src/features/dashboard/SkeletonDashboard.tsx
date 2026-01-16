import React from 'react';
import { GlassCard } from '../../components/ui/GlassCard';

export const SkeletonDashboard: React.FC = () => {
    return (
        <div className="min-h-full animate-pulse">
            {/* Header Skeleton */}
            <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-3">
                    <div className="h-14 w-64 bg-gray-200 rounded-lg"></div>
                    <div className="h-6 w-48 bg-gray-200 rounded-lg"></div>
                </div>
                <div className="h-10 w-40 bg-gray-200 rounded-full"></div>
            </header>

            {/* Bento Grid Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">

                {/* Stats Skeletons */}
                {[...Array(3)].map((_, i) => (
                    <GlassCard key={i} className="p-6 flex items-center justify-between">
                        <div className="space-y-2">
                            <div className="h-4 w-20 bg-gray-200 rounded"></div>
                            <div className="h-8 w-16 bg-gray-200 rounded"></div>
                        </div>
                        <div className="h-12 w-12 bg-gray-200 rounded-xl"></div>
                    </GlassCard>
                ))}

                {/* Hero Card Skeleton (Next Salary) */}
                <div className="col-span-1">
                    <div className="h-[140px] rounded-3xl bg-gray-200"></div>
                </div>

                {/* Bank Status Skeleton */}
                <div className="col-span-1 row-span-2">
                    <div className="h-full min-h-[300px] rounded-3xl bg-gray-200"></div>
                </div>

                {/* Quick Actions Skeleton */}
                <div className="col-span-1 md:col-span-4">
                    <GlassCard className="p-6">
                        <div className="h-6 w-32 bg-gray-200 rounded mb-6"></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[...Array(4)].map((_, i) => (
                                <div key={i} className="h-16 bg-gray-200 rounded-2xl"></div>
                            ))}
                        </div>
                    </GlassCard>
                </div>

                {/* Analytics Skeleton */}
                <div className="col-span-1 md:col-span-4 lg:col-span-4">
                    <GlassCard className="h-64 bg-gray-100 flex items-center justify-center">
                        <div className="w-16 h-16 bg-gray-200 rounded-full"></div>
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};
