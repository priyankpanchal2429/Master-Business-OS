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

    if (loading) return <div className="p-8">Loading Dashboard...</div>;

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Dashboard</h1>
                <span className="text-sm text-gray-500">Real-time Overview</span>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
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
                    title="Pending tasks"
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="card p-6 min-h-[300px] flex items-center justify-center bg-gray-50 border-dashed border-2">
                        <span className="text-gray-400 font-medium">Revenue Trend Chart (Coming Soon)</span>
                    </div>
                </div>

                {/* Sidebar Content */}
                <div className="space-y-6">
                    <div className="card p-6">
                        <h3 className="text-lg font-bold mb-4">Quick Actions</h3>
                        <div className="space-y-3">
                            <button onClick={() => window.location.href = '/employees'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-blue-100 p-2 rounded text-blue-600 w-8 h-8 flex items-center justify-center"><Icons.Users /></span>
                                <span className="font-medium text-sm">Add New Employee</span>
                            </button>
                            <button onClick={() => window.location.href = '/payroll'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-green-100 p-2 rounded text-green-600 w-8 h-8 flex items-center justify-center"><Icons.Payroll /></span>
                                <span className="font-medium text-sm">Run Payroll</span>
                            </button>
                            <button onClick={() => window.location.href = '/inventory'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-purple-100 p-2 rounded text-purple-600 w-8 h-8 flex items-center justify-center"><Icons.Inventory /></span>
                                <span className="font-medium text-sm">Stock Adjustment</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
