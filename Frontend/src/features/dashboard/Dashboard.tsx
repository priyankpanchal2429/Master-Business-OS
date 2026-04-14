import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { useAuth } from '../auth/AuthContext';
import { getDashboardStats } from '../payroll/payroll.service';
// useCountUp removed
import { INDIAN_HOLIDAYS } from '../payroll/holiday-utils';


// ... (rest of imports)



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
    const [totalSalary, setTotalSalary] = React.useState<number>(0);
    const [totalBonus, setTotalBonus] = React.useState<number>(0);
    const [attendanceStats, setAttendanceStats] = React.useState({
        present: 0,
        absent: 0,
        total: 0,
        details: [] as any[]
    });

    // Animated Values removed


    // Calendar State
    const [calendarDate, setCalendarDate] = React.useState(new Date());

    const nextMonth = () => {
        setCalendarDate(prev => {
            const next = new Date(prev);
            next.setMonth(prev.getMonth() + 1);
            return next;
        });
    };

    const prevMonth = () => {
        setCalendarDate(prev => {
            const prevD = new Date(prev);
            prevD.setMonth(prev.getMonth() - 1);
            return prevD;
        });
    };

    // Fetch Stats - Only update if value changes
    React.useEffect(() => {
        const fetchStats = async () => {
            try {
                const response = await getDashboardStats();
                if (response && response.data) {
                    const { attendance, needToPay, totalBonus: newTotalBonus } = response.data;
                    // User Request: "Total Salary" card should show "Need to pay" amount
                    setTotalSalary(prev => prev !== needToPay ? (needToPay || 0) : prev);
                    setTotalBonus(prev => prev !== newTotalBonus ? (newTotalBonus || 0) : prev);
                    // Only update attendance if data has actually changed
                    const newStats = attendance || { present: 0, absent: 0, total: 0, details: [] };
                    setAttendanceStats(prev => {
                        const isDifferent = 
                            prev.present !== newStats.present || 
                            prev.absent !== newStats.absent || 
                            prev.total !== newStats.total ||
                            JSON.stringify(prev.details) !== JSON.stringify(newStats.details);
                            
                        return isDifferent ? newStats : prev;
                    });
                }
            } catch (error) {
                console.error("Failed to fetch dashboard stats", error);
            }
        };

        // Initial Fetch
        fetchStats();

        // Poll every 30 seconds (reduced from 5 seconds)
        const intervalId = setInterval(fetchStats, 30000);

        return () => clearInterval(intervalId);
    }, []);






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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:grid-rows-[13rem_auto] gap-6 mb-8">

                    {/* Total Salary Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-emerald-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Total Salary</p>
                                <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                                    This Period
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-4">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-2xl font-light text-emerald-500">₹</span>
                                    <h3 className="text-4xl font-black text-white tracking-tight">{totalSalary.toLocaleString()}</h3>
                                </div>
                                <p className="text-sm text-emerald-400 font-semibold mt-4">
                                    Total Payroll Cost
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Icons.Rupee className="w-6 h-6" />
                        </div>
                    </GlassCard>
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
                                {(() => {
                                    const now = new Date();
                                    now.setHours(0, 0, 0, 0);

                                    // 1. Calculate Next Bi-Weekly Payday
                                    // Anchor: Jan 31, 2026 (Known bi-weekly Saturday payday)
                                    const anchor = new Date(2026, 0, 31);
                                    const payday = new Date(anchor);

                                    // Find next date >= today
                                    while (payday < now) {
                                        payday.setDate(payday.getDate() + 14);
                                    }

                                    const diff = Math.ceil((payday.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

                                    const renderCountdown = () => {
                                        if (diff <= 0) {
                                            return (
                                                <div className="flex items-baseline gap-2">
                                                    <h3 className="text-4xl font-black text-emerald-400 tracking-tight">Today</h3>
                                                    <span className="text-sm text-slate-500 font-bold uppercase tracking-wider">Is Payday!</span>
                                                </div>
                                            );
                                        }
                                        if (diff === 1) {
                                            return (
                                                <div className="flex items-baseline gap-2">
                                                    <h3 className="text-4xl font-black text-white tracking-tight">Tomorrow</h3>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div className="flex items-baseline gap-2">
                                                <h3 className="text-5xl font-black text-white tracking-tight">{diff}</h3>
                                                <span className="text-xl text-slate-500 font-bold">Days Left</span>
                                            </div>
                                        );
                                    };

                                    const day = payday.toLocaleDateString('en-GB', { day: '2-digit' });
                                    const month = payday.toLocaleDateString('en-GB', { month: 'short' });
                                    const year = payday.toLocaleDateString('en-GB', { year: '2-digit' });
                                    const weekday = payday.toLocaleDateString('en-GB', { weekday: 'short' });
                                    const dateStr = `${day} ${month} ${year} (${weekday})`;

                                    return (
                                        <>
                                            {renderCountdown()}
                                            <p className="text-sm text-blue-400 font-semibold mt-4">
                                                {dateStr}
                                            </p>
                                        </>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            <Icons.Calendar className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Total Bonus Card - Updated to Pink */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-pink-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-pink-500/10 rounded-full blur-2xl group-hover:bg-pink-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Total Bonus</p>
                                <span className="px-3 py-1 rounded-full bg-pink-500/10 text-pink-400 text-xs font-bold border border-pink-500/20">
                                    Accumulated
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-4">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-2xl font-light text-pink-500">₹</span>
                                    <h3 className="text-4xl font-black text-white tracking-tight">{totalBonus.toLocaleString()}</h3>
                                </div>
                                <p className="text-sm text-pink-400 font-semibold mt-4">
                                    Yearly Bonus
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                            <Icons.Star className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Next Holiday Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-amber-500/30 flex flex-col justify-between h-52">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all"></div>

                        <div className="relative z-10">
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Next Holiday</p>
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

                    {/* Right Sidebar: Bank Status & Calendar */}
                    <div className="flex flex-col gap-6 xl:col-start-5 xl:row-span-2 h-auto">

                        {/* Bank Status Card */}
                        <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-cyan-500/30 flex flex-col justify-between h-auto">
                            {/* Background Glow */}
                            <div className="absolute -right-6 -top-6 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl group-hover:bg-cyan-500/20 transition-all"></div>

                            <div className="relative z-10 flex flex-col h-full gap-6">
                                {/* Header */}
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="text-lg font-bold text-white">Bank Status</h3>
                                        <p className="text-cyan-400 font-medium text-sm">Bank of Baroda</p>
                                    </div>
                                    <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                        <Icons.Landmark className="w-5 h-5" />
                                    </div>
                                </div>

                                {/* Status Timeline */}
                                <div className="flex-1 space-y-3">
                                    {/* Helper to get status */}
                                    {(() => {
                                        const getStatus = (date: Date) => {
                                            const day = date.getDay(); // 0 = Sun
                                            const d = date.getDate();
                                            const hour = date.getHours(); // Only relevant for Today
                                            const isToday = date.toDateString() === new Date().toDateString();

                                            // 1. Sunday
                                            if (day === 0) return { status: 'Closed', label: 'Sunday', color: 'text-red-400', bg: 'bg-red-500/10' };

                                            // 2. 2nd & 4th Saturday
                                            if (day === 6) {
                                                const weekNum = Math.ceil(d / 7);
                                                if (weekNum === 2 || weekNum === 4) {
                                                    return { status: 'Closed', label: 'Bank Holiday', color: 'text-red-400', bg: 'bg-red-500/10' };
                                                }
                                            }

                                            // 3. Public Holidays (Simplified Check)
                                            // Ideally check against the holidays array, but for now simplest logic
                                            // ...

                                            // 4. Time Check (Only if Today)
                                            if (isToday) {
                                                if (hour < 10) return { status: 'Closed', label: 'Opens 10 AM', color: 'text-amber-400', bg: 'bg-amber-500/10' };
                                                if (hour >= 16) return { status: 'Closed', label: 'Closed', color: 'text-slate-400', bg: 'bg-slate-700/30' };
                                                return { status: 'Open', label: 'Until 4 PM', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
                                            }

                                            // Tomorrow/Future
                                            return { status: 'Open', label: '10 AM - 4 PM', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
                                        };

                                        const today = new Date();
                                        const tomorrow = new Date(today);
                                        tomorrow.setDate(tomorrow.getDate() + 1);

                                        const sToday = getStatus(today);
                                        const sTom = getStatus(tomorrow);

                                        return (
                                            <>
                                                {/* Today */}
                                                <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-2 h-2 rounded-full ${sToday.status === 'Open' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-red-500'}`}></div>
                                                        <div>
                                                            <p className="text-xs font-bold text-slate-400 uppercase">Today</p>
                                                            <p className={`text-sm font-bold ${sToday.color}`}>{sToday.status}</p>
                                                        </div>
                                                    </div>
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sToday.bg} ${sToday.color}`}>
                                                        {sToday.label}
                                                    </span>
                                                </div>

                                                {/* Tomorrow */}
                                                <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-2 h-2 rounded-full ${sTom.status === 'Open' ? 'bg-emerald-500/50' : 'bg-red-500/50'}`}></div>
                                                        <div>
                                                            <p className="text-xs font-bold text-slate-400 uppercase">Tomorrow</p>
                                                            <p className={`text-sm font-bold ${sTom.color}`}>{sTom.status}</p>
                                                        </div>
                                                    </div>
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sTom.bg} ${sTom.color}`}>
                                                        {sTom.label}
                                                    </span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>

                                {/* Bank Details */}
                                <div className="space-y-3 pt-3 border-t border-white/5">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-500">Branch</span>
                                        <span className="text-white font-medium">Madhi, Surat</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-500">IFSC</span>
                                        <code className="px-2 py-0.5 rounded bg-slate-800 text-cyan-400 font-mono text-xs cursor-pointer hover:bg-slate-700 transition-colors" title="Click to copy">
                                            BARB0MADHIX
                                        </code>
                                    </div>
                                </div>
                            </div>
                        </GlassCard>

                        {/* Calendar Card */}
                        <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-slate-500/30">
                            {/* Background Glow */}
                            <div className="absolute -right-6 -top-6 w-32 h-32 bg-slate-500/10 rounded-full blur-2xl group-hover:bg-slate-500/20 transition-all"></div>

                            <div className="relative z-10">
                                <div className="flex justify-between items-center mb-4">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 rounded-lg bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                            <Icons.Calendar className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-white leading-none">Calendar</h3>
                                            <p className="text-xs text-slate-400 font-medium mt-1">
                                                {calendarDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-1">
                                        <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors">
                                            <Icons.ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors">
                                            <Icons.ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Simple Calendar Grid */}
                                <div className="grid grid-cols-7 gap-1 text-center text-xs mb-4">
                                    {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => (
                                        <div key={d} className={`font-bold py-1 ${d === 'Su' ? 'text-red-400' : 'text-slate-500'}`}>{d}</div>
                                    ))}
                                    {(() => {
                                        const now = new Date(); // Real "today"
                                        const viewYear = calendarDate.getFullYear();
                                        const viewMonth = calendarDate.getMonth();

                                        // Monday Start Logic
                                        // Standard: 0=Sun, 1=Mon...
                                        // Desired: 0=Mon, ... 6=Sun
                                        const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
                                        // Convert standard getDay() (Sun=0) to Mon=0
                                        const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

                                        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

                                        const days = [];
                                        // Empty cells
                                        for (let i = 0; i < startOffset; i++) {
                                            days.push(<div key={`empty-${i}`}></div>);
                                        }
                                        // Days
                                        for (let d = 1; d <= daysInMonth; d++) {
                                            const date = new Date(viewYear, viewMonth, d);
                                            // Is Today? (Check against real now)
                                            const isToday = d === now.getDate() && viewMonth === now.getMonth() && viewYear === now.getFullYear();
                                            const isSunday = date.getDay() === 0;

                                            // Format date for holiday check
                                            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                                            const holiday = INDIAN_HOLIDAYS.find(h => h.date === dateStr);
                                            const isHoliday = !!holiday;

                                            days.push(
                                                <div key={d} className="relative py-1.5 flex items-center justify-center">
                                                    <span
                                                        className={`
                                                            relative z-10 w-7 h-7 flex items-center justify-center rounded-lg text-[11px] font-medium transition-all
                                                            ${isToday ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/50' : ''}
                                                            ${isSunday && !isToday ? 'text-red-400' : ''}
                                                            ${!isSunday && !isToday ? 'text-slate-300' : ''}
                                                            ${isHoliday && !isToday ? 'text-amber-400 font-bold' : ''}
                                                        `}
                                                    >
                                                        {d}

                                                        {/* Hand-drawn circle for holidays */}
                                                        {isHoliday && (
                                                            <div className="absolute inset-0 border-2 border-amber-400/80 rounded-[50%] rotate-[-10deg] scale-110 pointer-events-none"
                                                                style={{
                                                                    borderRadius: '60% 40% 70% 30% / 60% 50% 50% 40%',
                                                                    transform: 'rotate(-5deg) scale(1.2)'
                                                                }}>
                                                            </div>
                                                        )}
                                                    </span>
                                                </div>
                                            );
                                        }
                                        return days;
                                    })()}
                                </div>

                                {/* Holidays List */}
                                <div className="border-t border-white/5 pt-3 space-y-2">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                                        Holidays in {calendarDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                                    </p>
                                    {(() => {
                                        const viewYear = calendarDate.getFullYear();
                                        const viewMonth = calendarDate.getMonth();

                                        const currentMonthHolidays = INDIAN_HOLIDAYS.filter(h => {
                                            const hDate = new Date(h.date);
                                            return hDate.getMonth() === viewMonth && hDate.getFullYear() === viewYear;
                                        });

                                        if (currentMonthHolidays.length === 0) {
                                            return <p className="text-xs text-slate-500 italic">No public holidays this month.</p>;
                                        }

                                        return currentMonthHolidays.map((h, idx) => (
                                            <div key={idx} className="flex items-center gap-2 text-xs">
                                                <div className="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
                                                <span className="text-slate-300">{h.name}</span>
                                                <span className="text-slate-500 ml-auto font-mono text-[10px]">{new Date(h.date).getDate()}th</span>
                                            </div>
                                        ));
                                    })()}
                                </div>
                            </div>
                        </GlassCard>
                    </div>


                    {/* 3. Detailed Attendance Section - MOVED INSIDE GRID */}
                    <GlassCard className="p-6 xl:col-span-4 h-fit">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Icons.Users className="w-5 h-5 text-emerald-400" /> Today's Attendance
                            </h3>
                            <div className="flex items-center gap-3">
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                                    Present: {attendanceStats.present}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-400 text-xs font-bold border border-red-500/20">
                                    Absent: {attendanceStats.absent}
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                            {(attendanceStats as any).details?.length > 0 ? (
                                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                                (attendanceStats as any).details.map((emp: any) => (
                                    <div key={emp.id} className="p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all group flex items-center gap-4 relative overflow-hidden">
                                        {/* Status Dot */}
                                        <div className={`absolute top-3 right-3 w-2.5 h-2.5 rounded-full ${emp.status === 'Present' ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'bg-red-500/20'
                                            }`}></div>

                                        {/* Avatar */}
                                        <LazyAvatar
                                            employeeId={emp.empId || emp.id} // Handle potential ID field differences
                                            name={emp.name}
                                            size={64}
                                            shape="square"
                                            className="rounded-xl shadow-sm"
                                        />

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-white font-bold truncate">{emp.name}</h4>

                                            {/* Shift Time */}
                                            {emp.status === 'Present' ? (
                                                <div className="flex items-center gap-1.5 mt-1">
                                                    <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                                        {(() => {
                                                            const formatTime = (time: string) => {
                                                                if (!time || time === '-') return '-';
                                                                const [hours, minutes] = time.split(':');
                                                                const h = parseInt(hours, 10);
                                                                const suffix = h >= 12 ? 'PM' : 'AM';
                                                                const formattedH = h % 12 || 12;
                                                                return `${formattedH}:${minutes} ${suffix}`;
                                                            };
                                                            return formatTime(emp.punchIn);
                                                        })()}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500">to</span>
                                                    <span className="text-xs font-mono text-slate-400 bg-slate-700/30 px-1.5 py-0.5 rounded">
                                                        {(() => {
                                                            const formatTime = (time: string) => {
                                                                if (!time || time === '-') return '-';
                                                                const [hours, minutes] = time.split(':');
                                                                const h = parseInt(hours, 10);
                                                                const suffix = h >= 12 ? 'PM' : 'AM';
                                                                const formattedH = h % 12 || 12;
                                                                return `${formattedH}:${minutes} ${suffix}`;
                                                            };
                                                            return formatTime(emp.punchOut);
                                                        })()}
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="mt-1">
                                                    <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-700/20 px-2 py-0.5 rounded-full">
                                                        Absent
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="col-span-full p-8 text-center text-slate-500 border border-dashed border-slate-700 rounded-2xl">
                                    No attendance data available for today yet.
                                </div>
                            )}
                        </div>
                    </GlassCard>

                </div>

            </div>
        </div>
    );
};
