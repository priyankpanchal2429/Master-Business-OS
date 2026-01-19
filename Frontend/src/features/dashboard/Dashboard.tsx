import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { PageHeader } from '../../components/ui/PageHeader';

import type { Employee } from '../employees/employee.service';
import { useAuth } from '../auth/AuthContext';
import { getPayrollPeriods, getPayrollPeriodById } from '../payroll/payroll.service';


// Custom specialized components for the new layout











export const Dashboard: React.FC = () => {
    // State & Data Loading (Reused logic)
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

    // Calculate Estimated Payroll
    const [payrollCost, setPayrollCost] = React.useState<number>(0);
    const [bonusAmount, setBonusAmount] = React.useState<number>(0);

    React.useEffect(() => {
        const fetchPayrollData = async () => {
            try {
                // 1. Get Periods
                const periodsRes = await getPayrollPeriods();
                const periods = periodsRes.data || [];

                // 2. Sort by date desc and take top 2 (Current + Previous) to catch unpaid bills
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const sortedPeriods = periods.sort((a: any, b: any) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());
                const targetPeriods = sortedPeriods.slice(0, 2);

                console.log("Dashboard: Checking payroll for periods:", targetPeriods);

                if (targetPeriods.length > 0) {
                    // 3. Get Records for both periods
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const responses = await Promise.all(targetPeriods.map((p: any) => getPayrollPeriodById(p._id)));
                    const allRecords = responses.flatMap(r => r.data || []);

                    console.log("Dashboard: Found records:", allRecords.length);

                    let totalUnpaid = 0;
                    let totalBonus = 0;

                    // 4. Calculate Totals
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    allRecords.forEach((r: any) => {
                        // Unpaid Obligations (Net Pay of records not marked PAID)
                        if (r.status !== 'PAID') {
                            totalUnpaid += (Number(r.net_pay) || 0);
                        }

                        // Bonus Calculation (Present Days * 35)
                        // Iterate timesheet to count present days (startTime & endTime exist)
                        let presentDays = 0;
                        if (r.timesheet && Array.isArray(r.timesheet)) {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            r.timesheet.forEach((day: any) => {
                                if (day.startTime && day.endTime) {
                                    presentDays++;
                                }
                            });
                        }
                        totalBonus += (presentDays * 35);
                    });

                    console.log("Dashboard: Calculated Totals:", { totalUnpaid, totalBonus });
                    setPayrollCost(Math.round(totalUnpaid));
                    setBonusAmount(totalBonus);
                } else {
                    setPayrollCost(0);
                    setBonusAmount(0);
                }
            } catch (error) {
                console.error("Failed to calculate payroll cost", error);
            }
        };
        fetchPayrollData();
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                    {/* Est. Payroll Cost Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-emerald-500/30 flex flex-col justify-between h-48">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Est. Cost</p>
                                <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                                    Next Payday
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-3">
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-4xl font-black text-white tracking-tight">
                                        ₹{(payrollCost || 0).toLocaleString()}
                                    </h3>
                                </div>
                                <p className="text-sm text-emerald-400 font-semibold mt-4">
                                    Current generated payroll
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Icons.Rupee className="w-6 h-6" />
                        </div>
                    </GlassCard>

                    {/* Custom Payday Card */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-blue-500/30 flex flex-col justify-between h-48">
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
                            <div>
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-6xl font-black text-white tracking-tight">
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
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-purple-500/30 flex flex-col justify-between h-48">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl group-hover:bg-purple-500/20 transition-all"></div>

                        <div className="relative z-10">
                            {/* Top: Header & Badge */}
                            <div className="flex justify-between items-start mb-1">
                                <p className="text-sm text-slate-400 font-medium uppercase tracking-wider">Bonus Program</p>
                                <span className="px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-xs font-bold border border-purple-500/20">
                                    Annual
                                </span>
                            </div>

                            {/* Middle: Content */}
                            <div className="mt-3">
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-4xl font-black text-white tracking-tight">
                                        ₹{bonusAmount.toLocaleString()}
                                    </h3>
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
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-amber-500/30 flex flex-col justify-between h-48">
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
                                            return `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })} (${d.toLocaleDateString('en-GB', { weekday: 'short' })})`;
                                        })()}
                                    </h3>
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
                                        return nextHoliday.name; // Sentence case as requested
                                    })()}
                                </p>
                            </div>
                        </div>

                        {/* Bottom Right: Icon */}
                        <div className="absolute bottom-6 right-6 p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            <Icons.Calendar className="w-6 h-6" />
                        </div>
                    </GlassCard>
                    {/* Bank Status Card (Full Width on Mobile, Auto Height) */}
                    <GlassCard className="p-6 relative overflow-hidden group hover:bg-[#1a2332] transition-all border-cyan-500/30 flex flex-col justify-between h-auto col-span-1 lg:col-span-1">
                        {/* Background Glow */}
                        <div className="absolute -right-6 -top-6 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl group-hover:bg-cyan-500/20 transition-all"></div>

                        <div className="relative z-10 space-y-4">
                            {/* Header */}
                            <div>
                                <h3 className="text-lg font-bold text-white">Bank Status</h3>
                                <p className="text-cyan-400 font-medium">Bank of Baroda Madhi</p>
                                <p className="text-xs text-slate-500 mt-1 uppercase tracking-wide">IFSC: BARB0MADHIX</p>
                            </div>

                            {/* Today */}
                            <div className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/10">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase">
                                        TODAY, {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase()}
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

                            {/* Tomorrow */}
                            <div className="p-3 rounded-xl bg-slate-800/30 border border-white/5">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase">
                                        Tomorrow, {(() => {
                                            const d = new Date();
                                            d.setDate(d.getDate() + 1);
                                            return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                                        })()}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                                        {new Date(new Date().setDate(new Date().getDate() + 1)).getDay() === 0 ? 'Closed' : 'Open'}
                                    </span>
                                </div>
                                <p className="text-sm font-medium text-slate-300">
                                    {new Date(new Date().setDate(new Date().getDate() + 1)).getDay() === 0 ? 'Closed' : '10:00 AM - 04:00 PM'}
                                </p>
                            </div>

                            {/* Footer Location */}
                            <div className="flex items-center gap-2 text-xs text-slate-500 mt-2">
                                <Icons.Wifi className="w-3 h-3" />
                                <span>Madhi, Dist Surat</span>
                            </div>
                        </div>
                    </GlassCard>

                </div>

            </div>
        </div>
    );
};
