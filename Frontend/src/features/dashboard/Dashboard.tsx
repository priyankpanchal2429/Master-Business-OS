import React from 'react';
import { Icons } from '../../components/Icons';

const StatCard = ({ title, value, trend, icon: Icon, colorClass, delay }: any) => (
    <div className="card p-6 flex flex-col justify-between bg-white border-none shadow-sm hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1 group h-full">
        <div className="flex justify-between items-start mb-4">
            <div className={`p-3 rounded-2xl ${colorClass} bg-opacity-10 group-hover:bg-opacity-20 transition-all`}>
                <Icon className={`w-6 h-6 ${colorClass.replace('bg-', 'text-')}`} />
            </div>
            {trend && (
                <span className="flex items-center text-xs font-semibold bg-green-50 text-green-600 px-2 py-1 rounded-full border border-green-100">
                    +{trend}%
                </span>
            )}
        </div>
        <div>
            <h3 className="text-3xl font-bold text-gray-900 tracking-tight mb-1">{value}</h3>
            <p className="text-sm text-gray-400 font-medium tracking-wide uppercase">{title}</p>
        </div>
    </div>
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

    // Payday Logic (Bi-Weekly Saturday)
    const getNextPayday = () => {
        const today = new Date();
        const referenceDate = new Date('2026-01-03T00:00:00'); // Starting Pay Cycle Ref

        let nextDate = new Date(referenceDate);
        while (nextDate < today) {
            nextDate.setDate(nextDate.getDate() + 14);
        }

        const diffTime = Math.abs(nextDate.getTime() - today.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        return {
            date: nextDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
            days: diffDays === 0 ? 'Today' : `In ${diffDays} days`
        };
    };

    const nextPay = getNextPayday();

    // Skeleton
    if (loading) {
        return (
            <div className="h-full flex flex-col gap-8 animate-pulse p-2">
                <div className="flex justify-between items-center mt-6">
                    <div className="h-10 w-64 bg-gray-200 rounded-lg"></div>
                    <div className="h-8 w-40 bg-gray-200 rounded-lg"></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-40 bg-gray-100 rounded-2xl w-full"></div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col gap-8">
            {/* Elegant Header */}
            <div className="flex justify-between items-end mt-4 mb-2">
                <div>
                    <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                        <span className="bg-blue-600 text-white p-2 rounded-xl shadow-lg shadow-blue-200">
                            <Icons.Dashboard />
                        </span>
                        Dashboard
                    </h1>
                    <p className="text-gray-500 mt-2 text-lg font-light">Welcome back, here's your business overview.</p>
                </div>
                <div className="text-sm font-medium text-gray-500 bg-white px-4 py-2 rounded-full border border-gray-200 shadow-sm flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>

            {/* Metrics Grid - Light & Airy */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <StatCard
                    title="Next Salary Day"
                    value={nextPay.date}
                    trend={null}
                    icon={Icons.Payroll}
                    colorClass="bg-emerald-500"
                />
                <StatCard
                    title="Total Employees"
                    value={stats?.employees?.toString() || '0'}
                    icon={Icons.Users}
                    colorClass="bg-blue-500"
                />
                <StatCard
                    title="Inventory Value"
                    value={`₹${stats?.inventory_value?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Rupee}
                    colorClass="bg-purple-500"
                />
                <StatCard
                    title="Pending Tasks"
                    value={stats?.pending_tasks?.toString() || '0'}
                    icon={Icons.Tasks}
                    colorClass="bg-orange-500"
                />
                <StatCard
                    title="YTD Revenue"
                    value={`₹${stats?.revenue?.toLocaleString('en-IN') || '0'}`}
                    icon={Icons.Reports}
                    colorClass="bg-indigo-500"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0">
                {/* Modern Chart Area */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <div className="card p-8 flex-1 flex flex-col items-center justify-center bg-white border border-gray-100 rounded-3xl shadow-sm relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-br from-white to-gray-50 opacity-50"></div>
                        <div className="z-10 text-center">
                            <div className="text-gray-400 font-medium mb-3 text-lg">Revenue Trend</div>
                            <div className="text-sm text-gray-300 font-light flex items-center gap-2">
                                <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                                Data Visualization Loading...
                            </div>
                        </div>
                    </div>
                </div>

                {/* Quick Actions - Modern List */}
                <div className="flex flex-col gap-6">
                    <div className="card p-6 h-full bg-white border border-gray-100 rounded-3xl shadow-sm">
                        <h3 className="text-xl font-bold mb-6 text-gray-900 border-b border-gray-100 pb-4">Quick Actions</h3>
                        <div className="space-y-4">
                            {[
                                { title: 'Add New Employee', icon: Icons.Users, color: 'text-blue-600', bg: 'bg-blue-50', link: '/employees' },
                                { title: 'Run Payroll', icon: Icons.Payroll, color: 'text-emerald-600', bg: 'bg-emerald-50', link: '/payroll' },
                                { title: 'Stock Adjustment', icon: Icons.Inventory, color: 'text-purple-600', bg: 'bg-purple-50', link: '/inventory' }
                            ].map((action, i) => (
                                <a key={i} href={action.link} className="group w-full text-left p-4 rounded-2xl border border-transparent hover:border-gray-100 hover:bg-gray-50 hover:shadow-sm transition-all flex items-center gap-4 block decoration-0">
                                    <span className={`${action.bg} p-3 rounded-xl ${action.color} transition-transform group-hover:scale-110`}>
                                        <action.icon />
                                    </span>
                                    <span className="font-semibold text-gray-700 group-hover:text-gray-900">{action.title}</span>
                                    <span className="ml-auto text-gray-300 group-hover:text-gray-400">→</span>
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
