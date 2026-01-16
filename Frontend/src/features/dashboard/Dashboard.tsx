import React from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatWidget } from '../../components/ui/StatWidget';

import { getDashboardStats } from '../reports/reports.service';

// Gradient Hero Card (New Hover)
interface HeroCardProps {
    title: string;
    subtitle: string;
    value: string;
    icon: React.ElementType;
    gradient: string;
    trend?: string;
}

const HeroCard = ({ title, subtitle, value, icon: Icon, gradient, trend }: HeroCardProps) => (
    <div className={`relative overflow-hidden rounded-3xl p-8 text-white ${gradient} transition-all duration-300 hover:scale-[1.02] hover:shadow-lg`}>
        <div className="absolute top-0 right-0 p-8 opacity-20 transform translate-x-2 -translate-y-2">
            <Icon width={120} height={120} strokeWidth={1} />
        </div>
        <div className="relative z-10 flex flex-col h-full justify-between">
            <div>
                <div className="flex items-center gap-2 mb-2 opacity-90">
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-bold uppercase">{title}</span>
                </div>
                <h3 className="text-5xl font-black tracking-tight mb-1">{value}</h3>
                <p className="text-lg font-medium opacity-80">{subtitle}</p>
            </div>
            {trend && (
                <div className="mt-4 inline-block bg-white/20 backdrop-blur-md rounded-full px-3 py-1 text-sm font-semibold">
                    {trend}
                </div>
            )}
        </div>
    </div>
);

import { BankStatusCard } from './BankStatusCard';
import { useBankStatus } from '../../hooks/useBankStatus';

interface DashboardStats {
    inventory_count: number;
    low_stock_count: number;
    employees: number;
}

import { SkeletonDashboard } from './SkeletonDashboard';

export const Dashboard: React.FC = () => {
    // 1. Initialize from Cache for Instant Load
    const [stats, setStats] = React.useState<DashboardStats | null>(() => {
        try {
            const cached = localStorage.getItem('dashboard_stats');
            return cached ? JSON.parse(cached) : null;
        } catch (e) {
            return null;
        }
    });

    // 2. Loading state is only true if we have NO data (blocking load)
    const [loading, setLoading] = React.useState(!stats);
    // Background refreshing state (optional, for UI spinners if needed)
    const [refreshing, setRefreshing] = React.useState(false);

    const { payday } = useBankStatus();

    React.useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        if (stats) setRefreshing(true); // If we have data, we are refreshing

        try {
            const start = Date.now();
            const data = await getDashboardStats();

            // Artificial delay for testing skeleton if needed, remove in prod
            // await new Promise(r => setTimeout(r, 1000));

            setStats(data);
            // Update Cache
            localStorage.setItem('dashboard_stats', JSON.stringify(data));
        } catch (err) {
            console.error('Failed to fetch dashboard stats', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // 3. Show Skeleton only on "Cold Start" (No Cache)
    if (loading) return <SkeletonDashboard />;

    return (
        <div className="min-h-full">
            {/* Header Section */}
            <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-6xl font-black text-gray-900 tracking-tighter mb-2">
                        {(() => {
                            const hour = new Date().getHours();
                            if (hour < 12) return 'Good Morning.';
                            if (hour < 17) return 'Good Afternoon.';
                            return 'Good Evening.';
                        })()}
                    </h1>
                    <p className="text-xl text-gray-500 font-light">
                        Here is your business at a glance.
                    </p>
                </div>
                <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-full shadow-sm border border-gray-100">
                    <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse"></div>
                    <span className="text-gray-600 font-medium text-sm">
                        {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                    </span>
                </div>
            </header>

            {/* Bento Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">

                {/* 1. Stat: Total Inventory Items */}
                <StatWidget
                    label="Total Inventory"
                    value={stats?.inventory_count?.toString() || '0'}
                    icon={Icons.Inventory}
                    theme="emerald"
                />

                {/* 2. Stat: Low Stock Items */}
                <StatWidget
                    label="Low Stock"
                    value={stats?.low_stock_count?.toString() || '0'}
                    icon={Icons.Alert}
                    theme="red"
                />

                {/* 3. Stat: Total Workforce */}
                <StatWidget
                    label="Total Workforce"
                    value={stats?.employees?.toString() || '0'}
                    icon={Icons.Users}
                    theme="pink"
                />

                {/* 4. Stat: Next Salary (Conditional: Blue on Payday, White otherwise) */}
                <div className="col-span-1">
                    {payday.daysLeft === 'Today!' || payday.daysLeft === '0 Days' ? (
                        <HeroCard
                            title="Next Salary"
                            value={payday.daysLeft}
                            subtitle={`${payday.date}`}
                            icon={Icons.Payroll}
                            gradient="bg-gradient-to-r from-indigo-600 to-blue-500"
                            trend="On Time"
                        />
                    ) : (
                        <StatWidget
                            label="Next Salary"
                            value={payday.daysLeft}
                            icon={Icons.Payroll}
                            theme="indigo"
                            valueClassName="text-3xl"
                        />
                    )}
                </div>

                {/* 5. Bank Status Card (Green) */}
                <div className="col-span-1 row-span-2">
                    <BankStatusCard />
                </div>

                {/* 6. Quick Actions (Horizontal List) */}
                <div className="col-span-1 md:col-span-4">
                    <GlassCard className="p-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                            <Icons.Tasks className="w-5 h-5 text-gray-400" />
                            Quick Actions
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[
                                { label: 'Inventory', href: '/inventory', icon: Icons.Inventory, color: 'text-blue-600', bg: 'bg-blue-100' },
                                { label: 'Vendors', href: '/vendors', icon: Icons.List, color: 'text-cyan-600', bg: 'bg-cyan-100' },
                                { label: 'Employees', href: '/employees', icon: Icons.Users, color: 'text-pink-600', bg: 'bg-pink-100' },
                                { label: 'Payroll', href: '/payroll', icon: Icons.Payroll, color: 'text-emerald-600', bg: 'bg-emerald-100' },
                                { label: 'Reports', href: '/reports', icon: Icons.Reports, color: 'text-orange-600', bg: 'bg-orange-100' },
                                { label: 'Utility Hub', href: '/utility-hub', icon: Icons.Tools, color: 'text-purple-600', bg: 'bg-purple-100' }
                            ].map((action, i) => (
                                <a key={i} href={action.href} className="group flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 transition-colors cursor-pointer decoration-0 border border-gray-200">
                                    <div className={`p-3 rounded-xl ${action.bg} ${action.color} group-hover:scale-110 transition-transform`}>
                                        <action.icon className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-gray-700">{action.label}</span>
                                </a>
                            ))}
                        </div>
                    </GlassCard>
                </div>


                {/* 7. Large Chart Placeholder */}
                <div className="col-span-1 md:col-span-4 lg:col-span-4">
                    <GlassCard className="h-full p-8 min-h-[250px] flex items-center justify-center relative bg-gradient-to-br from-white to-gray-50">
                        <div className="text-center z-10">
                            <h4 className="text-gray-400 font-bold text-xl mb-2">Performance Analytics</h4>
                            <p className="text-gray-300">Detailed visualizations coming soon.</p>
                        </div>
                        {/* Abstract blobs */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl opacity-50"></div>
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-100 rounded-full blur-3xl opacity-50"></div>
                    </GlassCard>
                </div>

            </div>
        </div>
    );
};
