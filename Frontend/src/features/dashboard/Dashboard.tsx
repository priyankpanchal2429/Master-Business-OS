import React from 'react';
import { Icons } from '../../components/Icons';

// Reusable "Glass" Card
const GlassCard = ({ children, className = "", onClick }: any) => (
    <div
        onClick={onClick}
        className={`relative overflow-hidden bg-white/80 backdrop-blur-xl border border-white/20 shadow-xl rounded-3xl transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl ${className}`}
    >
        {children}
    </div>
);

// Gradient Hero Card
const HeroCard = ({ title, subtitle, value, icon: Icon, gradient, trend }: any) => (
    <div className={`relative overflow-hidden rounded-3xl p-8 shadow-2xl text-white ${gradient} transition-all duration-300 hover:scale-[1.01]`}>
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

// Minimal Stat Widget
const StatWidget = ({ label, value, icon: Icon, color }: any) => (
    <GlassCard className="p-6 flex flex-col justify-center">
        <div className="flex items-center justify-between mb-4">
            <div className={`p-3 rounded-2xl ${color} bg-opacity-10`}>
                <Icon className={`w-8 h-8 ${color.replace('bg-', 'text-')}`} />
            </div>
            {/* Decorative Dot */}
            <div className={`w-2 h-2 rounded-full ${color.replace('bg-', 'bg-')}`}></div>
        </div>
        <div>
            <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">{label}</span>
            <div className="text-2xl font-extrabold text-gray-800 mt-1">{value}</div>
        </div>
    </GlassCard>
);

export const Dashboard: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [stats, setStats] = React.useState<any>(null);
    const [loading, setLoading] = React.useState(true);

    React.useEffect(() => {
        fetch(`${API_BASE}/api/reports/dashboard`)
            .then(res => res.json())
            .then(data => {
                setStats(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch dashboard stats', err);
                setLoading(false);
            });
    }, []);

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
                        Good Afternoon.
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

                {/* 1. Hero: Salary Countdown (Col-Span-2) */}
                <div className="col-span-1 md:col-span-2">
                    <HeroCard
                        title="Next Salary Disbursement"
                        value={nextPay.days}
                        subtitle={`Scheduled for ${nextPay.date}`}
                        icon={Icons.Payroll}
                        gradient="bg-gradient-to-r from-emerald-600 to-teal-500"
                        trend="On Schedule"
                    />
                </div>

                {/* 2. Stat: Inventory Value */}
                <StatWidget
                    label="Inventory Worth"
                    value={`₹${stats?.inventory_value?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Rupee}
                    color="bg-violet-600"
                />

                {/* 3. Stat: YTD Revenue */}
                <StatWidget
                    label="Revenue (YTD)"
                    value={`₹${stats?.revenue?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Reports}
                    color="bg-blue-600"
                />

                {/* 4. Quick Actions (Vertical List) */}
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

                {/* 5. Stat: Total Employees */}
                <StatWidget
                    label="Total Workforce"
                    value={stats?.employees?.toString() || '0'}
                    icon={Icons.Users}
                    color="bg-pink-500"
                />

                {/* 6. Stat: Pending Tasks */}
                <StatWidget
                    label="Pending Tasks"
                    value={stats?.pending_tasks?.toString() || '0'}
                    icon={Icons.Tasks}
                    color="bg-amber-500"
                />

                {/* 7. Large Chart Placeholder (Col-Span-2) */}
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
