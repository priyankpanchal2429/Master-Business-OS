import React from 'react';
import { FactoryLogWidget } from '../factory-log/FactoryLogWidget';
import { DailyCashWidget } from '../daily-cash/DailyCashWidget';
import { CourierRateWidget } from '../courier/CourierRateWidget';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../auth/AuthContext';
import { getDashboardStats } from '../payroll/payroll.service';
import { INDIAN_HOLIDAYS } from '../payroll/holiday-utils';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { useToast } from '../../components/ui/Toast';
import { NextPaydayCard } from './NextPaydayCard';
import { BankStatusCard } from './BankStatusCard';
import api from '../../services/api';

export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { showToast } = useToast();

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

    // Dashboard Data State
    // Dashboard Data State (Instant Load via Cache)
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const [totalSalary, setTotalSalary] = React.useState<number | null>(() => {
        const cached = localStorage.getItem('dashboard_totalSalary');
        return cached ? parseInt(cached, 10) : null;
    });
    const [totalBonus, setTotalBonus] = React.useState<number | null>(() => {
        const cached = localStorage.getItem('dashboard_totalBonus');
        return cached ? parseInt(cached, 10) : null;
    });
    const [attendanceStats, setAttendanceStats] = React.useState<{
        present: number;
        absent: number;
        total: number;
        details: any[];
    }>(() => {
        try {
            const cached = localStorage.getItem('dashboard_attendanceStats');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed && Array.isArray(parsed.details)) {
                    return parsed;
                }
            }
        } catch {
            // Ignore storage parse errors
        }
        return {
            present: 0,
            absent: 0,
            total: 0,
            details: []
        };
    });

    const [calendarDate, setCalendarDate] = React.useState(new Date());

    // Operations Radar State
    const [lowStockCount, setLowStockCount] = React.useState<number | null>(null);
    const [jobCardCount, setJobCardCount] = React.useState<number | null>(null);

    // Fetch Radar Data (Low stock & Job cards count)
    React.useEffect(() => {
        const fetchRadarData = async () => {
            try {
                const [repRes, jcRes] = await Promise.allSettled([
                    api.get('/reports/inventory'),
                    api.get('/customer-parts')
                ]);
                if (repRes.status === 'fulfilled' && repRes.value.data?.data?.details) {
                    const details = repRes.value.data.data.details;
                    const low = details.filter((d: any) => d.stock_status === 'LOW_STOCK').length;
                    setLowStockCount(low);
                }
                if (jcRes.status === 'fulfilled' && Array.isArray(jcRes.value.data?.data)) {
                    setJobCardCount(jcRes.value.data.data.length);
                }
            } catch {
                // Non-blocking radar fetch
            }
        };
        fetchRadarData();
    }, []);

    // Fetch Stats
    const fetchStats = React.useCallback(async () => {
        setIsRefreshing(true);
        try {
                const response = await getDashboardStats();
                if (response && response.data) {
                    const { attendance, needToPay, totalBonus: newTotalBonus } = response.data;
                    setTotalSalary(prev => {
                        const next = needToPay || 0;
                        if (prev !== next) {
                            localStorage.setItem('dashboard_totalSalary', next.toString());
                            return next;
                        }
                        return prev;
                    });
                    setTotalBonus(prev => {
                        const next = newTotalBonus || 0;
                        if (prev !== next) {
                            localStorage.setItem('dashboard_totalBonus', next.toString());
                            return next;
                        }
                        return prev;
                    });
                    const newStats = attendance || { present: 0, absent: 0, total: 0, details: [] };
                    setAttendanceStats(prev => {
                        const isDifferent = 
                            prev.present !== newStats.present || 
                            prev.absent !== newStats.absent || 
                            prev.total !== newStats.total ||
                            JSON.stringify(prev.details) !== JSON.stringify(newStats.details);
                            
                        if (isDifferent) {
                            try {
                                localStorage.setItem('dashboard_attendanceStats', JSON.stringify(newStats));
                            } catch {
                                // storage quota safe
                            }
                            return newStats;
                        }
                        return prev;
                    });
                }
            } catch (error) {
                console.error("Failed to fetch dashboard stats", error);
            } finally {
                setIsRefreshing(false);
            }
        }, []);

    React.useEffect(() => {
        fetchStats();

        // 2-minute polling interval with tab-visibility awareness
        const intervalId = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchStats();
            }
        }, 120000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchStats();
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [fetchStats]);

    const today = new Date();
    const todayReset = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const birthdaysToday = React.useMemo(() => {
        // Offset by 4 hours so late-night (12AM-4AM) is still considered the previous day
        const realNow = new Date();
        const businessToday = new Date(realNow.getTime() - 4 * 60 * 60 * 1000);

        return attendanceStats.details.filter(emp => {
            if (!emp.date_of_birth) return false;
            const dob = new Date(emp.date_of_birth);
            return dob.getDate() === businessToday.getDate() && dob.getMonth() === businessToday.getMonth();
        });
    }, [attendanceStats.details]);

    const nextHoliday = INDIAN_HOLIDAYS.find(h => new Date(h.date) >= todayReset) || INDIAN_HOLIDAYS[0];
    const nextHolidayDate = new Date(nextHoliday.date);
    const diffTimeHoliday = nextHolidayDate.getTime() - todayReset.getTime();
    const daysUntilHoliday = Math.max(0, Math.ceil(diffTimeHoliday / (1000 * 60 * 60 * 24)));

    // Compute Next Payday (Every 2nd Saturday Cycle - Ref Jan 3, 2026)
    const referenceDate = new Date('2026-01-03T00:00:00');
    const nextPayDate = new Date(referenceDate);

    // Fast forward to next future date
    while (nextPayDate < todayReset) {
        nextPayDate.setDate(nextPayDate.getDate() + 14);
    }

    const diffTime = nextPayDate.getTime() - todayReset.getTime();
    const daysUntilPayday = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return (
        <div className="font-['DM_Sans',sans-serif]">
            
            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 px-2 mt-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">

                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Dashboard Overview</h1>
                </div>
                <div className="flex flex-wrap items-center gap-4 lg:gap-6">
                </div>
            </div>

            {/* Birthday Banners */}
            {birthdaysToday.map((emp, i) => {
                const firstName = emp.name.split(' ')[0];
                const message = `Happy Birthday ${firstName}! Wishing you a fantastic day filled with joy and a wonderful year ahead from all of us!`;
                const whatsappUrl = emp.mobile_number ? `https://wa.me/${emp.mobile_number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}` : '#';

                return (
                <div key={`bday-${i}`} className="mb-6 bg-white dark:bg-dark-card rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col sm:flex-row justify-between relative overflow-hidden group">
                    <div className="flex items-stretch gap-6 relative z-10 w-full">
                        {/* Huge Image filling left side */}
                        {emp.profile_picture ? (
                            <div className="relative w-[160px] shrink-0 bg-slate-100 dark:bg-dark-hover">
                                <img src={emp.profile_picture} alt={emp.name} className="absolute inset-0 w-full h-full object-cover" />
                                {/* Gradient overlay to blend perfectly into the white card */}
                                <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-white to-transparent"></div>
                            </div>
                        ) : (
                            <div className="relative w-[160px] shrink-0 bg-slate-50 dark:bg-dark-bg flex items-center justify-center border-r border-slate-100 dark:border-dark-card">
                                <div className="w-10 h-10 rounded-full bg-slate-200 animate-pulse"></div>
                            </div>
                        )}
                        
                        <div className="py-6 flex-1 flex flex-col justify-center">
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-[22px] tracking-tight leading-tight">
                                Happy Birthday, {firstName}!
                            </h3>
                            <p className="text-slate-500 dark:text-dark-muted text-[14px] mt-1">
                                Wishing them a fantastic day filled with joy.
                            </p>
                        </div>
                    </div>
                    
                    <div className="hidden sm:flex items-center pr-6 relative z-10">
                        <a 
                            href={whatsappUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-500 text-white text-[13px] font-bold rounded-xl hover:bg-emerald-600 transition-colors shadow-sm whitespace-nowrap"
                            onClick={(e) => { if(!emp.mobile_number) { e.preventDefault(); showToast('No mobile number found for this employee.', 'error'); } }}
                        >
                            <Icons.Whatsapp className="w-4 h-4" />
                            Send Wishes
                        </a>
                    </div>
                </div>
            )})}

            {/* Operations Radar Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {/* Low Stock Alert */}
                <div 
                    onClick={() => navigate('/inventory')}
                    className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 shadow-2xs hover:shadow-sm hover:border-amber-300 dark:hover:border-amber-700/50 transition-all cursor-pointer flex items-center justify-between group"
                >
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Icons.AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Inventory Shortages</p>
                            <h4 className="text-lg font-black text-slate-900 dark:text-dark-text mt-0.5">
                                {lowStockCount !== null ? `${lowStockCount} Items Low` : 'Checking...'}
                            </h4>
                        </div>
                    </div>
                    <Icons.ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                </div>

                {/* Active Job Cards */}
                <div 
                    onClick={() => navigate('/customer-parts')}
                    className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 shadow-2xs hover:shadow-sm hover:border-blue-300 dark:hover:border-blue-700/50 transition-all cursor-pointer flex items-center justify-between group"
                >
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Icons.Grid className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Workshop Job Cards</p>
                            <h4 className="text-lg font-black text-slate-900 dark:text-dark-text mt-0.5">
                                {jobCardCount !== null ? `${jobCardCount} Active Sheets` : 'Checking...'}
                            </h4>
                        </div>
                    </div>
                    <Icons.ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                </div>

                {/* Daily Cash Drawer */}
                <div 
                    onClick={() => navigate('/daily-cash')}
                    className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 shadow-2xs hover:shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700/50 transition-all cursor-pointer flex items-center justify-between group"
                >
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Icons.Rupee className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">Today's Cash Bag</p>
                            <h4 className="text-lg font-black text-slate-900 dark:text-dark-text mt-0.5">
                                Daily Register
                            </h4>
                        </div>
                    </div>
                    <Icons.ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                </div>
            </div>

            {/* Metric Cards Grid Row 1 */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-6">
                
                {/* Need to pay */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-40 shrink-0">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Need to pay</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 uppercase tracking-wider">
                            Pending
                        </span>
                    </div>
                    <div className="flex flex-col justify-end">
                        {totalSalary === null ? (
                            <div className="h-8 w-24 bg-slate-200 animate-pulse rounded"></div>
                        ) : (
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                ₹{totalSalary.toLocaleString()}
                            </p>
                        )}
                        <p className="text-[11px] text-slate-400 dark:text-dark-muted font-medium mt-2">
                            Current payroll liability
                        </p>
                    </div>
                </div>

                {/* Next Payday — Urgency-animated card */}
                <NextPaydayCard daysUntilPayday={daysUntilPayday} />

                {/* Total Bonus */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-40">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Total Bonus</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/40 uppercase tracking-wider">
                            Active Year
                        </span>
                    </div>
                    <div className="flex flex-col justify-end">
                        {totalBonus === null ? (
                            <div className="h-8 w-24 bg-slate-200 animate-pulse rounded mt-1"></div>
                        ) : (
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">₹{totalBonus.toLocaleString()}</p>
                        )}
                        <p className="text-[11px] text-slate-400 dark:text-dark-muted font-medium mt-2">
                            Accumulated 2026–2027
                        </p>
                    </div>
                </div>

                {/* Next Holiday / Text (Matches 'Revenue') */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-40">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Next Holiday</h3>
                    </div>
                    <div className="flex justify-between items-end h-full pb-1">
                        <div>
                            <div className="flex items-center gap-1 mb-1">
                                <span className="text-blue-500 text-[11px] font-bold">▲ {nextHoliday.name}</span>
                            </div>
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                {nextHolidayDate.getDate()} {nextHolidayDate.toLocaleDateString('en-GB', { month: 'short' })}
                            </p>
                        </div>
                        <div className="text-[10px] font-bold text-slate-400 max-w-[80px] text-right mb-1">
                            {daysUntilHoliday === 0 ? (
                                <span className="text-blue-500">Today</span>
                            ) : daysUntilHoliday === 1 ? (
                                <span className="text-blue-500">Tomorrow</span>
                            ) : (
                                <><span className="text-blue-500">In {daysUntilHoliday}</span> Days</>
                            )}
                        </div>
                    </div>
                </div>

                {/* Column 5: Bank Status & Calendar */}
                <div className="flex flex-col gap-6 lg:row-span-2">
                    {/* Bank Status Card */}
                    <BankStatusCard />

                    {/* Calendar Card */}
                    <div className="bg-white dark:bg-dark-card rounded-3xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col relative overflow-hidden shrink-0">
                        <div className="flex justify-between items-center mb-3">
                            <div className="flex items-center gap-1 -ml-2">
                                <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))} className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors">
                                    <Icons.ChevronLeft className="w-4 h-4" />
                                </button>
                                <h3 className="text-slate-900 dark:text-dark-text font-bold text-[14px] tracking-tight text-center">
                                    {calendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                                </h3>
                                <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))} className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors">
                                    <Icons.ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                            <button onClick={() => setCalendarDate(new Date())} className="w-7 h-7 rounded-full bg-slate-50 dark:bg-dark-bg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-dark-hover text-blue-500 transition-colors" title="Go to Today">
                                <Icons.Calendar className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center mb-1">
                            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(day => (
                                <div key={day} className="text-[10px] font-bold text-slate-400 py-1">{day}</div>
                            ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center">
                            {(() => {
                                const daysInMonth = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0).getDate();
                                const firstDay = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1).getDay();
                                const days = [];
                                for(let i=0; i<firstDay; i++) days.push(<div key={`empty-${i}`} className="p-1"></div>);
                                for(let i=1; i<=daysInMonth; i++) {
                                    const isToday = i === today.getDate() && calendarDate.getMonth() === today.getMonth() && calendarDate.getFullYear() === today.getFullYear();
                                    days.push(
                                        <div key={i} className={`text-[11px] font-bold p-1 rounded-full flex items-center justify-center aspect-square transition-colors ${isToday ? 'bg-blue-500 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover cursor-pointer'}`}>
                                            {i}
                                        </div>
                                    );
                                }
                                return days;
                            })()}
                        </div>
                    </div>
                </div>

                {/* Daily Attendance Card (Spans across Col 1 to 4) */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col lg:col-span-4 shrink-0 relative overflow-hidden self-start h-auto">
                    <div className="flex justify-between items-end mb-6 shrink-0 px-2">
                        <div>
                            <h3 className="text-zinc-800 dark:text-white font-light text-[22px] tracking-tight">Daily <span className="font-bold">Attendance</span></h3>
                        </div>
                        <div className="flex gap-4">
                            <div className="flex items-center gap-2">
                                <span className="text-[12px] font-bold text-zinc-600 dark:text-zinc-300">{attendanceStats.present} PRESENT</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[12px] font-bold text-zinc-400 dark:text-zinc-400">{attendanceStats.absent} ABSENT</span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex-1 flex flex-wrap justify-between gap-4 pb-4 pt-2 px-2">
                        {(() => {
                            return [...attendanceStats.details].sort((a, b) => {
                                const aPres = a.status === 'Present' ? 1 : 0;
                                const bPres = b.status === 'Present' ? 1 : 0;
                                if (aPres !== bPres) return bPres - aPres;
                                return (a.name || '').localeCompare(b.name || '');
                            });
                        })().map((emp, i) => {
                            const isPresent = emp.status === 'Present';
                            const nameParts = (emp.name || '').split(' ');
                            const firstName = nameParts[0] || '';
                            const lastName = nameParts.slice(1).join(' ');
                            
                            const realNow = new Date();
                            const businessToday = new Date(realNow.getTime() - 4 * 60 * 60 * 1000);
                            const isBirthday = emp.date_of_birth ? (new Date(emp.date_of_birth).getDate() === businessToday.getDate() && new Date(emp.date_of_birth).getMonth() === businessToday.getMonth()) : false;

                            return (
                                <div key={i} className="relative w-[120px] h-[180px] bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 shadow-sm shrink-0 flex flex-col overflow-hidden">
                                    
                                    {isBirthday && (
                                        <div className="absolute top-2 right-2 z-20 w-5 h-5 bg-fuchsia-500 text-white rounded-full shadow-md flex items-center justify-center animate-pulse">
                                            <div className="w-1.5 h-1.5 bg-white dark:bg-dark-card rounded-full"></div>
                                        </div>
                                    )}

                                    {/* Photo filling till top */}
                                    <div className="absolute top-0 inset-x-0 bottom-[26px] z-0 overflow-hidden bg-slate-100 dark:bg-dark-hover">
                                        {/* Blurred Background to seamlessly fill any empty edges */}
                                        <LazyAvatar 
                                            employeeId={emp.id} 
                                            name={emp.name} 
                                            src={emp.profile_picture}
                                            size={50} 
                                            variant="simple"
                                            shape="square" 
                                            className={`absolute inset-0 w-full h-full object-cover blur-lg scale-110 transition-opacity ${isPresent ? 'opacity-50' : 'grayscale opacity-20'}`} 
                                        />
                                        
                                        {/* Main Photo */}
                                        <LazyAvatar 
                                            employeeId={emp.id} 
                                            name={emp.name} 
                                            src={emp.profile_picture}
                                            size={200} 
                                            variant="simple"
                                            shape="square" 
                                            className={`relative w-full h-full object-cover object-top contrast-125 mix-blend-multiply dark:mix-blend-normal ${isPresent ? 'opacity-100' : 'grayscale opacity-45'}`} 
                                        />
                                        
                                        {/* Gradient to ensure text readability */}
                                        <div className="absolute inset-0 bg-gradient-to-b from-white/80 via-white/20 to-transparent dark:from-black/80 dark:via-black/25 dark:to-transparent"></div>
                                    </div>

                                    {/* Text Section */}
                                    <div className="pt-2.5 px-2.5 relative z-10 pointer-events-none">
                                        <div className="flex flex-col text-zinc-900 dark:text-white leading-[1.1] tracking-tighter mb-1 drop-shadow-sm">
                                            <span className="text-[13px] font-bold truncate">{firstName}</span>
                                            <span className="text-[13px] font-bold truncate">{lastName}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-[1.5px] bg-zinc-500 shrink-0"></div>
                                            <span className="text-zinc-600 dark:text-zinc-300 font-bold text-[7px] italic truncate">{emp.role}</span>
                                        </div>
                                    </div>

                                    {/* Vertical Text */}
                                    <div className="absolute left-2.5 bottom-[35px] -rotate-90 origin-left text-zinc-500 dark:text-zinc-400 font-bold text-[7px] tracking-[0.2em] whitespace-nowrap z-10 pointer-events-none">
                                        {isPresent && emp.punchIn !== '-' ? `IN: ${emp.punchIn}` : 'STATUS'}
                                    </div>

                                    {/* Bottom Block */}
                                    <div className={`absolute bottom-0 inset-x-0 h-[26px] flex items-center justify-center text-white tracking-[0.2em] text-[8px] font-bold z-20 ${isPresent ? 'bg-emerald-500' : 'bg-neutral-900'}`}>
                                        {isPresent ? 'PRESENT' : 'ABSENT'}
                                    </div>
                                </div>
                            );
                        })}
                        {attendanceStats.details.length === 0 && isRefreshing && (
                            <div className="flex-1 flex flex-wrap justify-between gap-4 w-full">
                                {Array.from({ length: 8 }).map((_, idx) => (
                                    <div key={idx} className="relative w-[120px] h-[180px] bg-slate-100 dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 shadow-sm shrink-0 flex flex-col overflow-hidden animate-pulse">
                                        <div className="absolute top-0 inset-x-0 bottom-[26px] bg-slate-200/70 dark:bg-dark-hover" />
                                        <div className="pt-2.5 px-2.5 relative z-10 flex flex-col gap-1.5">
                                            <div className="h-3 w-16 bg-slate-300 dark:bg-zinc-700 rounded" />
                                            <div className="h-3 w-12 bg-slate-300 dark:bg-zinc-700 rounded" />
                                            <div className="h-2 w-10 bg-slate-200 dark:bg-zinc-800 rounded mt-1" />
                                        </div>
                                        <div className="absolute bottom-0 inset-x-0 h-[26px] bg-slate-300/80 dark:bg-zinc-800" />
                                    </div>
                                ))}
                            </div>
                        )}
                        {attendanceStats.details.length === 0 && !isRefreshing && (
                            <div className="w-full text-center text-zinc-400 py-12 text-[14px] font-medium">No attendance records found</div>
                        )}
                    </div>
                </div>

            </div>

            {/* Operations Section: To Do List, Daily Cash Bag & Courier Rate */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 items-stretch">
                <div className="lg:col-span-3">
                    <FactoryLogWidget />
                </div>
                <div className="lg:col-span-6">
                    <DailyCashWidget />
                </div>
                <div className="lg:col-span-3">
                    <CourierRateWidget />
                </div>
            </div>
        </div>
    );
};
