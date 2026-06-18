import React from 'react';
import { GlassCard } from '../../components/ui/GlassCard';

export const SkeletonDashboard: React.FC = () => {
    return (
        <div className="min-h-full animate-pulse space-y-8">
            {/* Header + Hero Skeleton */}
            <div className="space-y-6">
                <div className="flex justify-between items-center">
                    <div className="h-6 w-32 bg-white dark:bg-dark-card/10 rounded-full"></div>
                    <div className="h-8 w-40 bg-white dark:bg-dark-card/10 rounded-full"></div>
                </div>
                <div>
                    <div className="h-24 w-64 bg-white dark:bg-dark-card/10 rounded-2xl mb-4"></div>
                    <div className="flex gap-4">
                        <div className="h-10 w-32 bg-white dark:bg-dark-card/10 rounded-lg"></div>
                        <div className="h-10 w-32 bg-white dark:bg-dark-card/10 rounded-lg"></div>
                    </div>
                </div>
            </div>

            {/* Split Grid Skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Panel */}
                <div className="lg:col-span-8">
                    <div className="h-10 w-48 bg-white dark:bg-dark-card/10 rounded-t-2xl mb-1"></div>
                    <GlassCard className="h-[500px] !bg-white dark:bg-dark-card/5 border-white/5">
                        <div className="grid grid-cols-12 h-full gap-8 p-6">
                            <div className="col-span-3 space-y-4 border-r border-white/5 pr-4">
                                {[...Array(5)].map((_, i) => (
                                    <div key={i} className="h-8 w-full bg-white dark:bg-dark-card/5 rounded-lg"></div>
                                ))}
                            </div>
                            <div className="col-span-9 flex items-center justify-center">
                                <div className="h-32 w-32 bg-white dark:bg-dark-card/5 rounded-full"></div>
                            </div>
                        </div>
                    </GlassCard>
                </div>

                {/* Right Panel */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                    <div className="flex gap-2">
                        <div className="h-10 flex-1 bg-white dark:bg-dark-card/10 rounded-2xl"></div>
                        <div className="h-10 flex-1 bg-white dark:bg-dark-card/5 rounded-2xl"></div>
                    </div>
                    <GlassCard className="flex-1 !bg-white dark:bg-dark-card/5 border-white/5 p-6 space-y-4">
                        <div className="flex justify-between">
                            <div className="h-8 w-16 bg-white dark:bg-dark-card/10 rounded"></div>
                            <div className="h-4 w-20 bg-white dark:bg-dark-card/5 rounded"></div>
                        </div>
                        {[...Array(4)].map((_, i) => (
                            <div key={i} className="h-16 w-full bg-white dark:bg-dark-card/5 rounded-2xl"></div>
                        ))}
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};
