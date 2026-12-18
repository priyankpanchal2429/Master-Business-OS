import React from 'react';
import { Cake } from 'lucide-react';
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
import { DashboardHeroHeader } from './DashboardHeroHeader';
import { DailyClockInModal } from './DailyClockInModal';
import {
    getEmployeeAttendanceState,
    sortAttendanceEmployees,
    summarizeAttendanceCounts,
    type AttendanceEmployeeSummary,
} from './dailyClockIn.utils';
import { VehicleInsuranceWidget } from './VehicleInsuranceWidget';
import {
    IElectricityMeter,
    extractApiErrorMessage,
    getElectricityAlerts,
    getElectricityMeters,
    markElectricityBillPaid,
} from './electricity.service';
import { ElectricityHeroAlertBanner } from './ElectricityHeroAlertBanner';
import { LogElectricityBillModal } from './LogElectricityBillModal';
import { ProductionCalendarWidget } from '../production-calendar/ProductionCalendarWidget';
import { ProductionDueAlertBanner } from '../production-calendar/ProductionDueAlertBanner';
import {
    ELECTRICITY_ALERT_SNOOZE_KEY,
    PRODUCTION_DUE_ALERT_SNOOZE_KEY,
    useAlertSnooze,
} from '../production-calendar/dueAlertSnooze';
import {
    extractApiErrorMessage as extractProductionErrorMessage,
    getProductionOverview,
} from '../production-calendar/productionCalendar.service';
import {
    buildCustomHolidayMap,
    computeProductionCalendarSummary,
    toLocalIsoDate,
} from '../production-calendar/productionCalendarUtils';
import type { FactoryHoliday, ProductionOrder } from '../production-calendar/productionCalendar.types';
import {
    formatTime12Hour,
    getDaysUntilLocalDate,
    parseLocalDateKey
} from '../../utils/dateUtils';
import { findNearestUpcomingBirthdays } from './birthdayUtils';
import { useBusinessYear } from '../../contexts/useBusinessYear';

export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { showToast } = useToast();
    const { selectedYear } = useBusinessYear();

    // Profile dropdown state
    const [showProfileDropdown, setShowProfileDropdown] = React.useState(false);
    const [clockInTarget, setClockInTarget] = React.useState<AttendanceEmployeeSummary | null>(null);
    const [electricityMeters, setElectricityMeters] = React.useState<IElectricityMeter[]>([]);
    const [heroLogBillMeter, setHeroLogBillMeter] = React.useState<IElectricityMeter | null>(null);
    const [productionOrders, setProductionOrders] = React.useState<ProductionOrder[]>([]);
    const [productionHolidays, setProductionHolidays] = React.useState<FactoryHoliday[]>([]);
    const [productionLoading, setProductionLoading] = React.useState(true);
    const [productionError, setProductionError] = React.useState<string | null>(null);
    const [calendarOrderRequest, setCalendarOrderRequest] = React.useState<{
        orderId: string;
        nonce: number;
    } | null>(null);
    const [dueAlertDismissed, handleDismissDueAlerts] = useAlertSnooze(PRODUCTION_DUE_ALERT_SNOOZE_KEY);
    const [electricityAlertDismissed, handleDismissElectricityAlerts] = useAlertSnooze(
        ELECTRICITY_ALERT_SNOOZE_KEY,
    );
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

    const refreshElectricityMeters = React.useCallback(async () => {
        try {
            const meters = await getElectricityMeters();
            setElectricityMeters(meters || []);
        } catch (err) {
            console.error('Failed to fetch electricity meters', err);
        }
    }, []);

    const refreshProductionOverview = React.useCallback(async (silent = false) => {
        try {
            if (!silent) {
                setProductionLoading(true);
            }
            setProductionError(null);
            const data = await getProductionOverview();
            setProductionOrders(data.orders || []);
            setProductionHolidays(data.holidays || []);
        } catch (err) {
            setProductionError(
                extractProductionErrorMessage(err, 'Unable to load production calendar.'),
            );
        } finally {
            setProductionLoading(false);
        }
    }, []);

    React.useEffect(() => {
        fetchStats();
        void refreshElectricityMeters();
        void refreshProductionOverview();

        // 2-minute polling interval with tab-visibility awareness
        const intervalId = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchStats();
                void refreshElectricityMeters();
                void refreshProductionOverview(true);
            }
        }, 120000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchStats();
                void refreshElectricityMeters();
                void refreshProductionOverview(true);
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [fetchStats, refreshElectricityMeters, refreshProductionOverview]);

    const productionReminderItems = React.useMemo(() => {
        const todayIso = toLocalIsoDate(new Date());
        const customHolidayMap = buildCustomHolidayMap(productionHolidays);
        const summary = computeProductionCalendarSummary(
            productionOrders,
            todayIso,
            customHolidayMap,
        );
        return [...summary.overdueOrders, ...summary.approachingOrders].slice(0, 6);
    }, [productionHolidays, productionOrders]);

    const jumpToProductionCalendar = (orderId?: string) => {
        if (orderId) {
            setCalendarOrderRequest({ orderId, nonce: Date.now() });
        }
        document
            .getElementById('production-calendar-section')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const electricityAlerts = React.useMemo(
        () => getElectricityAlerts(electricityMeters),
        [electricityMeters],
    );

    const handleHeroMarkMeterPaid = async (meter: IElectricityMeter) => {
        try {
            await markElectricityBillPaid(meter._id);
            showToast(`${meter.meter_name} bill marked as PAID`, 'success');
            await refreshElectricityMeters();
        } catch (err: any) {
            showToast(extractApiErrorMessage(err, 'Failed to mark bill paid'), 'error');
        }
    };

    const today = new Date();
    const todayReset = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const birthdaySummary = React.useMemo(() => {
        // Offset by 4 hours so late-night (12AM-4AM) is still considered the previous business day
        const businessToday = new Date(Date.now() - 4 * 60 * 60 * 1000);
        return findNearestUpcomingBirthdays(attendanceStats.details, businessToday);
    }, [attendanceStats.details]);

    const birthdaysToday = birthdaySummary.birthdaysToday;
    const nearestUpcomingBirthdays = birthdaySummary.nearestUpcoming;
    const nearestBirthdayMap = React.useMemo(() => {
        const map = new Map<string, { daysLeft: number; formattedDate: string; countdownLabel: string; shortBadgeLabel: string }>();
        for (const item of birthdaysToday) {
            if (item.employee.id) map.set(item.employee.id, item);
        }
        for (const item of nearestUpcomingBirthdays) {
            if (item.employee.id && !map.has(item.employee.id)) {
                map.set(item.employee.id, item);
            }
        }
        return map;
    }, [birthdaysToday, nearestUpcomingBirthdays]);

    const nextHoliday =
        INDIAN_HOLIDAYS.find((h) => {
            const parsed = parseLocalDateKey(h.date);
            return parsed !== null && parsed >= todayReset;
        }) || INDIAN_HOLIDAYS[0];
    const nextHolidayDate = parseLocalDateKey(nextHoliday.date) || todayReset;
    const daysUntilHoliday = Math.max(0, getDaysUntilLocalDate(nextHoliday.date, todayReset) ?? 0);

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
            
            {/* Greeting Header */}
            <DashboardHeroHeader
                firstName={user?.first_name}
                today={today}
            />

            {/* Dismissible Production Due Alerts directly under Good Morning (reappears after 1 hour) */}
            {!dueAlertDismissed && !productionLoading && productionReminderItems.length > 0 && (
                <ProductionDueAlertBanner
                    variant="hero"
                    items={productionReminderItems}
                    onSelectOrder={(order) => jumpToProductionCalendar(order._id)}
                    onJumpToCalendar={() => jumpToProductionCalendar()}
                    onDismiss={handleDismissDueAlerts}
                />
            )}

            {/* Big Actionable Electricity Alert Banner directly under Good Morning */}
            {!electricityAlertDismissed && electricityAlerts.length > 0 && (
                <ElectricityHeroAlertBanner
                    alerts={electricityAlerts}
                    onMarkPaid={handleHeroMarkMeterPaid}
                    onLogNewBill={setHeroLogBillMeter}
                    onJumpToSection={() => {
                        document
                            .getElementById('electricity-bills-section')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    onDismiss={handleDismissElectricityAlerts}
                />
            )}

            {/* Birthday Banners */}
            {birthdaysToday.map(({ employee: emp, formattedDate }, i) => {
                const firstName = emp.name.split(' ')[0];
                const message = `Happy Birthday ${firstName}! Wishing you a fantastic day filled with joy and a wonderful year ahead from all of us!`;
                const whatsappUrl = emp.mobile_number ? `https://wa.me/${emp.mobile_number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}` : '#';

                return (
                <div key={`bday-${emp.id || i}`} className="mb-6 bg-white dark:bg-dark-card rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col sm:flex-row justify-between relative overflow-hidden group">
                    <div className="flex items-stretch gap-6 relative z-10 w-full">
                        <div className="relative w-[160px] shrink-0 bg-slate-100 dark:bg-dark-hover">
                            <LazyAvatar
                                employeeId={emp.id}
                                name={emp.name}
                                src={emp.profile_picture}
                                size={160}
                                variant="simple"
                                shape="square"
                                className="absolute inset-0 !w-full !h-full object-cover object-top"
                            />
                            <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-white dark:from-dark-card to-transparent"></div>
                        </div>
                        
                        <div className="py-6 flex-1 flex flex-col justify-center">
                            <div className="inline-flex items-center gap-1.5 mb-1.5">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-dark-border">
                                    <Cake className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                    <span>Birthday · {formattedDate}</span>
                                </span>
                            </div>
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
                            <div className="h-8 w-24 bg-slate-200 dark:bg-dark-hover animate-pulse rounded"></div>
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
                            <div className="h-8 w-24 bg-slate-200 dark:bg-dark-hover animate-pulse rounded mt-1"></div>
                        ) : (
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">₹{totalBonus.toLocaleString()}</p>
                        )}
                        <p className="text-[11px] text-slate-400 dark:text-dark-muted font-medium mt-2">
                            Accumulated {selectedYear?.name || 'Active Year'}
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

                {/* Column 5: Bank Status Card */}
                <BankStatusCard />

                {/* Daily Attendance Card (Full Width Across All 5 Columns) */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-border flex flex-col md:col-span-3 lg:col-span-5 shrink-0 relative overflow-hidden self-start h-auto">
                    <div className="flex flex-wrap justify-between items-end gap-3 mb-5 shrink-0 px-2">
                        <div>
                            <h3 className="text-zinc-800 dark:text-white font-light text-[22px] tracking-tight">Daily <span className="font-bold">Attendance</span></h3>
                            <p className="text-[11px] font-medium text-slate-400 dark:text-dark-muted mt-0.5">
                                Tap an employee to log Clock-In, or tap again to log Clock-Out
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                            {nearestUpcomingBirthdays.length > 0 && (
                                <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 dark:text-dark-muted tabular-nums">
                                    <Cake className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>
                                        Next birthday:{' '}
                                        <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                                            {nearestUpcomingBirthdays.map(b => b.employee.name.split(' ')[0]).join(', ')}
                                        </span>{' '}
                                        · {nearestUpcomingBirthdays[0].formattedDate} · {nearestUpcomingBirthdays[0].countdownLabel}
                                    </span>
                                    <span className="hidden sm:inline-block h-3 w-px bg-slate-200 dark:bg-dark-border ml-2" aria-hidden />
                                </div>
                            )}
                            {(() => {
                                const counts =
                                    attendanceStats.details.length > 0
                                        ? summarizeAttendanceCounts(attendanceStats.details)
                                        : {
                                              onFloor: attendanceStats.present,
                                              clockedOut: 0,
                                              absent: attendanceStats.absent,
                                              presentTotal: attendanceStats.present,
                                          };
                                return (
                                    <>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-400">
                                                {counts.onFloor} {counts.clockedOut > 0 ? 'ON FLOOR' : 'PRESENT'}
                                            </span>
                                        </div>
                                        {counts.clockedOut > 0 && (
                                            <div className="flex items-center gap-2">
                                                <span className="text-[12px] font-bold text-slate-500 dark:text-slate-300">
                                                    {counts.clockedOut} CLOCKED OUT
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-2">
                                            <span className="text-[12px] font-bold text-zinc-400 dark:text-zinc-400">
                                                {counts.absent} ABSENT
                                            </span>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    </div>
                    
                    <div className="grid grid-flow-col auto-cols-[minmax(112px,1fr)] gap-3 lg:gap-[2%] overflow-x-auto pb-2 pt-1 px-2">
                        {sortAttendanceEmployees(attendanceStats.details).map((emp, i) => {
                            const attendanceState = getEmployeeAttendanceState(emp);
                            const isPresent = emp.status === 'Present';
                            const isActiveOnFloor = attendanceState === 'PRESENT';
                            const isClockedOut = attendanceState === 'CLOCK_OUT';
                            const nameParts = (emp.name || '').split(' ');
                            const firstName = nameParts[0] || '';
                            const lastName = nameParts.slice(1).join(' ');
                            const cleanRole = (emp.role || '').trim();
                            
                            const birthdayBadge = emp.id ? nearestBirthdayMap.get(emp.id) : undefined;
                            const isBirthdayToday = birthdayBadge?.daysLeft === 0;

                            return (
                                <button
                                    key={emp.id || `${emp.name}-${i}`}
                                    type="button"
                                    onClick={() => setClockInTarget(emp)}
                                    title={
                                        [
                                            !isPresent || emp.punchIn === '-'
                                                ? `Click to log today's clock-in time for ${emp.name}`
                                                : isClockedOut
                                                ? `Clocked out (${formatTime12Hour(emp.punchIn, emp.punchIn)} – ${formatTime12Hour(emp.punchOut!, emp.punchOut!)}) — click to update attendance for ${emp.name}`
                                                : `Clocked in at ${formatTime12Hour(emp.punchIn, emp.punchIn)} — click to log clock-out time for ${emp.name}`,
                                            birthdayBadge
                                                ? `Birthday: ${birthdayBadge.formattedDate} (${birthdayBadge.countdownLabel})`
                                                : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' | ')
                                    }
                                    className="relative w-full min-w-0 h-[220px] bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 shadow-sm flex flex-col overflow-hidden text-left cursor-pointer hover:ring-2 hover:ring-primary/70 dark:hover:ring-blue-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all"
                                >
                                    
                                    {birthdayBadge && (
                                        <div
                                            className={`absolute top-2 right-2 z-20 px-1.5 py-0.5 flex items-center gap-1 text-[9px] font-bold tracking-[0.08em] uppercase leading-none tabular-nums shadow-xs ${
                                                isBirthdayToday
                                                    ? 'bg-primary text-white'
                                                    : 'bg-white/95 dark:bg-neutral-900/95 text-zinc-800 dark:text-zinc-100 border border-slate-200 dark:border-white/15'
                                            }`}
                                        >
                                            <Cake className="w-2.5 h-2.5 shrink-0" strokeWidth={2} />
                                            <span>{birthdayBadge.shortBadgeLabel}</span>
                                        </div>
                                    )}

                                    {/* Photo filling till top */}
                                    <div className="absolute top-0 inset-x-0 bottom-[28px] z-0 overflow-hidden bg-slate-100 dark:bg-dark-hover">
                                        {/* Blurred Background to seamlessly fill any empty edges */}
                                        <LazyAvatar 
                                            employeeId={emp.id} 
                                            name={emp.name} 
                                            src={emp.profile_picture}
                                            size={50} 
                                            variant="simple"
                                            shape="square" 
                                            className={`absolute inset-0 !w-full !h-full object-cover blur-lg scale-110 transition-opacity ${isActiveOnFloor ? 'opacity-50' : 'grayscale opacity-20'}`} 
                                        />
                                        
                                        {/* Main Photo */}
                                        <LazyAvatar 
                                            employeeId={emp.id} 
                                            name={emp.name} 
                                            src={emp.profile_picture}
                                            size={220} 
                                            variant="simple"
                                            shape="square" 
                                            className={`absolute inset-0 !w-full !h-full object-cover object-top contrast-125 mix-blend-multiply dark:mix-blend-normal ${isActiveOnFloor ? 'opacity-100' : 'grayscale opacity-45'}`} 
                                        />
                                        
                                        {/* Gradient to ensure text readability */}
                                        <div className="absolute inset-0 bg-gradient-to-b from-white/80 via-white/20 to-transparent dark:from-black/80 dark:via-black/25 dark:to-transparent"></div>
                                    </div>

                                    {/* Text Section */}
                                    <div className={`pt-2.5 px-2.5 relative z-10 pointer-events-none ${birthdayBadge ? 'pr-12' : ''}`}>
                                        <div className="flex flex-col text-zinc-900 dark:text-white leading-[1.1] tracking-tighter mb-1 drop-shadow-sm">
                                            <span className="text-[14px] font-bold truncate">{firstName}</span>
                                            <span className="text-[14px] font-bold truncate">{lastName}</span>
                                        </div>
                                        {cleanRole && cleanRole !== '-' && (
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-2.5 h-[1.5px] bg-zinc-500 shrink-0"></div>
                                                <span className="text-zinc-600 dark:text-zinc-300 font-bold text-[9px] italic truncate">{cleanRole}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Vertical Text */}
                                    <div
                                        className={`absolute left-2.5 bottom-[37px] -rotate-90 origin-left text-zinc-500 dark:text-zinc-400 font-bold text-[9px] whitespace-nowrap z-10 pointer-events-none ${
                                            isPresent && emp.punchOut && emp.punchOut !== '-'
                                                ? 'tracking-[0.08em] max-w-[130px] truncate'
                                                : 'tracking-[0.2em]'
                                        }`}
                                    >
                                        {isPresent && emp.punchIn !== '-'
                                            ? emp.punchOut && emp.punchOut !== '-'
                                                ? `${formatTime12Hour(emp.punchIn, emp.punchIn)} – ${formatTime12Hour(emp.punchOut, emp.punchOut)}`
                                                : `IN: ${formatTime12Hour(emp.punchIn, emp.punchIn)}`
                                            : 'STATUS'}
                                    </div>

                                    {/* Bottom Block */}
                                    <div
                                        className={`absolute bottom-0 inset-x-0 h-[28px] flex items-center justify-center text-white tracking-[0.2em] text-[9px] font-bold z-20 ${
                                            isActiveOnFloor
                                                ? 'bg-emerald-500'
                                                : isClockedOut
                                                ? 'bg-slate-600 dark:bg-slate-700'
                                                : 'bg-neutral-900'
                                        }`}
                                    >
                                        {isActiveOnFloor
                                            ? 'PRESENT'
                                            : isClockedOut
                                            ? 'CLOCK OUT'
                                            : 'ABSENT'}
                                    </div>
                                </button>
                            );
                        })}
                        {attendanceStats.details.length === 0 && isRefreshing && (
                            <>
                                {Array.from({ length: 8 }).map((_, idx) => (
                                    <div key={idx} className="relative w-full min-w-0 h-[220px] bg-slate-100 dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 shadow-sm flex flex-col overflow-hidden animate-pulse">
                                        <div className="absolute top-0 inset-x-0 bottom-[28px] bg-slate-200/70 dark:bg-dark-hover" />
                                        <div className="pt-2.5 px-2.5 relative z-10 flex flex-col gap-1.5">
                                            <div className="h-3.5 w-18 bg-slate-300 dark:bg-zinc-700 rounded" />
                                            <div className="h-3.5 w-14 bg-slate-300 dark:bg-zinc-700 rounded" />
                                            <div className="h-2.5 w-12 bg-slate-200 dark:bg-zinc-800 rounded mt-1" />
                                        </div>
                                        <div className="absolute bottom-0 inset-x-0 h-[28px] bg-slate-300/80 dark:bg-zinc-800" />
                                    </div>
                                ))}
                            </>
                        )}
                        {attendanceStats.details.length === 0 && !isRefreshing && (
                            <div className="col-span-full w-full text-center text-zinc-400 py-12 text-[14px] font-medium">No attendance records found</div>
                        )}
                    </div>
                </div>

            </div>

            {/* Operations Section: To Do List (40%), Daily Cash Bag (35%) & Courier Rate (25%) */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,40fr)_minmax(0,35fr)_minmax(0,25fr)] gap-5 mb-8 items-stretch">
                <div className="min-w-0">
                    <FactoryLogWidget />
                </div>
                <div className="min-w-0">
                    <DailyCashWidget />
                </div>
                <div className="min-w-0">
                    <CourierRateWidget />
                </div>
            </div>

            {/* Production Calendar & Delivery Countdown Section */}
            <ProductionCalendarWidget
                externalOrders={productionOrders}
                externalHolidays={productionHolidays}
                isExternalLoading={productionLoading}
                externalLoadError={productionError}
                onExternalRefresh={() => refreshProductionOverview(true)}
                selectedOrderRequest={calendarOrderRequest}
            />

            {/* Vehicle Insurance & Fleet Compliance Section */}
            <VehicleInsuranceWidget
                externalMeters={electricityMeters}
                onExternalMetersRefresh={refreshElectricityMeters}
            />

            <LogElectricityBillModal
                isOpen={!!heroLogBillMeter}
                meter={heroLogBillMeter}
                onClose={() => setHeroLogBillMeter(null)}
                onSuccess={refreshElectricityMeters}
            />

            {/* Quick Click-to-Clock-In / Clock-Out Modal */}
            <DailyClockInModal
                employee={clockInTarget}
                onClose={() => setClockInTarget(null)}
                onSaved={(employeeId, punchType, savedTimeHHmm) => {
                    // Apply immediate optimistic UI update so modal closes without waiting on full dashboard analytics
                    setAttendanceStats(prev => {
                        const updatedDetails = sortAttendanceEmployees(
                            prev.details.map(emp => {
                                if (emp.id !== employeeId) return emp;
                                return punchType === 'IN'
                                    ? { ...emp, status: 'Present', punchIn: savedTimeHHmm }
                                    : { ...emp, status: 'Present', punchOut: savedTimeHHmm };
                            })
                        );
                        const counts = summarizeAttendanceCounts(updatedDetails);
                        const nextStats = {
                            ...prev,
                            present: counts.presentTotal,
                            absent: counts.absent,
                            details: updatedDetails
                        };
                        try {
                            localStorage.setItem('dashboard_attendanceStats', JSON.stringify(nextStats));
                        } catch {
                            // storage quota safe
                        }
                        return nextStats;
                    });
                    void fetchStats();
                }}
            />
        </div>
    );
};
