import React from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatWidget } from '../../components/ui/StatWidget';

import { getDashboardStats } from '../reports/reports.service';

// Gradient Hero Card (New Hover)
const HeroCard = ({ title, subtitle, value, icon: Icon, gradient, trend }: any) => (
    <div className={`relative overflow-hidden rounded-3xl p-8 text-white ${gradient} transition-all duration-300 hover:scale-[1.02] hover:shadow-lg`}>
        <div className="absolute top-0 right-0 p-8 opacity-20 transform translate-x-2 -translate-y-2">
            <Icon width={120} height={120} strokeWidth={1} />
        </div>
        <div className="relative z-10 flex flex-col h-full justify-between">
            <div>
                <div className="flex items-center gap-2 mb-2 opacity-90">
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-bold tracking-wider uppercase">{title}</span>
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

// Bank Status Card
const BankStatusCard = () => {
    const now = new Date();
    const day = now.getDay(); // 0 = Sun, 6 = Sat
    const hour = now.getHours();

    // Simple Logic: Open Mon-Fri, 10am - 4pm
    const isOpen = day > 0 && day < 6 && hour >= 10 && hour < 16;

    // Calculate Next Open/Close
    const getStatusText = () => {
        if (isOpen) return `Closes at 4:00 PM`;
        if (day === 6 || day === 0) return `Opens Monday 10:00 AM`;
        if (hour < 10) return `Opens Today 10:00 AM`;
        return `Opens Tomorrow 10:00 AM`;
    };

    return (
        <div className={`relative overflow-hidden rounded-3xl p-6 h-full flex flex-col justify-between transition-all duration-300 hover:scale-[1.02] hover:shadow-lg ${isOpen ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-gradient-to-br from-gray-800 to-gray-900'} text-white`}>
            <div className="flex justify-between items-start">
                <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
                    <Icons.Rupee className="w-6 h-6 text-white" />
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${isOpen ? 'bg-white/20 text-white' : 'bg-red-500/20 text-red-100 border border-red-500/30'}`}>
                    {isOpen ? 'Live' : 'Closed'}
                </div>
            </div>

            <div className="mt-4">
                <h3 className="text-3xl font-black tracking-tight mb-1">
                    {isOpen ? 'Bank Open' : 'Bank Closed'}
                </h3>
                <p className="text-sm font-medium opacity-80 flex items-center gap-2">
                    <Icons.Alert className="w-4 h-4" />
                    {getStatusText()}
                </p>
            </div>
        </div>
    );
};

export const Dashboard: React.FC = () => {
    // const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [stats, setStats] = React.useState<any>(null);
    const [loading, setLoading] = React.useState(true);

    React.useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        try {
            const data = await getDashboardStats();
            setStats(data);
        } catch (err) {
            console.error('Failed to fetch dashboard stats', err);
        } finally {
            setLoading(false);
        }
    };

    // Bi-Weekly Saturday Pay Logic
    const getNextPayday = () => {
        const today = new Date();
        const referenceDate = new Date('2026-01-03T00:00:00');
        let nextDate = new Date(referenceDate);
        while (nextDate < today) {
            nextDate.setDate(nextDate.getDate() + 14);
        }
        const diffTime = Math.abs(nextDate.getTime() - today.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return {
            date: nextDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
            days: diffDays === 0 ? 'Today!' : `${diffDays} Days Left`
        };
    };

    const nextPay = getNextPayday();

    if (loading) return <div className="p-10 text-center text-gray-400 animate-pulse">Loading amazing things...</div>;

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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

                {/* 1. Stat: Inventory Value */}
                <StatWidget
                    label="Inventory Worth"
                    value={`₹${stats?.inventory_value?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Rupee}
                    color="bg-violet-600"
                />

                {/* 2. Stat: YTD Revenue */}
                <StatWidget
                    label="Revenue (YTD)"
                    value={`₹${stats?.revenue?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Reports}
                    color="bg-blue-600"
                />

                {/* 3. Hero: Salary Countdown (Col-Span-1) */}
                <div className="col-span-1">
                    <HeroCard
                        title="Next Salary"
                        value={nextPay.days}
                        subtitle={`${nextPay.date}`}
                        icon={Icons.Payroll}
                        gradient="bg-gradient-to-r from-indigo-600 to-blue-500"
                        trend="On Time"
                    />
                </div>

                {/* 4. Bank Status Card (Col-Span-1) */}
                <div className="col-span-1">
                    <BankStatusCard />
                </div>

                {/* 5. Quick Actions (Vertical List) */}
                <div className="col-span-1 md:col-span-1 row-span-2">
                    <GlassCard className="h-full p-6 flex flex-col">
                        <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                            <Icons.Tasks className="w-5 h-5 text-gray-400" />
                            Quick Actions
                        </h3>
                        <div className="flex flex-col gap-4 flex-1">
                            {[
                                { label: 'New Employee', href: '/employees', icon: Icons.Users, color: 'text-pink-600', bg: 'bg-pink-50' },
                                { label: 'Process Payroll', href: '/payroll', icon: Icons.Payroll, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                                { label: 'Add Stock', href: '/inventory', icon: Icons.Inventory, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                                { label: 'View Reports', href: '/reports', icon: Icons.Reports, color: 'text-orange-600', bg: 'bg-orange-50' }
                            ].map((action, i) => (
                                <a key={i} href={action.href} className="group flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 transition-colors cursor-pointer decoration-0 block">
                                    <div className={`p-3 rounded-xl ${action.bg} ${action.color} group-hover:scale-110 transition-transform`}>
                                        <action.icon className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-gray-700">{action.label}</span>
                                    <span className="ml-auto text-gray-300">→</span>
                                </a>
                            ))}
                        </div>
                    </GlassCard>
                </div>

                {/* 6. Stat: Total Employees */}
                <StatWidget
                    label="Total Workforce"
                    value={stats?.employees?.toString() || '0'}
                    icon={Icons.Users}
                    color="bg-pink-500"
                />

                {/* 7. Stat: Pending Tasks */}
                <StatWidget
                    label="Pending Tasks"
                    value={stats?.pending_tasks?.toString() || '0'}
                    icon={Icons.Tasks}
                    color="bg-amber-500"
                />

                {/* 8. Large Chart Placeholder (Col-Span-2) */}
                <div className="col-span-1 md:col-span-2">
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
