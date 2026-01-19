import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../auth/AuthContext';
import { getDashboardStats } from '../payroll/payroll.service';
import { useCountUp } from '../../hooks/useCountUp';

export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    // Profile dropdown state
    const [showProfileDropdown, setShowProfileDropdown] = React.useState(false);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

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

    // Dynamic Greeting & Quotes
    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 18) return 'Good Afternoon';
        return 'Good Evening';
    };

    const getDailyQuote = () => {
        const quotes = [
            "Success is not final, failure is not fatal: It is the courage to continue that counts.",
            "The only way to do great work is to love what you do.",
            "Believe you can and you're halfway there.",
            "Your limitation—it's only your imagination.",
            "Push yourself, because no one else is going to do it for you.",
            "Great things never come from comfort zones.",
            "Dream it. Wish it. Do it.",
            "Success doesn’t just find you. You have to go out and get it.",
            "The harder you work for something, the greater you’ll feel when you achieve it.",
            "Dream bigger. Do bigger."
        ];
        // Use day of year to rotate quotes daily
        const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
        return quotes[dayOfYear % quotes.length];
    };

    // Dashboard Data State
    const [payrollCost, setPayrollCost] = React.useState<number>(0);
    const [bonusAmount, setBonusAmount] = React.useState<number>(0);
    const [attendanceStats, setAttendanceStats] = React.useState({
        present: 0,
        absent: 0,
        total: 0
    });
    const [isLoading, setIsLoading] = React.useState(true);

    // Animated Values
    const animatedCost = useCountUp(payrollCost);
    const animatedBonus = useCountUp(bonusAmount);
    const animatedPresent = useCountUp(attendanceStats.present);
    const animatedAbsent = useCountUp(attendanceStats.absent);

    // Fetch Stats
    React.useEffect(() => {
        const fetchStats = async () => {
            try {
                const response = await getDashboardStats();
                if (response && response.data) {
                    const { estCost, attendance, bonusAmount } = response.data;
                    setPayrollCost(estCost || 0);
                    setBonusAmount(bonusAmount || 0);
                    setAttendanceStats(attendance || { present: 0, absent: 0, total: 0 });
                }
            } catch (error) {
                console.error("Failed to fetch dashboard stats", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchStats();
    }, []);

    const AnimatedNumberSkeleton = ({ value }: { value: string | number }) => {
        if (isLoading) return <div className="h-10 w-32 bg-slate-700/50 rounded animate-pulse"></div>;
        return <h3 className="text-4xl font-black text-white tracking-tight">{value}</h3>;
    };

    // For smaller text
    const AnimatedSubNumber = ({ value }: { value: string | number }) => {
        if (isLoading) return <div className="h-8 w-8 bg-slate-700/50 rounded animate-pulse"></div>;
        return <span className="text-2xl font-bold text-white">{value}</span>;
    };


    return (
        <div className="min-h-full space-y-8 font-['Inter'] text-slate-200">
            {/* 1. Header & Hero Section */}
            <div className="flex flex-col gap-8">
                <PageHeader
                    title={getGreeting()}
                    subtitle={`"${getDailyQuote()}"`}
                    date={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    actions={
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
                    }
                />

                {/* 2. Info Cards Grid (Replaces Big Metric) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                    {/* Est. Payroll Cost Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-emerald-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Est. Cost</p>
                                <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                                    Current Period
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-4">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-2xl font-light text-emerald-500">₹</span>
                                    <AnimatedNumberSkeleton value={animatedCost.toLocaleString()} />
                                </div>
                                <p className="text-sm text-emerald-400 font-semibold mt-4">
                                    Base Salary Earnings
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Icons.Rupee className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Employee Attendance Summary Card - NEW */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-orange-500/30 flex flex-col justify-between h-52">
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-orange-500/10 rounded-full blur-2xl group-hover:bg-orange-500/20 transition-all"></div>

                        <div className="relative z-10">
                            <div className="flex justify-between items-start mb-4">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Attendance</p>
                                <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs font-bold border border-orange-500/20">
                                    Today
                                </span>
                            </div>

                            <div className="flex items-center gap-8 mt-2">
                                {/* Present Count */}
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Icons.Check className="w-4 h-4 text-emerald-400" />
                                        <span className="text-sm text-slate-400">Present</span>
                                    </div>
                                    <AnimatedSubNumber value={animatedPresent} />
                                </div>

                                <div className="w-px h-10 bg-white/10"></div>

                                {/* Absent Count */}
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Icons.X className="w-4 h-4 text-red-400" />
                                        <span className="text-sm text-slate-400">Absent</span>
                                    </div>
                                    <AnimatedSubNumber value={animatedAbsent} />
                                </div>
                            </div>
                        </div>

                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/20">
                            <Icons.Users className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Custom Payday Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-blue-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Next Payday</p>
                                <span className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-bold border border-blue-500/20">
                                    Upcoming
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-3">
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-5xl font-black text-white tracking-tight">
                                        {(() => {
                                            const now = new Date();
                                            // Last day of current month
                                            const payday = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                                            const diff = Math.ceil((payday.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                                            return diff;
                                        })()}
                                    </h3>
                                    <span className="text-xl text-slate-500 font-bold">Days Left</span>
                                </div>
                                <p className="text-sm text-blue-400 font-semibold mt-4">
                                    {(() => {
                                        const now = new Date();
                                        // Last day of current month
                                        const payday = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                                        const day = payday.toLocaleDateString('en-GB', { day: '2-digit' });
                                        const month = payday.toLocaleDateString('en-GB', { month: 'short' });
                                        const year = payday.toLocaleDateString('en-GB', { year: '2-digit' });
                                        const weekday = payday.toLocaleDateString('en-GB', { weekday: 'short' });
                                        return `${day} ${month} ${year} (${weekday})`;
                                    })()}
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            <Icons.Calendar className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Bonus Program Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-purple-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl group-hover:bg-purple-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Bonus Program</p>
                                <span className="px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-xs font-bold border border-purple-500/20">
                                    This Period
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-4">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-2xl font-light text-purple-500">₹</span>
                                    <AnimatedNumberSkeleton value={animatedBonus.toLocaleString()} />
                                </div>
                                <p className="text-sm text-purple-400 font-semibold mt-4">
                                    Attendance Bonus
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                            <Icons.Wallet className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Next Holiday Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-amber-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Public Holiday</p>
                                <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-bold border border-amber-500/20">
                                    Upcoming
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-3">
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-4xl font-black text-white tracking-tight">
                                        {(() => {
                                            const holidays = [
                                                { date: '2026-01-26', name: 'Republic Day' },
                                                { date: '2026-03-04', name: 'Holi' },
                                                { date: '2026-04-03', name: 'Good Friday' },
                                                { date: '2026-04-14', name: 'Ambedkar Jayanti' },
                                                { date: '2026-08-15', name: 'Independence Day' },
                                                { date: '2026-10-02', name: 'Gandhi Jayanti' },
                                                { date: '2026-11-08', name: 'Diwali' },
                                                { date: '2026-12-25', name: 'Christmas' }
                                            ];
                                            const today = new Date();
                                            today.setHours(0, 0, 0, 0);
                                            const nextHoliday = holidays.find(h => new Date(h.date) >= today) || holidays[0];
                                            const d = new Date(nextHoliday.date);
                                            // Check if next holiday is TODAY or TOMORROW for specific formatting
                                            return `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                                        })()}
                                    </h3>
                                    <span className="text-sm text-slate-400 font-medium">
                                        {(() => {
                                            const holidays = [
                                                { date: '2026-01-26', name: 'Republic Day' },
                                                { date: '2026-03-04', name: 'Holi' },
                                                { date: '2026-04-03', name: 'Good Friday' },
                                                { date: '2026-04-14', name: 'Ambedkar Jayanti' },
                                                { date: '2026-08-15', name: 'Independence Day' },
                                                { date: '2026-10-02', name: 'Gandhi Jayanti' },
                                                { date: '2026-11-08', name: 'Diwali' },
                                                { date: '2026-12-25', name: 'Christmas' }
                                            ];
                                            const today = new Date();
                                            today.setHours(0, 0, 0, 0);
                                            const nextHoliday = holidays.find(h => new Date(h.date) >= today) || holidays[0];
                                            const d = new Date(nextHoliday.date);
                                            return d.toLocaleDateString('en-GB', { weekday: 'short' });
                                        })()}
                                    </span>
                                </div>
                                <p className="text-sm text-amber-400 font-semibold mt-4">
                                    {(() => {
                                        const holidays = [
                                            { date: '2026-01-26', name: 'Republic Day' },
                                            { date: '2026-03-04', name: 'Holi' },
                                            { date: '2026-04-03', name: 'Good Friday' },
                                            { date: '2026-04-14', name: 'Ambedkar Jayanti' },
                                            { date: '2026-08-15', name: 'Independence Day' },
                                            { date: '2026-10-02', name: 'Gandhi Jayanti' },
                                            { date: '2026-11-08', name: 'Diwali' },
                                            { date: '2026-12-25', name: 'Christmas' }
                                        ];
                                        const today = new Date();
                                        today.setHours(0, 0, 0, 0);
                                        const nextHoliday = holidays.find(h => new Date(h.date) >= today) || holidays[0];
                                        return nextHoliday.name;
                                    })()}
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            <Icons.Calendar className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Bank Status Card - Kept as requested by "existing design" rule but layout allows 6 cards wrapping */}
                    {/* Actually, User said "Employee Attendance Section... Add a new section". I added it into the grid. */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-cyan-500/30 flex flex-col justify-between h-52 col-span-1">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl group-hover:bg-cyan-500/20 transition-all"></div>

                        <div className="relative z-10 space-y-4">
                            {/* Header */}
                            <div>
                                <h3 className="text-lg font-bold text-white">Bank Status</h3>
                                <p className="text-cyan-400 font-medium text-sm">Bank of Baroda Madhi</p>
                            </div>

                            {/* Today */}
                            <div className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/10">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase">
                                        TODAY
                                    </span>
                                    {/* Simple Logic: Check if Sunday or Work Hours */}
                                    {(() => {
                                        const now = new Date();
                                        const isSun = now.getDay() === 0;
                                        const hour = now.getHours();
                                        const isOpen = !isSun && hour >= 10 && hour < 16;
                                        return (
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isOpen ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                                                {isOpen ? 'Open' : 'Closed'}
                                            </span>
                                        );
                                    })()}
                                </div>
                                <p className="text-sm font-semibold text-white">
                                    {(() => {
                                        const now = new Date();
                                        const isSun = now.getDay() === 0;
                                        const hour = now.getHours();
                                        if (isSun) return 'Closed (Sunday)';
                                        if (hour < 10) return '10:00 AM Opens';
                                        if (hour >= 16) return 'Closed';
                                        return '10:00 AM - 04:00 PM';
                                    })()}
                                </p>
                            </div>
                        </div>

                        {/* Footer Location */}
                        <div className="absolute bottom-6 right-6 p-2 rounded-xl text-xs text-slate-500">
                            IFSC: BARB0MADHIX
                        </div>
                    </GlassCard>

                </div>

            </div>

            {/* 3. Detailed Attendance Section */}
            <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Icons.Users className="w-5 h-5 text-orange-400" /> Today's Attendance
                    </h3>
                    <div className="flex gap-4 text-sm font-medium text-slate-400">
                        <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Present: {attendanceStats.present}
                        </span>
                        <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-slate-600"></span> Absent: {attendanceStats.absent}
                        </span>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-white/5 text-slate-400 text-xs uppercase tracking-wider border-b border-white/5">
                                <th className="p-4 font-semibold">Employee</th>
                                <th className="p-4 font-semibold">Status</th>
                                <th className="p-4 font-semibold text-right">Shift Time</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                            {(attendanceStats as any).details?.length > 0 ? (
                                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                                (attendanceStats as any).details.map((emp: any) => (
                                    <tr key={emp.id} className="group hover:bg-white/5 transition-colors">
                                        <td className="p-4">
                                            <div className="font-bold text-white">{emp.name}</div>
                                            <div className="text-xs text-slate-500">{emp.role}</div>
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-md text-xs font-bold border ${emp.status === 'Present'
                                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                                : 'bg-slate-700/30 text-slate-400 border-slate-600/30'
                                                }`}>
                                                {emp.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right text-slate-300 font-mono">
                                            {emp.status === 'Present' ? (
                                                <span className="flex items-center justify-end gap-2">
                                                    <span className="text-emerald-400">{emp.punchIn}</span>
                                                    <span className="text-slate-600">→</span>
                                                    <span className="text-slate-400">{emp.punchOut || '...'}</span>
                                                </span>
                                            ) : (
                                                <span className="text-slate-600">—</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={3} className="p-8 text-center text-slate-500">
                                        No attendance data available for today yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </GlassCard>

        </div>
    );
};
