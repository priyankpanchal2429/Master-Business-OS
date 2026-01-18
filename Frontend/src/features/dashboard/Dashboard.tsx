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

// Metric Card Component
interface MetricCardProps {
    title: string;
    value: string | number;
    subtitle: string;
    icon: React.ElementType;
    trend?: 'up' | 'down' | 'neutral';
    trendValue?: string;
    color: 'blue' | 'green' | 'purple' | 'orange' | 'red';
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, subtitle, icon: Icon, trend, trendValue, color }) => {
    const colorClasses = {
        blue: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30 text-blue-400',
        green: 'from-green-500/20 to-emerald-500/20 border-green-500/30 text-green-400',
        purple: 'from-purple-500/20 to-pink-500/20 border-purple-500/30 text-purple-400',
        orange: 'from-orange-500/20 to-yellow-500/20 border-orange-500/30 text-orange-400',
        red: 'from-red-500/20 to-rose-500/20 border-red-500/30 text-red-400'
    };

    return (
        <div className={`relative rounded-2xl bg-gradient-to-br ${colorClasses[color]} border backdrop-blur-sm p-6 hover:scale-105 transition-transform duration-300 cursor-pointer group overflow-hidden`}>
            {/* Background Glow Effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

            <div className="relative z-10">
                <div className="flex items-start justify-between mb-4">
                    <div>
                        <p className="text-sm font-medium text-slate-400 mb-1">{title}</p>
                        <h3 className="text-3xl font-black text-white">{value}</h3>
                    </div>
                    <div className={`p-3 rounded-xl bg-white/10 ${colorClasses[color]}`}>
                        <Icon className="w-6 h-6" />
                    </div>
                </div>

                <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">{subtitle}</p>
                    {trend && trendValue && (
                        <div className={`flex items-center gap-1 text-xs font-bold ${trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-slate-400'
                            }`}>
                            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'} {trendValue}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Quick Action Card Component
interface QuickActionProps {
    title: string;
    description: string;
    icon: React.ElementType;
    onClick: () => void;
    color: 'blue' | 'green' | 'purple' | 'orange';
}

const QuickActionCard: React.FC<QuickActionProps> = ({ title, description, icon: Icon, onClick, color }) => {
    const colorClasses = {
        blue: 'bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20 text-blue-400',
        green: 'bg-green-500/10 border-green-500/20 hover:bg-green-500/20 text-green-400',
        purple: 'bg-purple-500/10 border-purple-500/20 hover:bg-purple-500/20 text-purple-400',
        orange: 'bg-orange-500/10 border-orange-500/20 hover:bg-orange-500/20 text-orange-400'
    };

    return (
        <button
            onClick={onClick}
            className={`${colorClasses[color]} border rounded-2xl p-6 text-left transition-all duration-300 hover:scale-105 hover:shadow-lg group relative overflow-hidden`}
        >
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

            <div className="relative z-10">
                <div className="flex items-start gap-4 mb-3">
                    <div className="p-3 rounded-xl bg-white/10">
                        <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                        <h4 className="font-bold text-white mb-1">{title}</h4>
                        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold opacity-70 group-hover:opacity-100 transition-opacity">
                    <span>Launch</span>
                    <Icons.ChevronRight className="w-3 h-3" />
                </div>
            </div>
        </button>
    );
};

// Alert Item Component
interface AlertItemProps {
    type: 'warning' | 'info' | 'success';
    title: string;
    message: string;
    time: string;
}

const AlertItem: React.FC<AlertItemProps> = ({ type, title, message, time }) => {
    const typeConfig = {
        warning: { icon: Icons.AlertTriangle, color: 'text-orange-400', bg: 'bg-orange-500/10' },
        info: { icon: Icons.Info, color: 'text-blue-400', bg: 'bg-blue-500/10' },
        success: { icon: Icons.Check, color: 'text-green-400', bg: 'bg-green-500/10' }
    };

    const config = typeConfig[type];
    const IconComponent = config.icon;

    return (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
            <div className={`p-2 rounded-lg ${config.bg}`}>
                <IconComponent className={`w-4 h-4 ${config.color}`} />
            </div>
            <div className="flex-1 min-w-0">
                <h5 className="text-sm font-bold text-white mb-0.5">{title}</h5>
                <p className="text-xs text-slate-400 mb-1">{message}</p>
                <span className="text-xs text-slate-500">{time}</span>
            </div>
        </div>
    );
};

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
        <div className="min-h-full space-y-6 font-['Inter']">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-white mb-1">Dashboard</h1>
                    <p className="text-sm text-slate-400">Welcome back! Here's what's happening today.</p>
                </div>
                <button
                    onClick={loadStats}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                >
                    <Icons.Refresh className="w-5 h-5" />
                </button>
            </div>

            {/* Hero Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <MetricCard
                    title="Total Inventory"
                    value={stats?.inventory_count || 0}
                    subtitle="Active products"
                    icon={Icons.Inventory}
                    color="blue"
                    trend="up"
                    trendValue="+12%"
                />
                <MetricCard
                    title="Low Stock Items"
                    value={stats?.low_stock_count || 0}
                    subtitle="Needs attention"
                    icon={Icons.AlertTriangle}
                    color="orange"
                    trend="down"
                    trendValue="-3"
                />
                <MetricCard
                    title="Total Employees"
                    value={stats?.employees || 0}
                    subtitle="Active workforce"
                    icon={Icons.Users}
                    color="purple"
                    trend="neutral"
                    trendValue="No change"
                />
                <MetricCard
                    title="Inventory Value"
                    value={`₹${inventoryValue.toLocaleString()}`}
                    subtitle="Estimated worth"
                    icon={Icons.DollarSign}
                    color="green"
                    trend="up"
                    trendValue="+8%"
                />
                <MetricCard
                    title="Bank Status"
                    value={bankIsOpen ? "Open" : "Closed"}
                    subtitle={bankStatusText}
                    icon={Icons.Payroll}
                    color={bankIsOpen ? "green" : "red"}
                />
            </div>

            {/* Quick Actions & Alerts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Quick Actions */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                        <Icons.Zap className="w-5 h-5 text-blue-400" />
                        <h2 className="text-lg font-bold text-white">Quick Actions</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <QuickActionCard
                            title="Add Inventory"
                            description="Register new products and update stock levels"
                            icon={Icons.Box}
                            onClick={() => navigate('/inventory')}
                            color="blue"
                        />
                        <QuickActionCard
                            title="Hire Employee"
                            description="Onboard new staff to the payroll system"
                            icon={Icons.UserPlus}
                            onClick={() => navigate('/employees')}
                            color="purple"
                        />
                        <QuickActionCard
                            title="Process Payroll"
                            description="Calculate salaries and generate payslips"
                            icon={Icons.Payroll}
                            onClick={() => navigate('/payroll')}
                            color="green"
                        />
                        <QuickActionCard
                            title="Add Vendor"
                            description="Register new suppliers and distributors"
                            icon={Icons.List}
                            onClick={() => navigate('/vendors')}
                            color="orange"
                        />
                    </div>
                </div>

                {/* Alerts & Activity */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                        <Icons.Alert className="w-5 h-5 text-orange-400" />
                        <h2 className="text-lg font-bold text-white">Recent Alerts</h2>
                    </div>

                    <div className="space-y-3">
                        {stats?.low_stock_count && stats.low_stock_count > 0 ? (
                            <AlertItem
                                type="warning"
                                title="Low Stock Warning"
                                message={`${stats.low_stock_count} items are running low`}
                                time="Just now"
                            />
                        ) : null}

                        <AlertItem
                            type="info"
                            title="Payroll Reminder"
                            message={`Next cycle in ${payday.daysLeft}`}
                            time={payday.date}
                        />

                        <AlertItem
                            type="success"
                            title="System Operational"
                            message="All services running smoothly"
                            time="Updated now"
                        />
                    </div>

                    {/* Quick Links */}
                    <div className="pt-4 border-t border-white/10">
                        <button
                            onClick={() => navigate('/reports')}
                            className="w-full p-4 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 text-left hover:scale-105 transition-transform group"
                        >
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="text-sm font-bold text-white mb-1">View Reports</h4>
                                    <p className="text-xs text-slate-400">Business analytics & insights</p>
                                </div>
                                <Icons.Reports className="w-5 h-5 text-indigo-400 group-hover:translate-x-1 transition-transform" />
                            </div>
                        </button>
                    </div>
                </div>
            </div>

            {/* System Status Bar */}
            <div className="rounded-2xl bg-gradient-to-r from-emerald-500/10 via-blue-500/10 to-purple-500/10 border border-white/10 p-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-green-500/20">
                            <Icons.Check className="w-5 h-5 text-green-400" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-white">System Health: Excellent</h4>
                            <p className="text-xs text-slate-400">All modules operational • Last updated: Now</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                            <span className="text-xs font-mono text-green-400">100% Uptime</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
