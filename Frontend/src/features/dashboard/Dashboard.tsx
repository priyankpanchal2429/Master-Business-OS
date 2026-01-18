import React from 'react';
import { Icons } from '../../components/Icons';
import { useNavigate } from 'react-router-dom';
import { getDashboardStats } from '../reports/reports.service';
import { useBankStatus } from '../../hooks/useBankStatus';
import { SkeletonDashboard } from './SkeletonDashboard';

interface DashboardStats {
    inventory_count: number;
    low_stock_count: number;
    employees: number;
}

export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const [stats, setStats] = React.useState<DashboardStats | null>(() => {
        try {
            const cached = localStorage.getItem('dashboard_stats');
            return cached ? JSON.parse(cached) : null;
        } catch { return null; }
    });
    const [loading, setLoading] = React.useState(!stats);
    const bankStatus = useBankStatus();
    const { payday, isOpen: bankIsOpen, statusText: bankStatusText } = bankStatus;

    const loadStats = React.useCallback(async () => {
        try {
            const data = await getDashboardStats();
            setStats(data);
            localStorage.setItem('dashboard_stats', JSON.stringify(data));
        } catch (err) {
            console.error('Failed to fetch dashboard stats', err);
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        loadStats();
    }, [loadStats]);

    if (loading) return <SkeletonDashboard />;

    const inventoryValue = stats?.inventory_count ? stats.inventory_count * 1250 : 48126;

    return (
        <div className="min-h-full bg-gray-50 font-['Inter']">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 p-6 mb-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                        <p className="text-sm text-gray-500 mt-1">An easy way to manage business with care and precision.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700">
                            <Icons.Calendar className="w-4 h-4" />
                            <span>{new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
                        </div>
                        <button
                            onClick={loadStats}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <Icons.Refresh className="w-5 h-5 text-gray-600" />
                        </button>
                    </div>
                </div>
            </div>

            <div className="px-6 space-y-6">
                {/* Top Metrics Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Featured Update Card - Blue */}
                    <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-6 text-white shadow-lg">
                        <div className="flex items-start justify-between mb-4">
                            <div className="px-3 py-1 bg-white/20 rounded-full text-xs font-medium">
                                Update
                            </div>
                            <Icons.AlertTriangle className="w-5 h-5" />
                        </div>
                        <div className="space-y-2">
                            <p className="text-sm opacity-90">{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                            <h3 className="text-xl font-bold">
                                {stats?.low_stock_count && stats.low_stock_count > 0
                                    ? `${stats.low_stock_count} items running low`
                                    : 'Inventory levels healthy'}
                            </h3>
                            <button
                                onClick={() => navigate('/inventory')}
                                className="inline-flex items-center text-sm font-medium hover:underline"
                            >
                                See Details <Icons.ChevronRight className="w-4 h-4 ml-1" />
                            </button>
                        </div>
                    </div>

                    {/* Net Income Card */}
                    <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
                        <div className="flex items-start justify-between mb-4">
                            <h4 className="text-sm text-gray-600">Inventory Value</h4>
                            <Icons.DollarSign className="w-5 h-5 text-gray-400" />
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-3xl font-bold text-gray-900">₹{inventoryValue.toLocaleString()}</h2>
                            <div className="flex items-center gap-1 text-sm text-green-600">
                                <span className="font-medium">↑ +8%</span>
                                <span className="text-gray-500">from last month</span>
                            </div>
                        </div>
                    </div>

                    {/* Bank Status Card */}
                    <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
                        <div className="flex items-start justify-between mb-4">
                            <h4 className="text-sm text-gray-600">Bank Status</h4>
                            <Icons.Payroll className="w-5 h-5 text-gray-400" />
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-3xl font-bold text-gray-900">{bankIsOpen ? 'Open' : 'Closed'}</h2>
                            <div className="flex items-center gap-1 text-sm">
                                <span className={`inline-block w-2 h-2 rounded-full ${bankIsOpen ? 'bg-green-500' : 'bg-red-500'}`}></span>
                                <span className="text-gray-600">{bankStatusText}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - 2/3 width */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Quick Actions */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
                            <div className="p-6 border-b border-gray-200">
                                <h3 className="text-lg font-bold text-gray-900">Quick Actions</h3>
                            </div>
                            <div className="p-6 grid grid-cols-2 gap-4">
                                <button
                                    onClick={() => navigate('/inventory')}
                                    className="flex items-center gap-3 p-4 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors text-left group"
                                >
                                    <div className="p-2 bg-blue-600 rounded-lg">
                                        <Icons.Box className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-gray-900 group-hover:text-blue-600">Add Inventory</h4>
                                        <p className="text-xs text-gray-500">Register products</p>
                                    </div>
                                </button>

                                <button
                                    onClick={() => navigate('/employees')}
                                    className="flex items-center gap-3 p-4 bg-purple-50 hover:bg-purple-100 rounded-xl transition-colors text-left group"
                                >
                                    <div className="p-2 bg-purple-600 rounded-lg">
                                        <Icons.UserPlus className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-gray-900 group-hover:text-purple-600">Hire Employee</h4>
                                        <p className="text-xs text-gray-500">Onboard staff</p>
                                    </div>
                                </button>

                                <button
                                    onClick={() => navigate('/payroll')}
                                    className="flex items-center gap-3 p-4 bg-green-50 hover:bg-green-100 rounded-xl transition-colors text-left group"
                                >
                                    <div className="p-2 bg-green-600 rounded-lg">
                                        <Icons.DollarSign className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-gray-900 group-hover:text-green-600">Process Payroll</h4>
                                        <p className="text-xs text-gray-500">Generate payslips</p>
                                    </div>
                                </button>

                                <button
                                    onClick={() => navigate('/vendors')}
                                    className="flex items-center gap-3 p-4 bg-orange-50 hover:bg-orange-100 rounded-xl transition-colors text-left group"
                                >
                                    <div className="p-2 bg-orange-600 rounded-lg">
                                        <Icons.List className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-gray-900 group-hover:text-orange-600">Add Vendor</h4>
                                        <p className="text-xs text-gray-500">Register suppliers</p>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* Revenue Chart */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                            <div className="flex items-start justify-between mb-6">
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">Business Overview</h3>
                                    <p className="text-sm text-gray-500 mt-1">Key metrics at a glance</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-lg">
                                        <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                                        <span className="text-xs font-medium text-gray-700">Active</span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div className="text-center p-4 bg-gray-50 rounded-xl">
                                    <p className="text-xs text-gray-600 mb-1">Total Items</p>
                                    <p className="text-2xl font-bold text-gray-900">{stats?.inventory_count || 0}</p>
                                </div>
                                <div className="text-center p-4 bg-gray-50 rounded-xl">
                                    <p className="text-xs text-gray-600 mb-1">Employees</p>
                                    <p className="text-2xl font-bold text-gray-900">{stats?.employees || 0}</p>
                                </div>
                                <div className="text-center p-4 bg-gray-50 rounded-xl">
                                    <p className="text-xs text-gray-600 mb-1">Low Stock</p>
                                    <p className="text-2xl font-bold text-orange-600">{stats?.low_stock_count || 0}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column - 1/3 width */}
                    <div className="space-y-6">
                        {/* Stats Card */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                            <h3 className="text-lg font-bold text-gray-900 mb-4">Performance</h3>

                            <div className="space-y-4">
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm text-gray-600">Inventory</span>
                                        <span className="text-sm font-bold text-gray-900">{stats?.inventory_count || 0}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-2">
                                        <div className="bg-blue-600 h-2 rounded-full" style={{ width: '68%' }}></div>
                                    </div>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm text-gray-600">Employees</span>
                                        <span className="text-sm font-bold text-gray-900">{stats?.employees || 0}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-2">
                                        <div className="bg-green-600 h-2 rounded-full" style={{ width: '23%' }}></div>
                                    </div>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm text-gray-600">Low Stock</span>
                                        <span className="text-sm font-bold text-gray-900">{stats?.low_stock_count || 0}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-2">
                                        <div className="bg-orange-600 h-2 rounded-full" style={{ width: '16%' }}></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Next Payroll */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                            <h3 className="text-lg font-bold text-gray-900 mb-4">Next Payroll</h3>
                            <div className="text-center py-6">
                                <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-3">
                                    <Icons.Calendar className="w-8 h-8 text-blue-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900 mb-1">{payday.daysLeft}</p>
                                <p className="text-sm text-gray-600">{payday.date}</p>
                            </div>
                            <button
                                onClick={() => navigate('/payroll')}
                                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors"
                            >
                                View Payroll
                            </button>
                        </div>

                        {/* Quick Links */}
                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl border border-blue-100 p-6">
                            <h4 className="text-sm font-bold text-gray-900 mb-2">Need Help?</h4>
                            <p className="text-xs text-gray-600 mb-4">View detailed business reports and analytics</p>
                            <button
                                onClick={() => navigate('/reports')}
                                className="w-full py-2 bg-white hover:bg-gray-50 text-blue-600 font-medium rounded-lg transition-colors text-sm shadow-sm"
                            >
                                View Reports
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
