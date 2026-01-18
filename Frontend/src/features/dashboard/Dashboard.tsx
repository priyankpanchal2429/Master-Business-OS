import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { getDashboardStats } from '../reports/reports.service';
import { User } from '../auth/auth.service';
import { useBankStatus } from '../../hooks/useBankStatus';
import { SkeletonDashboard } from './SkeletonDashboard';
import { useAuth } from '../auth/AuthContext';

interface DashboardStats {
    inventory_count: number;
    low_stock_count: number;
    employees: number;
}

// Custom specialized components for the new layout

// 1. Pill Filter Component
const FilterPill = ({ icon: Icon, label, active = false }: { icon: React.ElementType, label: string, active?: boolean }) => (
    <button className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-200 ${active ? 'bg-blue-500/20 border-blue-400/50 text-blue-400' : 'bg-[#1e2a3a]/80 border-white/10 text-slate-400 hover:bg-[#1e2a3a] hover:text-white'}`}>
        <Icon className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-wide">{label}</span>
    </button>
);

// 2. Tab Component (Vertical Left Line)
const VerticalTab = ({ label, active = false }: { label: string, active?: boolean }) => (
    <div className={`relative pl-4 py-3 cursor-pointer group transition-all duration-300 ${active ? 'opacity-100' : 'opacity-40 hover:opacity-70'}`}>
        {/* Active Line Indicator */}
        <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-r-full transition-all duration-300 ${active ? 'bg-gradient-to-b from-blue-400 to-purple-500' : 'bg-slate-700 group-hover:bg-slate-600'}`}></div>
        <span className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-300'}`}>{label}</span>
    </div>
);

interface AssetRowProps {
    icon: React.ElementType;
    name: string;
    sub: string;
    value: string;
    subValue: string;
    theme: string;
}

// 3. Asset Row Item
const AssetRow = ({ icon: Icon, name, sub, value, subValue, theme }: AssetRowProps) => (
    <div className="flex items-center justify-between p-4 bg-[#1a2332]/50 rounded-2xl border border-white/10 hover:bg-[#1a2332]/80 transition-colors group cursor-pointer">
        <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${theme === 'orange' ? 'bg-orange-500/20 text-orange-400' : theme === 'red' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                <Icon className="w-6 h-6" />
            </div>
            <div>
                <h4 className="text-white font-bold">{name}</h4>
                <p className="text-xs text-slate-400">{sub}</p>
            </div>
        </div>
        <div className="text-right">
            <h4 className="text-white font-bold">{value}</h4>
            <p className="text-xs text-slate-500 font-mono">{subValue}</p>
        </div>
    </div>
);


// 4. Bank Card Component
const BankCard = ({ user }: { user: User | null }) => (
    <div className="relative w-full aspect-[1.586] rounded-2xl overflow-hidden p-6 text-white shadow-2xl transition-transform hover:scale-[1.02] duration-300 group">
        {/* Background Gradients */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0f172a] to-slate-900 border border-white/10"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-pink-600/20 opacity-60"></div>
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-blue-500/30 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-purple-500/30 rounded-full blur-3xl"></div>

        {/* Glass Effect */}
        <div className="absolute inset-0 backdrop-blur-sm"></div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between h-full">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-xs text-slate-300 font-medium tracking-wider uppercase">Current Balance</p>
                    <h3 className="text-2xl font-bold mt-1 tracking-tight">$4,250,500.00</h3>
                </div>
                <div className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center bg-white/5 backdrop-blur-md">
                    <Icons.Wallet className="w-6 h-6 text-blue-300" />
                </div>
            </div>

            <div className="flex items-center gap-4 my-2">
                {/* Chip */}
                <div className="w-10 h-8 rounded bg-gradient-to-br from-yellow-200 to-yellow-500 shadow-sm border border-yellow-600/50 relative overflow-hidden">
                    <div className="absolute top-1/2 left-0 w-full h-[1px] bg-yellow-600/50"></div>
                    <div className="absolute top-0 left-1/2 h-full w-[1px] bg-yellow-600/50"></div>
                </div>
                <Icons.Wifi className="w-6 h-6 text-slate-400 rotate-90" />
            </div>

            <div>
                <p className="font-mono text-lg tracking-widest text-slate-300 mb-4">**** **** **** 8824</p>
                <div className="flex justify-between items-end">
                    <div>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-0.5">Card Holder</p>
                        <p className="font-bold text-sm tracking-wide uppercase">{user?.first_name || 'System Admin'}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-0.5">Expires</p>
                        <p className="font-bold text-sm tracking-wide">12/28</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
);

// 5. Info Card Component
const InfoCard = ({ title, value, sub, trend, trendUp, icon: Icon, color }: { title: string, value: string, sub: string, trend: string, trendUp: boolean, icon: React.ElementType, color: string }) => (
    <GlassCard className="p-5 flex flex-col justify-between group hover:bg-[#1a2332] transition-all">
        <div className="flex justify-between items-start mb-4">
            <div className={`p-3 rounded-xl ${color === 'blue' ? 'bg-blue-500/10 text-blue-400' : color === 'emerald' ? 'bg-emerald-500/10 text-emerald-400' : color === 'purple' ? 'bg-purple-500/10 text-purple-400' : 'bg-orange-500/10 text-orange-400'}`}>
                <Icon className="w-6 h-6" />
            </div>
            <div className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${trendUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                {trendUp ? <Icons.ArrowUpRight className="w-3 h-3" /> : <Icons.ArrowDownRight className="w-3 h-3" />}
                {trend}
            </div>
        </div>
        <div>
            <h3 className="text-3xl font-black text-white tracking-tight mb-1">{value}</h3>
            <p className="text-sm text-slate-400 font-medium">{title}</p>
            <p className="text-xs text-slate-500 mt-2">{sub}</p>
        </div>
    </GlassCard>
);


export const Dashboard: React.FC = () => {
    // State & Data Loading (Reused logic)
    const [stats, setStats] = React.useState<DashboardStats | null>(() => {
        try {
            const cached = localStorage.getItem('dashboard_stats');
            return cached ? JSON.parse(cached) : null;
        } catch { return null; }
    });
    const [loading, setLoading] = React.useState(!stats);
    const navigate = useNavigate();
    const { payday } = useBankStatus();
    const { user, logout } = useAuth();

    // Profile dropdown state
    const [showProfileDropdown, setShowProfileDropdown] = React.useState(false);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    const loadStats = React.useCallback(async () => {
        try {
            const data = await getDashboardStats();
            setStats(data);
            localStorage.setItem('dashboard_stats', JSON.stringify(data));
        } catch (err) { console.error('Failed to fetch dashboard stats', err); } finally { setLoading(false); }
    }, []);

    React.useEffect(() => { loadStats(); }, [loadStats]);

    // Close dropdown when clicking outside
    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowProfileDropdown(false);
            }
        };

        if (showProfileDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showProfileDropdown]);

    if (loading) return <SkeletonDashboard />;

    return (
        <div className="min-h-full space-y-8 font-['Inter'] text-slate-200">
            {/* 1. Header & Hero Section */}
            <div className="flex flex-col gap-8">
                {/* Header Line */}
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-500/10 border border-blue-400/20 rounded-full">
                            <Icons.Dashboard className="w-5 h-5 text-white" />
                        </div>
                        <span className="font-bold text-sm tracking-widest uppercase text-slate-400">Dashboard</span>
                    </div>

                    {/* Profile Dropdown */}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                            className="px-4 py-2 bg-[#1e2a3a]/60 rounded-full border border-white/10 flex items-center gap-2 hover:bg-[#1e2a3a] transition-colors"
                        >
                            <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center border border-blue-400/30">
                                <span className="text-blue-400 font-bold text-sm">
                                    {user?.first_name?.[0] || user?.email?.[0] || 'U'}
                                </span>
                            </div>
                            <span className="text-xs font-medium text-slate-300">
                                {user?.first_name || user?.email?.split('@')[0] || 'User'}
                            </span>
                            <Icons.ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showProfileDropdown ? 'rotate-180' : ''}`} />
                        </button>

                        {/* Dropdown Menu */}
                        {showProfileDropdown && (
                            <div className="absolute right-0 mt-2 w-64 bg-[#1a2332] rounded-2xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 z-50">
                                {/* Header: User Info */}
                                <div className="p-3 border-b border-white/5 bg-gradient-to-br from-blue-600/10 to-purple-600/10">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20 text-white font-bold text-sm">
                                            {user?.first_name?.[0] || user?.email?.[0] || 'U'}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-white font-bold truncate text-sm">
                                                {user?.first_name || 'System Admin'}
                                            </p>
                                            <p className="text-[10px] text-slate-400 truncate">{user?.email || 'admin@business-os.com'}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Menu Options */}
                                <div className="p-2 space-y-1">
                                    <button
                                        onClick={() => navigate('/settings')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-white/5 hover:text-white transition-all group"
                                    >
                                        <div className="p-2 rounded-lg bg-slate-800/50 text-slate-400 group-hover:bg-blue-500/20 group-hover:text-blue-400 transition-colors">
                                            <Icons.Users className="w-4 h-4" />
                                        </div>
                                        <div className="text-left">
                                            <span className="block text-sm font-medium">My Profile</span>
                                            <span className="block text-[10px] text-slate-500 group-hover:text-slate-400">Account details & preferences</span>
                                        </div>
                                    </button>

                                    <button
                                        onClick={() => navigate('/settings')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-white/5 hover:text-white transition-all group"
                                    >
                                        <div className="p-2 rounded-lg bg-slate-800/50 text-slate-400 group-hover:bg-blue-500/20 group-hover:text-blue-400 transition-colors">
                                            <Icons.Settings className="w-4 h-4" />
                                        </div>
                                        <div className="text-left">
                                            <span className="block text-sm font-medium">Settings</span>
                                            <span className="block text-[10px] text-slate-500 group-hover:text-slate-400">System configuration</span>
                                        </div>
                                    </button>

                                    <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-white/5 hover:text-white transition-all group">
                                        <div className="p-2 rounded-lg bg-slate-800/50 text-slate-400 group-hover:bg-blue-500/20 group-hover:text-blue-400 transition-colors">
                                            <Icons.Info className="w-4 h-4" />
                                        </div>
                                        <div className="text-left">
                                            <span className="block text-sm font-medium">Help & Support</span>
                                            <span className="block text-[10px] text-slate-500 group-hover:text-slate-400">FAQs and documentation</span>
                                        </div>
                                    </button>
                                </div>

                                {/* Divider */}
                                <div className="h-px bg-white/5 mx-4 my-1"></div>

                                {/* Footer: Sign Out */}
                                <div className="p-2">
                                    <button
                                        onClick={() => logout()}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all group"
                                    >
                                        <div className="p-2 rounded-lg bg-red-500/10 text-red-400 group-hover:bg-red-500/20 transition-colors">
                                            <Icons.LogOut className="w-4 h-4" />
                                        </div>
                                        <span className="text-sm font-bold">Sign Out</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Info Cards Grid (Replaces Big Metric) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <InfoCard
                        title="Inventory Value"
                        value={`₹${(stats?.inventory_count ? stats.inventory_count * 1250 : 48126).toLocaleString()}`}
                        sub="Total Stock Assets"
                        trend="12.5%"
                        trendUp={true}
                        icon={Icons.Inventory}
                        color="blue"
                    />
                    <InfoCard
                        title="Total Employees"
                        value={stats?.employees?.toString() || '12'}
                        sub="Active Workforce"
                        trend="2 New"
                        trendUp={true}
                        icon={Icons.Users}
                        color="purple"
                    />
                    <InfoCard
                        title="Low Stock Items"
                        value={stats?.low_stock_count?.toString() || '4'}
                        sub="Requires Attention"
                        trend="5 Items"
                        trendUp={false}
                        icon={Icons.Alert}
                        color="orange"
                    />
                    <InfoCard
                        title="Monthly Revenue"
                        value="₹24.5L"
                        sub="Current Month"
                        trend="8.2%"
                        trendUp={true}
                        icon={Icons.Money}
                        color="emerald"
                    />
                </div>

                {/* Quick Filters */}
                <div className="flex flex-wrap gap-3">
                    <span className="text-sm text-slate-500 items-center flex mr-2">Quick Access:</span>
                    <FilterPill icon={Icons.Inventory} label="Inventory" active />
                    <FilterPill icon={Icons.Payroll} label="Payroll" />
                    <FilterPill icon={Icons.Users} label="Employees" />
                    <FilterPill icon={Icons.Reports} label="Reports" />
                </div>
            </div>

            {/* 3. Main Split Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* LEFT PANEL: Quick Actions / Tabs (Width 8/12 - Changed from 7 to match spacing) */}
                <div className="lg:col-span-8">
                    {/* Tab Header */}
                    <div className="flex gap-1 mb-0 relative z-10">
                        <div className="px-6 py-3 bg-[#1a2332]/90 rounded-t-2xl border-t border-x border-white/10 text-white font-bold text-sm">
                            Quick Operations
                        </div>
                        <div className="px-6 py-3 bg-transparent text-slate-500 font-bold text-sm hover:text-slate-300 cursor-pointer">
                            Manage Data
                        </div>
                    </div>

                    {/* Panel Body */}
                    <GlassCard className="p-8 min-h-[500px] !rounded-tl-none !bg-[#0f1824]/90 backdrop-blur-xl !border-white/10">
                        <div className="grid grid-cols-12 gap-8 h-full">
                            {/* Inner Vertical Tabs */}
                            <div className="col-span-12 md:col-span-3 border-r border-white/5 pr-4 flex flex-col gap-6">
                                <div className="space-y-4">
                                    <VerticalTab label="Add Inventory" active />
                                    <VerticalTab label="New Invoice" />
                                    <VerticalTab label="Add Vendor" />
                                </div>
                                <div className="space-y-4 pt-8">
                                    <VerticalTab label="Hire Employee" />
                                    <VerticalTab label="Process Payroll" />
                                </div>
                            </div>

                            {/* Inner Content Area */}
                            <div className="col-span-12 md:col-span-9 pl-0 md:pl-4">
                                <div className="bg-[#0a0f1a]/50 rounded-2xl p-6 border border-white/10 h-full flex flex-col justify-center items-center text-center space-y-4">
                                    <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center text-blue-400 mb-2">
                                        <Icons.Plus className="w-8 h-8" />
                                    </div>
                                    <h3 className="text-xl font-bold text-white">Select Action</h3>
                                    <p className="text-slate-400 max-w-sm">
                                        Choose an operation from the left menu to start a new task.
                                    </p>
                                    <button className="mt-4 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-colors shadow-lg shadow-blue-600/20">
                                        Open Wizard
                                    </button>
                                </div>
                            </div>
                        </div>
                    </GlassCard>
                </div>

                {/* RIGHT PANEL: Stats / Assets (Width 4/12) */}
                <div className="lg:col-span-4 flex flex-col gap-6">

                    {/* NEW: Bank Card */}
                    <BankCard user={user} />

                    {/* Recent Alerts Header */}
                    <div className="flex gap-2">
                        <div className="px-6 py-3 bg-[#1a2332]/90 rounded-2xl border border-white/10 text-white font-bold text-sm w-full text-center">
                            Recent Alerts
                        </div>
                    </div>

                    {/* Assets List Card */}
                    <GlassCard className="flex-1 p-6 !bg-[#0f1824]/90 backdrop-blur-xl !border-white/10">
                        <div className="space-y-4">
                            <AssetRow
                                icon={Icons.Alert}
                                name="Low Stock"
                                sub="Inventory Warning"
                                value="High Priority"
                                subValue="Action Needed"
                                theme="red"
                            />
                            <AssetRow
                                icon={Icons.Users}
                                name="Staff"
                                sub="Attendance"
                                value="98%"
                                subValue="On Time"
                                theme="orange"
                            />
                            <AssetRow
                                icon={Icons.Payroll}
                                name="Payroll"
                                sub="Next Cycle"
                                value={payday.daysLeft}
                                subValue={payday.date}
                                theme="yellow"
                            />
                        </div>
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};
