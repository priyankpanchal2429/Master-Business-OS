import React from 'react';
import { Icons } from '../../components/Icons';

const StatCard = ({ title, value, trend, icon: Icon, color }: any) => (
    <div className="card p-6 flex items-start justify-between">
        <div>
            <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
            <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
            {trend && <span className="text-xs text-green-600 font-medium">+{trend}% from last month</span>}
        </div>
        <div className={`p-3 rounded-lg ${color} text-white`}>
            <Icon />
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

    const navigate = React.useCallback((path: string) => {
        window.history.pushState({}, '', path);
        const navEvent = new PopStateEvent('popstate');
        window.dispatchEvent(navEvent);
    }, []);

    // Payday Logic (Bi-Weekly Saturday)
    const getNextPayday = () => {
        const today = new Date();
        const referenceDate = new Date('2026-01-03T00:00:00'); // Starting Pay Cycle Ref

        let nextDate = new Date(referenceDate);
        while (nextDate < today) {
            nextDate.setDate(nextDate.getDate() + 14);
        }

        // Calculate days remaining
        const diffTime = Math.abs(nextDate.getTime() - today.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        return {
            date: nextDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            days: diffDays === 0 ? 'Today' : `In ${diffDays} days`
        };
    };

    const nextPay = getNextPayday();

    // Skeleton Component
    if (loading) {
        return (
            <div className="h-full flex flex-col gap-6 animate-pulse">
                <div className="page-header">
                    <div>
                        <div className="h-8 w-48 bg-gray-200 rounded mb-2"></div>
                        <div className="h-4 w-64 bg-gray-200 rounded"></div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="card p-6 h-32 bg-gray-100"></div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
                    <div className="lg:col-span-2 card bg-gray-100 h-64"></div>
                    <div className="card bg-gray-100 h-64"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col gap-6">
            <div className="page-header">
                <div>
                    <h1 className="page-title flex items-center gap-3">
                        <Icons.Dashboard />
                        Dashboard
                    </h1>
                    <p className="page-subtitle">Real-time business overview.</p>
                </div>
                <div className="text-sm text-gray-500 bg-white px-3 py-1 rounded border self-center">
                    {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                    title="Next Salary Day"
                    value={nextPay.date}
                    trend={null}
                    icon={Icons.Payroll}
                    color="bg-emerald-600"
                />
                <StatCard
                    title="Total Employees"
                    value={stats?.employees?.toString() || '0'}
                    icon={Icons.Users}
                    color="bg-blue-600"
                />
                <StatCard
                    title="Inventory Value"
                    value={`$${stats?.inventory_value?.toLocaleString() || '0'}`}
                    icon={Icons.Inventory}
                    color="bg-purple-600"
                />
                <StatCard
                    title="Pending Tasks"
                    value={stats?.pending_tasks?.toString() || '0'}
                    icon={Icons.Tasks}
                    color="bg-orange-500"
                />
                <StatCard
                    title="YTD Revenue"
                    value={`$${stats?.revenue?.toLocaleString() || '0'}`}
                    icon={Icons.Reports}
                    color="bg-green-600"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
                {/* Main Visuals Area */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <div className="card p-6 flex-1 flex flex-col items-center justify-center bg-gray-50 border-dashed border-2">
                        <div className="text-gray-400 font-medium mb-2">Revenue Trend Chart</div>
                        <div className="text-xs text-gray-400">(Visualization Module Loading...)</div>
                    </div>
                </div>

                {/* Quick Actions Sidebar */}
                <div className="flex flex-col gap-6">
                    <div className="card p-6 h-full">
                        <h3 className="text-lg font-bold mb-4">Quick Actions</h3>
                        <div className="space-y-3">
                            <a href="/employees" className="w-full text-left p-3 rounded border border-gray-100 flex items-center gap-3 hover:bg-gray-50 transition-none block decoration-0 text-inherit">
                                <span className="bg-blue-50 p-2 rounded text-blue-600 w-8 h-8 flex items-center justify-center"><Icons.Users /></span>
                                <span className="font-medium text-sm">Add New Employee</span>
                            </a>
                            <a href="/payroll" className="w-full text-left p-3 rounded border border-gray-100 flex items-center gap-3 hover:bg-gray-50 transition-none block decoration-0 text-inherit">
                                <span className="bg-green-50 p-2 rounded text-green-600 w-8 h-8 flex items-center justify-center"><Icons.Payroll /></span>
                                <span className="font-medium text-sm">Run Payroll</span>
                            </a>
                            <a href="/inventory" className="w-full text-left p-3 rounded border border-gray-100 flex items-center gap-3 hover:bg-gray-50 transition-none block decoration-0 text-inherit">
                                <span className="bg-purple-50 p-2 rounded text-purple-600 w-8 h-8 flex items-center justify-center"><Icons.Inventory /></span>
                                <span className="font-medium text-sm">Stock Adjustment</span>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
