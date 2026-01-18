import React from 'react';
import { Icons } from '../../components/Icons';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../../components/ui/GlassCard';
import { getDashboardStats } from '../reports/reports.service';
import { useBankStatus } from '../../hooks/useBankStatus';
import { SkeletonDashboard } from './SkeletonDashboard';

interface DashboardStats {
    inventory_count: number;
    low_stock_count: number;
    employees: number;
}

// Custom specialized components for the new layout

// 1. Pill Filter Component
const FilterPill = ({ icon: Icon, label, onClick }: { icon: React.ElementType, label: string, onClick?: () => void }) => (
    <button
        onClick={onClick}
        className="flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-200 bg-slate-800/50 border-white/5 text-slate-400 hover:bg-blue-600/20 hover:border-blue-500/50 hover:text-blue-400"
    >
        <Icon className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-wide">{label}</span>
    </button>
);

// 2. Tab Component (Vertical Left Line)
const VerticalTab = ({ label, active = false, onClick }: { label: string, active?: boolean, onClick?: () => void }) => (
    <div
        onClick={onClick}
        className={`relative pl-4 py-3 cursor-pointer group transition-all duration-300 ${active ? 'opacity-100' : 'opacity-40 hover:opacity-70'}`}
    >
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
    <div className="flex items-center justify-between p-4 bg-slate-800/30 rounded-2xl border border-white/5 hover:bg-slate-800/50 transition-colors group cursor-pointer">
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


export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    // State & Data Loading (Reused logic)
    const [stats, setStats] = React.useState<DashboardStats | null>(() => {
        try {
            const cached = localStorage.getItem('dashboard_stats');
            return cached ? JSON.parse(cached) : null;
        } catch { return null; }
    });
    const [loading, setLoading] = React.useState(!stats);
    const { payday } = useBankStatus();
    const [activeOp, setActiveOp] = React.useState('inventory');

    const loadStats = React.useCallback(async () => {
        try {
            const data = await getDashboardStats();
            setStats(data);
            localStorage.setItem('dashboard_stats', JSON.stringify(data));
        } catch (err) { console.error('Failed to fetch dashboard stats', err); } finally { setLoading(false); }
    }, []);

    React.useEffect(() => { loadStats(); }, [loadStats]);

    if (loading) return <SkeletonDashboard />;

    // Dynamic Content Config
    const opContent = {
        inventory: {
            title: 'Add Inventory',
            desc: 'Register new stock items, update quantities, or manage SKU details.',
            icon: Icons.Box, // Using Box as generic inventory icon if available, else standard Inventory
            action: 'Launch Inventory Wizard',
            route: '/inventory'
        },
        invoice: {
            title: 'New Invoice',
            desc: 'Create a professional tax invoice for customers and print instantly.',
            icon: Icons.FileText,
            action: 'Create Bill',
            route: '/inventory' // Assuming invoicing happens there for now
        },
        vendor: {
            title: 'Register Vendor',
            desc: 'Onboard a new supplier or distributor to track purchases.',
            icon: Icons.List,
            action: 'Add Vendor',
            route: '/vendors'
        },
        employee: {
            title: 'Hire Employee',
            desc: 'Add a new staff member to the payroll system and assign shifts.',
            icon: Icons.UserPlus,
            action: 'Onboard Staff',
            route: '/employees'
        },
        payroll: {
            title: 'Process Payroll',
            desc: 'Calculate monthly salaries, deductions, and generate payslips.',
            icon: Icons.DollarSign,
            action: 'Run Payroll',
            route: '/payroll'
        }
    };

    const currentOp = opContent[activeOp as keyof typeof opContent];
    const OpIcon = currentOp.icon || Icons.Plus;

    return (
        <div className="min-h-full space-y-8 font-['Inter'] text-slate-200">
            {/* 1. Header & Hero Section */}
            <div className="flex flex-col gap-8">
                {/* Header Line */}
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-white/10 rounded-full">
                            <Icons.Dashboard className="w-5 h-5 text-white" />
                        </div>
                        <span className="font-bold text-sm tracking-widest uppercase text-slate-400">Dashboard</span>
                    </div>
                    {/* User Pill (Mock) */}
                    <div className="px-4 py-2 bg-slate-800/50 rounded-full border border-white/5 flex items-center gap-2">
                        <Icons.Users className="w-4 h-4 text-slate-400" />
                        <span className="text-xs font-mono text-slate-400">sys_admin...verified</span>
                    </div>
                </div>

                {/* Big Metric + Pills */}
                <div>
                    <div className="flex flex-col md:flex-row md:items-end gap-6 mb-6">
                        <div>
                            <h1 className="text-7xl font-black text-white tracking-tighter drop-shadow-2xl">
                                {stats?.inventory_count ? stats.inventory_count * 1250 : '48,126'}<span className="text-3xl text-slate-400 opacity-50">.00</span>
                            </h1>
                        </div>
                        <div className="flex gap-4 mb-3">
                            <div className="px-4 py-2 bg-slate-700/30 rounded-lg border border-white/5">
                                <span className="text-xs text-slate-400 block">Total Items</span>
                                <span className="text-sm font-bold text-white">{stats?.inventory_count || 14}</span>
                            </div>
                            <div className="px-4 py-2 bg-slate-700/30 rounded-lg border border-white/5">
                                <span className="text-xs text-slate-400 block">Low Stock</span>
                                <span className="text-sm font-bold text-white">{stats?.low_stock_count || 14542}</span>
                            </div>
                        </div>
                    </div>

                    {/* Active Networks (Filters) - Wired Up */}
                    <div className="flex flex-wrap gap-3">
                        <span className="text-sm text-slate-500 items-center flex mr-2">Quick Access:</span>
                        <FilterPill icon={Icons.Inventory} label="Inventory" onClick={() => navigate('/inventory')} />
                        <FilterPill icon={Icons.Payroll} label="Payroll" onClick={() => navigate('/payroll')} />
                        <FilterPill icon={Icons.Users} label="Employees" onClick={() => navigate('/employees')} />
                        <FilterPill icon={Icons.Reports} label="Reports" onClick={() => navigate('/reports')} />
                    </div>
                </div>
            </div>

            {/* 2. Main Split Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* LEFT PANEL: Quick Actions / Tabs (Width 7/12) */}
                <div className="lg:col-span-8">
                    {/* Tab Header */}
                    <div className="flex gap-1 mb-0 relative z-10">
                        <div className="px-6 py-3 bg-slate-800/80 rounded-t-2xl border-t border-x border-white/5 text-white font-bold text-sm">
                            Quick Operations
                        </div>
                        <div className="px-6 py-3 bg-transparent text-slate-500 font-bold text-sm hover:text-slate-300 cursor-pointer">
                            Manage Data
                        </div>
                    </div>

                    {/* Panel Body */}
                    <GlassCard className="p-8 min-h-[500px] !rounded-tl-none !bg-[#151e32]/80 !border-white/5">
                        <div className="grid grid-cols-12 gap-8 h-full">
                            {/* Inner Vertical Tabs - Interactive */}
                            <div className="col-span-12 md:col-span-3 border-r border-white/5 pr-4 flex flex-col gap-6">
                                <div className="space-y-4">
                                    <VerticalTab label="Add Inventory" active={activeOp === 'inventory'} onClick={() => setActiveOp('inventory')} />
                                    <VerticalTab label="New Invoice" active={activeOp === 'invoice'} onClick={() => setActiveOp('invoice')} />
                                    <VerticalTab label="Add Vendor" active={activeOp === 'vendor'} onClick={() => setActiveOp('vendor')} />
                                </div>
                                <div className="space-y-4 pt-8">
                                    <VerticalTab label="Hire Employee" active={activeOp === 'employee'} onClick={() => setActiveOp('employee')} />
                                    <VerticalTab label="Process Payroll" active={activeOp === 'payroll'} onClick={() => setActiveOp('payroll')} />
                                </div>
                            </div>

                            {/* Inner Content Area - Dynamic */}
                            <div className="col-span-12 md:col-span-9 pl-0 md:pl-4">
                                <div className="bg-slate-900/50 rounded-2xl p-8 border border-white/5 h-full flex flex-col justify-center items-center text-center space-y-6 animate-in fade-in zoom-in-95 duration-300 key={activeOp}">
                                    <div className="w-24 h-24 bg-blue-600/10 rounded-full flex items-center justify-center text-blue-400 mb-2 border border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.1)]">
                                        <OpIcon className="w-10 h-10" />
                                    </div>
                                    <div className="space-y-2 max-w-md">
                                        <h3 className="text-2xl font-black text-white">{currentOp.title}</h3>
                                        <p className="text-slate-400 text-sm leading-relaxed">
                                            {currentOp.desc}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => navigate(currentOp.route)}
                                        className="mt-4 px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 hover:scale-105"
                                    >
                                        <Icons.Zap className="w-4 h-4" />
                                        {currentOp.action}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </GlassCard>
                </div>

                {/* RIGHT PANEL: Stats / Assets (Width 5/12) */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                    {/* Small Header Pills for Right Panel */}
                    <div className="flex gap-2">
                        <div className="px-6 py-3 bg-slate-800/80 rounded-2xl border border-white/5 text-white font-bold text-sm w-full text-center">
                            Recent Alerts
                        </div>
                        <div className="px-6 py-3 bg-transparent text-slate-500 font-bold text-sm w-full text-center">
                            History
                        </div>
                    </div>

                    {/* Assets List Card */}
                    <GlassCard className="flex-1 p-6 !bg-[#151e32]/80 !border-white/5">
                        <div className="flex justify-between items-center mb-6">
                            <span className="text-3xl font-bold text-white">{stats?.low_stock_count || 14} <span className="text-sm font-normal text-slate-400">Alerts</span></span>
                            <span className="text-xs text-slate-500">Updated Now</span>
                        </div>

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

                        {/* Special Card at Bottom - Updated Theme */}
                        <div className="mt-6 p-4 rounded-2xl bg-gradient-to-br from-indigo-900/40 to-slate-900/40 border border-white/10 relative overflow-hidden group">
                            <div className="absolute inset-0 bg-blue-500/5 group-hover:bg-blue-500/10 transition-colors"></div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-1.5 bg-green-500/20 rounded-lg">
                                        <Icons.Check className="w-4 h-4 text-green-400" />
                                    </div>
                                    <h4 className="font-bold text-white text-lg">System Health</h4>
                                </div>
                                <div className="flex justify-between items-end mt-2">
                                    <span className="text-slate-400 text-sm">All Systems Operational</span>
                                    <span className="text-emerald-400 font-mono text-xl font-bold">100%</span>
                                </div>
                            </div>
                        </div>
                    </GlassCard>
                </div>

            </div>
        </div>
    );
};
