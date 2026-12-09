import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import {
    addDaysIso,
    buildCustomHolidayMap,
    buildMonthGridCells,
    buildOrderColorMap,
    computeProductionCalendarSummary,
    formatDisplayDate,
    formatShortDate,
    getOrderColorTheme,
    getOrderCountdown,
    ORDER_COLOR_PALETTE,
    orderCoversDate,
    resolveDayHolidays,
    resolveHolidayVisualStyle,
    toLocalIsoDate
} from './productionCalendarUtils';
import {
    deleteProductionOrder,
    extractApiErrorMessage,
    getProductionOverview,
    updateProductionOrder
} from './productionCalendar.service';
import { ProductionOrderFormPanel } from './ProductionOrderFormPanel';
import { ProductionOrderDetailPanel } from './ProductionOrderDetailPanel';
import { FactoryHolidayPanel } from './FactoryHolidayPanel';
import { HolidayIcon } from './HolidayIcon';
import type {
    FactoryHoliday,
    OrderUrgencyLevel,
    OrderWithCountdown,
    ProductionOrder
} from './productionCalendar.types';

type DeadlineFilterTab = 'UPCOMING' | 'DUE_THIS_WEEK' | 'OVERDUE' | 'COMPLETED';
type RightPanelMode = 'DEADLINES' | 'DAY' | 'DETAIL' | 'FORM' | 'HOLIDAYS';

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const COUNTDOWN_PILL_STYLE: Record<OrderUrgencyLevel, string> = {
    OVERDUE:
        'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
    DUE_TODAY:
        'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    APPROACHING:
        'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    SCHEDULED:
        'bg-blue-50 text-primary border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
    COMPLETED:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
};

export const ProductionCalendarWidget: React.FC = () => {
    const { showToast } = useToast();
    const rightPanelRef = useRef<HTMLDivElement>(null);

    const todayStr = useMemo(() => toLocalIsoDate(new Date()), []);
    const [viewMonthDate, setViewMonthDate] = useState<Date>(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [selectedDateStr, setSelectedDateStr] = useState<string>(todayStr);
    const [activeFilter, setActiveFilter] = useState<DeadlineFilterTab>('UPCOMING');
    const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('DEADLINES');
    const [returnMode, setReturnMode] = useState<'DEADLINES' | 'DAY'>('DEADLINES');

    const [orders, setOrders] = useState<ProductionOrder[]>([]);
    const [holidays, setHolidays] = useState<FactoryHoliday[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [editingOrder, setEditingOrder] = useState<ProductionOrder | null>(null);

    const fetchOverview = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError(null);
            const data = await getProductionOverview();
            setOrders(data.orders || []);
            setHolidays(data.holidays || []);
        } catch (err) {
            setLoadError(extractApiErrorMessage(err, 'Unable to load production calendar.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchOverview();
    }, [fetchOverview]);

    const scrollPanelIntoViewOnMobile = useCallback(() => {
        if (typeof window !== 'undefined' && window.innerWidth < 1280) {
            rightPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, []);

    const selectedOrder = useMemo(
        () => orders.find((o) => o._id === selectedOrderId) || null,
        [orders, selectedOrderId]
    );

    const customHolidayMap = useMemo(() => buildCustomHolidayMap(holidays), [holidays]);

    const orderColorMap = useMemo(() => buildOrderColorMap(orders), [orders]);

    const summary = useMemo(
        () => computeProductionCalendarSummary(orders, todayStr, customHolidayMap),
        [orders, todayStr, customHolidayMap]
    );

    const viewYear = viewMonthDate.getFullYear();
    const viewMonthIndex = viewMonthDate.getMonth();
    const monthTitle = viewMonthDate.toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric'
    });

    const calendarCells = useMemo(
        () => buildMonthGridCells(viewYear, viewMonthIndex),
        [viewYear, viewMonthIndex]
    );

    const selectedDateHolidayInfo = useMemo(
        () => resolveDayHolidays(selectedDateStr, customHolidayMap),
        [selectedDateStr, customHolidayMap]
    );

    const selectedDateOrders = useMemo<OrderWithCountdown[]>(() => {
        return orders
            .filter((order) => orderCoversDate(order, selectedDateStr))
            .map((order) => ({
                order,
                countdown: getOrderCountdown(order, todayStr, customHolidayMap)
            }))
            .sort((a, b) => {
                const aDueHere = a.order.expected_completion_date === selectedDateStr ? 0 : 1;
                const bDueHere = b.order.expected_completion_date === selectedDateStr ? 0 : 1;
                if (aDueHere !== bDueHere) return aDueHere - bDueHere;
                if (a.order.status !== b.order.status) {
                    return a.order.status === 'ACTIVE' ? -1 : 1;
                }
                return a.order.expected_completion_date.localeCompare(
                    b.order.expected_completion_date
                );
            });
    }, [orders, selectedDateStr, todayStr, customHolidayMap]);

    const filteredListOrders = useMemo<OrderWithCountdown[]>(() => {
        if (activeFilter === 'OVERDUE') {
            return summary.overdueOrders;
        }
        if (activeFilter === 'COMPLETED') {
            return orders
                .filter((o) => o.status === 'COMPLETED')
                .map((order) => ({
                    order,
                    countdown: getOrderCountdown(order, todayStr, customHolidayMap)
                }))
                .sort((a, b) =>
                    b.order.expected_completion_date.localeCompare(a.order.expected_completion_date)
                );
        }
        if (activeFilter === 'DUE_THIS_WEEK') {
            const weekWindowEndStr = addDaysIso(todayStr, 6);
            return summary.upcomingDeadlines.filter(
                (item) =>
                    item.order.expected_completion_date >= todayStr &&
                    item.order.expected_completion_date <= weekWindowEndStr
            );
        }
        return summary.upcomingDeadlines;
    }, [activeFilter, orders, summary, todayStr, customHolidayMap]);

    const handlePrevMonth = () => {
        setViewMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setViewMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const handleJumpToToday = () => {
        const now = new Date();
        setViewMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
        setSelectedDateStr(todayStr);
        setRightPanelMode('DAY');
        setReturnMode('DAY');
    };

    const handleSelectCalendarDate = (dateStr: string) => {
        setSelectedDateStr(dateStr);
        setReturnMode('DAY');
        setRightPanelMode('DAY');
        scrollPanelIntoViewOnMobile();
    };

    const handleOpenOrderDetail = (
        order: ProductionOrder,
        origin: 'DEADLINES' | 'DAY' = rightPanelMode === 'DAY' ? 'DAY' : 'DEADLINES'
    ) => {
        setReturnMode(origin);
        setSelectedOrderId(order._id);
        setRightPanelMode('DETAIL');
        scrollPanelIntoViewOnMobile();
    };

    const handleOpenAddOrder = () => {
        setEditingOrder(null);
        setRightPanelMode('FORM');
        scrollPanelIntoViewOnMobile();
    };

    const handleOpenEditOrder = (order: ProductionOrder) => {
        setEditingOrder(order);
        setRightPanelMode('FORM');
        scrollPanelIntoViewOnMobile();
    };

    const handleOpenHolidays = () => {
        setRightPanelMode((prev) => (prev === 'HOLIDAYS' ? 'DEADLINES' : 'HOLIDAYS'));
        scrollPanelIntoViewOnMobile();
    };

    const handleSelectSummaryFilter = (filter: DeadlineFilterTab) => {
        setActiveFilter((prev) => (prev === filter ? 'UPCOMING' : filter));
        setReturnMode('DEADLINES');
        setRightPanelMode('DEADLINES');
    };

    const handleOrderSaved = (savedOrder: ProductionOrder, isEdit: boolean) => {
        showToast(
            isEdit
                ? `Updated schedule for ${savedOrder.customer_name}`
                : `Scheduled order for ${savedOrder.customer_name}`,
            'success'
        );
        setSelectedDateStr(savedOrder.expected_completion_date);
        setSelectedOrderId(savedOrder._id);
        setEditingOrder(null);
        setRightPanelMode('DETAIL');
        fetchOverview();
    };

    const handleDeleteOrder = async (order: ProductionOrder) => {
        try {
            await deleteProductionOrder(order._id);
            showToast(`Deleted order for ${order.customer_name}`, 'success');
            if (selectedOrderId === order._id) {
                setSelectedOrderId(null);
                setRightPanelMode(returnMode);
            }
            fetchOverview();
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to delete production order'), 'error');
        }
    };

    const handleToggleOrderStatus = async (order: ProductionOrder) => {
        const nextStatus = order.status === 'COMPLETED' ? 'ACTIVE' : 'COMPLETED';
        try {
            const updated = await updateProductionOrder(order._id, { status: nextStatus });
            setSelectedOrderId(updated._id);
            showToast(
                nextStatus === 'COMPLETED'
                    ? `Marked ${order.customer_name} completed`
                    : `Reopened order for ${order.customer_name}`,
                'success'
            );
            fetchOverview();
        } catch (err) {
            showToast(extractApiErrorMessage(err, 'Failed to update order status'), 'error');
        }
    };

    const reminderItems = useMemo(() => {
        const merged = [...summary.overdueOrders, ...summary.approachingOrders];
        return merged.slice(0, 4);
    }, [summary]);

    return (
        <section
            aria-label="Production Calendar"
            className="bg-white dark:bg-dark-card rounded-2xl border border-gray-200/80 dark:border-dark-border shadow-sm p-3.5 sm:p-4 mb-6"
        >
            {/* Compact Header + Slim KPI Summary Pills */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 mb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-blue-950/60 text-primary dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Icons.Calendar className="w-4 h-4" />
                    </div>
                    <div>
                        <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-dark-text leading-tight">
                            Production Calendar
                        </h2>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            Countdowns skip Sundays, National, Gujarat &amp; custom factory holidays
                        </p>
                    </div>
                </div>

                {/* Compact KPI Chips + Primary Actions */}
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => handleSelectSummaryFilter('DUE_THIS_WEEK')}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                            rightPanelMode === 'DEADLINES' && activeFilter === 'DUE_THIS_WEEK'
                                ? 'border-primary bg-blue-50/70 dark:bg-blue-950/40 text-primary dark:text-blue-300'
                                : 'border-gray-200 dark:border-dark-border bg-gray-50/70 dark:bg-dark-bg/70 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-slate-600'
                        }`}
                    >
                        <span className="w-2 h-2 rounded-full bg-primary" />
                        <span>Due Week</span>
                        <span className="font-mono font-extrabold text-sm">
                            {String(summary.dueThisWeekCount).padStart(2, '0')}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSelectSummaryFilter('OVERDUE')}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                            rightPanelMode === 'DEADLINES' && activeFilter === 'OVERDUE'
                                ? 'border-red-500 bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                : 'border-gray-200 dark:border-dark-border bg-gray-50/70 dark:bg-dark-bg/70 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-slate-600'
                        }`}
                    >
                        <span
                            className={`w-2 h-2 rounded-full ${
                                summary.overdueCount > 0
                                    ? 'bg-red-500 animate-pulse'
                                    : 'bg-gray-300 dark:bg-gray-600'
                            }`}
                        />
                        <span>Overdue</span>
                        <span
                            className={`font-mono font-extrabold text-sm ${
                                summary.overdueCount > 0 ? 'text-red-600 dark:text-red-400' : ''
                            }`}
                        >
                            {String(summary.overdueCount).padStart(2, '0')}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSelectSummaryFilter('COMPLETED')}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                            rightPanelMode === 'DEADLINES' && activeFilter === 'COMPLETED'
                                ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-gray-200 dark:border-dark-border bg-gray-50/70 dark:bg-dark-bg/70 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-slate-600'
                        }`}
                    >
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Completed</span>
                        <span className="font-mono font-extrabold text-sm text-emerald-700 dark:text-emerald-400">
                            {String(summary.completedCount).padStart(2, '0')}
                        </span>
                    </button>

                    <div className="hidden sm:block w-px h-5 bg-gray-200 dark:bg-dark-border mx-0.5" />

                    <button
                        type="button"
                        onClick={handleOpenHolidays}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors inline-flex items-center gap-1.5 ${
                            rightPanelMode === 'HOLIDAYS'
                                ? 'border-violet-400 bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-700'
                                : 'border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-dark-border/50'
                        }`}
                    >
                        <Icons.Landmark className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                        <span>Holidays</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleOpenAddOrder}
                        className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-primary hover:bg-primary-hover text-white shadow-xs transition-colors inline-flex items-center gap-1.5"
                    >
                        <Icons.Plus className="w-3.5 h-3.5" />
                        <span>Add Order</span>
                    </button>
                </div>
            </div>

            {/* Slim In-dashboard Reminders Strip */}
            {!loading && reminderItems.length > 0 && (
                <div className="mb-3 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                            <Icons.Bell className="w-3.5 h-3.5" />
                            <span>Due Alerts:</span>
                        </span>
                        {reminderItems.map(({ order, countdown }) => (
                            <button
                                key={order._id}
                                type="button"
                                onClick={() => handleOpenOrderDetail(order, 'DEADLINES')}
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-xs font-semibold transition-transform hover:scale-[1.01] ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                            >
                                <span className="font-mono font-bold">
                                    {countdown.urgency === 'OVERDUE'
                                        ? `${countdown.paddedCountdown}d late`
                                        : countdown.urgency === 'DUE_TODAY'
                                        ? 'Due Today'
                                        : `${countdown.paddedCountdown}d`}
                                </span>
                                <span className="text-gray-400 dark:text-gray-500">·</span>
                                <span className="truncate max-w-[150px]">{order.customer_name}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {loadError ? (
                <div className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                        {loadError}
                    </span>
                    <button
                        type="button"
                        onClick={fetchOverview}
                        className="px-3 py-1 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] 2xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-stretch">
                    {/* Left: Spacious Wide Monthly Calendar ONLY */}
                    <div className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-white dark:bg-dark-card p-3.5 sm:p-4 flex flex-col justify-between">
                        <div>
                            {/* Calendar Navigation */}
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handlePrevMonth}
                                        aria-label="Previous month"
                                        className="p-1.5 rounded-lg border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border/50 transition-colors"
                                    >
                                        <Icons.ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-dark-text min-w-[156px] text-center">
                                        {monthTitle}
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={handleNextMonth}
                                        aria-label="Next month"
                                        className="p-1.5 rounded-lg border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border/50 transition-colors"
                                    >
                                        <Icons.ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleJumpToToday}
                                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-dark-card dark:hover:bg-dark-border text-gray-700 dark:text-gray-200 transition-colors"
                                >
                                    Today
                                </button>
                            </div>

                            {/* Weekday Headers */}
                            <div className="grid grid-cols-7 gap-2 mb-1.5">
                                {WEEKDAY_HEADERS.map((day, idx) => (
                                    <div
                                        key={day}
                                        className={`text-center text-xs font-bold py-1 ${
                                            idx === 0
                                                ? 'text-rose-500 dark:text-rose-400'
                                                : 'text-gray-500 dark:text-gray-400'
                                        }`}
                                    >
                                        {day}
                                    </div>
                                ))}
                            </div>

                            {/* Monthly Calendar Grid (Spacious Tiles + Large Readable Date Text) */}
                            <div className="grid grid-cols-7 gap-2">
                                {calendarCells.map((cell) => {
                                    const holidayInfo = resolveDayHolidays(
                                        cell.dateStr,
                                        customHolidayMap
                                    );
                                    const dayOrders = orders.filter((order) =>
                                        orderCoversDate(order, cell.dateStr)
                                    );
                                    const activeSpanOrders = dayOrders
                                        .filter((o) => o.status === 'ACTIVE')
                                        .sort((a, b) => {
                                            if (a.start_date !== b.start_date) {
                                                return a.start_date.localeCompare(b.start_date);
                                            }
                                            return a._id.localeCompare(b._id);
                                        });
                                    const dueHereOrders = dayOrders.filter(
                                        (o) => o.expected_completion_date === cell.dateStr
                                    );
                                    const hasOverdueDueHere = dueHereOrders.some(
                                        (o) =>
                                            o.status === 'ACTIVE' &&
                                            o.expected_completion_date < todayStr
                                    );
                                    const hasActiveDueHere = dueHereOrders.some(
                                        (o) =>
                                            o.status === 'ACTIVE' &&
                                            o.expected_completion_date >= todayStr
                                    );

                                    const isToday = cell.dateStr === todayStr;
                                    const isSelected =
                                        rightPanelMode === 'DAY' && cell.dateStr === selectedDateStr;
                                    const primaryHolidayLabel = holidayInfo.labels[0] || '';
                                    const holidayTheme = primaryHolidayLabel
                                        ? resolveHolidayVisualStyle(
                                              primaryHolidayLabel,
                                              Boolean(holidayInfo.customHoliday)
                                          )
                                        : null;

                                    let cellBg = 'bg-white dark:bg-dark-bg/55 border-gray-200/75 dark:border-dark-border';
                                    if (isToday) {
                                        cellBg =
                                            'bg-primary text-white border-primary dark:bg-blue-600 dark:text-white dark:border-blue-500 shadow-sm shadow-primary/25';
                                    } else if (!cell.inCurrentMonth) {
                                        cellBg = 'bg-gray-50/60 dark:bg-dark-bg/25 border-gray-100 dark:border-dark-border/60 opacity-45';
                                    } else if (holidayTheme) {
                                        cellBg = holidayTheme.cellBgClass;
                                    } else if (holidayInfo.isSunday) {
                                        cellBg = 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40';
                                    }

                                    const tooltipParts: string[] = [];
                                    if (isToday) {
                                        tooltipParts.push('Today');
                                    }
                                    if (holidayInfo.labels.length > 0) {
                                        tooltipParts.push(...holidayInfo.labels);
                                    } else if (holidayInfo.isSunday) {
                                        tooltipParts.push('Sunday (Off)');
                                    }
                                    if (dayOrders.length > 0) {
                                        tooltipParts.push(
                                            `${dayOrders.length} scheduled ${dayOrders.length === 1 ? 'order' : 'orders'}`
                                        );
                                    }

                                    return (
                                        <button
                                            key={cell.dateStr}
                                            type="button"
                                            title={tooltipParts.join(' · ')}
                                            onClick={() => handleSelectCalendarDate(cell.dateStr)}
                                            className={`relative min-h-[76px] sm:min-h-[84px] p-2 sm:p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${cellBg} ${
                                                isSelected
                                                    ? isToday
                                                        ? 'ring-2 ring-sky-400 dark:ring-sky-300 ring-offset-1 dark:ring-offset-dark-card z-10'
                                                        : 'ring-2 ring-primary ring-offset-1 dark:ring-offset-dark-card z-10'
                                                    : isToday
                                                    ? ''
                                                    : 'hover:border-gray-300 dark:hover:border-gray-500'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-1 w-full">
                                                <span
                                                    className={`font-['Outfit',sans-serif] tabular-nums text-xl sm:text-[22px] font-bold leading-none tracking-tight ${
                                                        isToday
                                                            ? 'text-white'
                                                            : holidayInfo.isSunday
                                                            ? 'text-rose-600 dark:text-rose-400'
                                                            : 'text-slate-900 dark:text-white'
                                                    }`}
                                                >
                                                    {cell.dayNumber}
                                                </span>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {holidayTheme && (
                                                        <span
                                                            className={`inline-flex items-center justify-center rounded-lg ${
                                                                isToday ? 'bg-white/95 p-0.5' : ''
                                                            }`}
                                                        >
                                                            <HolidayIcon
                                                                iconKey={holidayTheme.iconKey}
                                                                className="w-5 h-5 sm:w-6 sm:h-6"
                                                            />
                                                        </span>
                                                    )}
                                                    {dueHereOrders.length > 0 && (
                                                        <span
                                                            className={`px-2 py-0.5 rounded-lg text-xs font-black uppercase tracking-wide leading-tight shadow-2xs ${
                                                                hasOverdueDueHere
                                                                    ? 'bg-red-600 text-white'
                                                                    : hasActiveDueHere
                                                                    ? 'bg-amber-500 text-white'
                                                                    : 'bg-emerald-600 text-white'
                                                            }`}
                                                        >
                                                            Due
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="mt-auto pt-1.5 space-y-1 w-full">
                                                {holidayTheme && primaryHolidayLabel && (
                                                    <div
                                                        className={`truncate text-[10px] font-bold px-1.5 py-0.5 rounded-md leading-tight ${holidayTheme.badgeClass}`}
                                                    >
                                                        {primaryHolidayLabel}
                                                    </div>
                                                )}

                                                {activeSpanOrders.length > 0 && (
                                                    <>
                                                        {/* Desktop/Tablet: Named color-coded order pills */}
                                                        <div className="hidden sm:flex flex-col gap-1">
                                                            {activeSpanOrders.slice(0, 2).map((order) => {
                                                                const theme = getOrderColorTheme(orderColorMap, order._id);
                                                                const isDueThisDay = order.expected_completion_date === cell.dateStr;
                                                                return (
                                                                    <div
                                                                        key={order._id}
                                                                        className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold leading-tight ${
                                                                            isToday ? theme.onTodayPillClass : theme.pillClass
                                                                        }`}
                                                                    >
                                                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme.dotClass}`} />
                                                                        <span className="truncate flex-1">{order.customer_name}</span>
                                                                        {isDueThisDay && (
                                                                            <span className="text-[8px] font-black uppercase tracking-tight opacity-80 shrink-0">
                                                                                Due
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                            {activeSpanOrders.length > 2 && (
                                                                <span
                                                                    className={`text-[10px] font-bold px-1 leading-none ${
                                                                        isToday
                                                                            ? 'text-white/90'
                                                                            : 'text-slate-500 dark:text-slate-400'
                                                                    }`}
                                                                >
                                                                    +{activeSpanOrders.length - 2} more
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Mobile: Distinct thick per-order colored pill strips */}
                                                        <div className="flex sm:hidden items-center gap-1">
                                                            <div className="flex flex-col gap-0.5 flex-1">
                                                                {activeSpanOrders.slice(0, 3).map((order) => {
                                                                    const theme = getOrderColorTheme(orderColorMap, order._id);
                                                                    return (
                                                                        <span
                                                                            key={order._id}
                                                                            className={`h-1.5 w-full rounded-full ${theme.chipBarClass} ${
                                                                                isToday ? 'ring-1 ring-white/90' : ''
                                                                            }`}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>
                                                            {activeSpanOrders.length > 3 && (
                                                                <span
                                                                    className={`text-[9px] font-extrabold leading-none ${
                                                                        isToday ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                                                                    }`}
                                                                >
                                                                    +{activeSpanOrders.length - 3}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Color Legend */}
                        <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded bg-primary dark:bg-blue-600" />
                                Today
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="inline-flex items-center -space-x-1">
                                    {ORDER_COLOR_PALETTE.slice(0, 3).map((c) => (
                                        <span
                                            key={c.key}
                                            className={`w-2.5 h-2.5 rounded-full ring-1 ring-white dark:ring-dark-card ${c.dotClass}`}
                                        />
                                    ))}
                                </span>
                                Orders (Color-coded)
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-black uppercase">
                                    Due
                                </span>
                                Due Date
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase">
                                    Due
                                </span>
                                Overdue
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-700" />
                                National
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded bg-violet-100 border border-violet-300 dark:bg-violet-950/60 dark:border-violet-700" />
                                Gujarat
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded bg-teal-100 border border-teal-300 dark:bg-teal-950/60 dark:border-teal-700" />
                                Factory
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded bg-rose-100 border border-rose-300 dark:bg-rose-950/60 dark:border-rose-700" />
                                Sunday
                            </span>
                        </div>
                    </div>

                    {/* Right (Narrow 320-340px Sidebar): Distinct Light-Gray Unified Workspace */}
                    <div className="relative min-w-0">
                        <div
                            ref={rightPanelRef}
                            className="xl:absolute xl:inset-0 rounded-xl border border-slate-200/90 dark:border-dark-border bg-slate-100/90 dark:bg-dark-bg/90 p-3.5 flex flex-col"
                        >
                        {rightPanelMode === 'FORM' ? (
                            <ProductionOrderFormPanel
                                editingOrder={editingOrder}
                                defaultStartDate={selectedDateStr}
                                customHolidayMap={customHolidayMap}
                                onCancel={() => {
                                    setEditingOrder(null);
                                    setRightPanelMode(selectedOrder ? 'DETAIL' : returnMode);
                                }}
                                onSuccess={handleOrderSaved}
                            />
                        ) : rightPanelMode === 'DETAIL' && selectedOrder ? (
                            <ProductionOrderDetailPanel
                                order={selectedOrder}
                                orderColorTheme={getOrderColorTheme(orderColorMap, selectedOrder._id)}
                                todayStr={todayStr}
                                customHolidayMap={customHolidayMap}
                                onBack={() => {
                                    setSelectedOrderId(null);
                                    setRightPanelMode(returnMode);
                                }}
                                onEdit={handleOpenEditOrder}
                                onDelete={handleDeleteOrder}
                                onToggleStatus={handleToggleOrderStatus}
                            />
                        ) : rightPanelMode === 'HOLIDAYS' ? (
                            <FactoryHolidayPanel
                                customHolidays={holidays}
                                viewYear={viewYear}
                                onBack={() => setRightPanelMode('DEADLINES')}
                                onChanged={fetchOverview}
                            />
                        ) : rightPanelMode === 'DAY' ? (
                            <>
                                {/* Clicked Date Schedule Header */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-gray-200/70 dark:border-dark-border">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReturnMode('DEADLINES');
                                                setRightPanelMode('DEADLINES');
                                            }}
                                            title="Back to All Deadlines"
                                            className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-dark-card transition-colors shrink-0"
                                        >
                                            <Icons.ArrowLeft className="w-3.5 h-3.5" />
                                        </button>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-bold text-gray-900 dark:text-dark-text truncate">
                                                {formatDisplayDate(selectedDateStr)}
                                            </h3>
                                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                                {selectedDateHolidayInfo.isSunday && (
                                                    <span className="shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                                        Sunday Off
                                                    </span>
                                                )}
                                                {selectedDateHolidayInfo.labels.map((label) => {
                                                    const style = resolveHolidayVisualStyle(
                                                        label,
                                                        selectedDateHolidayInfo.customHoliday?.name ===
                                                            label
                                                    );
                                                    return (
                                                        <span
                                                            key={label}
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${style.badgeClass}`}
                                                        >
                                                            <HolidayIcon
                                                                iconKey={style.iconKey}
                                                                className="w-3.5 h-3.5 shrink-0"
                                                            />
                                                            <span>{label}</span>
                                                        </span>
                                                    );
                                                })}
                                                {!selectedDateHolidayInfo.isNonWorking && (
                                                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                                                        {selectedDateOrders.length}{' '}
                                                        {selectedDateOrders.length === 1
                                                            ? 'order scheduled'
                                                            : 'orders scheduled'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleOpenAddOrder}
                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white transition-colors shrink-0"
                                    >
                                        + Add
                                    </button>
                                </div>

                                {selectedDateOrders.length === 0 ? (
                                    <div className="py-8 text-center space-y-2">
                                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                            No production orders scheduled for {formatDisplayDate(selectedDateStr)}.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setRightPanelMode('DEADLINES')}
                                            className="px-3 py-1 text-xs font-semibold rounded-lg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-dark-card transition-colors"
                                        >
                                            View All Deadlines
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-2 flex-1 min-h-0 max-h-[430px] xl:max-h-none overflow-y-auto pr-1">
                                        {selectedDateOrders.map(({ order, countdown }) => {
                                            const isDueOnSelected =
                                                order.expected_completion_date === selectedDateStr;
                                            const orderColor = getOrderColorTheme(orderColorMap, order._id);
                                            return (
                                                <button
                                                    key={order._id}
                                                    type="button"
                                                    onClick={() => handleOpenOrderDetail(order, 'DAY')}
                                                    className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-dark-card border border-gray-200/80 dark:border-dark-border hover:border-primary/60 transition-colors flex items-center justify-between gap-3"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${orderColor.dotClass}`} />
                                                            <span className="text-sm font-bold text-gray-900 dark:text-dark-text truncate">
                                                                {order.customer_name}
                                                            </span>
                                                            {isDueOnSelected && (
                                                                <span className="shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                                                    Due Date
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 truncate mt-0.5">
                                                            {order.location || 'No location'} ·{' '}
                                                            {formatShortDate(order.start_date)} →{' '}
                                                            {formatDisplayDate(
                                                                order.expected_completion_date
                                                            )}
                                                        </p>
                                                    </div>

                                                    <span
                                                        className={`shrink-0 px-2.5 py-1 rounded-lg border text-xs font-extrabold font-mono ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                                                    >
                                                        {countdown.paddedCountdown}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                {/* Default View: All Order Deadlines */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-gray-200/70 dark:border-dark-border">
                                    <h3 className="text-sm font-bold text-gray-900 dark:text-dark-text">
                                        Order Deadlines
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-1">
                                        {(
                                            [
                                                ['UPCOMING', 'Active'],
                                                ['DUE_THIS_WEEK', 'Week'],
                                                ['OVERDUE', 'Overdue'],
                                                ['COMPLETED', 'Done']
                                            ] as [DeadlineFilterTab, string][]
                                        ).map(([tabKey, tabLabel]) => (
                                            <button
                                                key={tabKey}
                                                type="button"
                                                onClick={() => setActiveFilter(tabKey)}
                                                className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                                                    activeFilter === tabKey
                                                        ? 'bg-primary text-white'
                                                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-dark-card'
                                                }`}
                                            >
                                                {tabLabel}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="py-8 flex items-center justify-center text-gray-400 text-xs gap-2">
                                        <Icons.Loader className="w-4 h-4 animate-spin" />
                                        <span>Loading schedules...</span>
                                    </div>
                                ) : filteredListOrders.length === 0 ? (
                                    <div className="py-8 text-center space-y-2">
                                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                            No production orders in this view.
                                        </p>
                                        {activeFilter === 'UPCOMING' && (
                                            <button
                                                type="button"
                                                onClick={handleOpenAddOrder}
                                                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary/10 text-primary dark:bg-blue-950/40 dark:text-blue-300 hover:bg-primary/20 transition-colors"
                                            >
                                                + Schedule First Order
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2 flex-1 min-h-0 max-h-[430px] xl:max-h-none overflow-y-auto pr-1">
                                        {filteredListOrders.map(({ order, countdown }) => {
                                            const orderColor = getOrderColorTheme(orderColorMap, order._id);
                                            return (
                                            <button
                                                key={order._id}
                                                type="button"
                                                onClick={() =>
                                                    handleOpenOrderDetail(order, 'DEADLINES')
                                                }
                                                className="w-full text-left p-2.5 rounded-xl border border-gray-200/80 dark:border-dark-border bg-white dark:bg-dark-card hover:border-primary/60 transition-all group"
                                            >
                                                <div className="flex items-start justify-between gap-2.5">
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm font-bold text-gray-900 dark:text-dark-text truncate group-hover:text-primary dark:group-hover:text-blue-400 transition-colors flex items-center gap-2">
                                                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${orderColor.dotClass}`} />
                                                            <span className="truncate">{order.customer_name}</span>
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                                                            {order.location && (
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Icons.MapPin className="w-3 h-3" />
                                                                    {order.location}
                                                                </span>
                                                            )}
                                                            {order.phone_number && (
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Icons.Phone className="w-3 h-3" />
                                                                    {order.phone_number}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-1 text-xs font-semibold text-gray-600 dark:text-gray-300">
                                                            {formatShortDate(order.start_date)} →{' '}
                                                            {formatDisplayDate(
                                                                order.expected_completion_date
                                                            )}
                                                        </p>
                                                        {order.notes && (
                                                            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 line-clamp-1">
                                                                {order.notes}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div
                                                        className={`shrink-0 px-2.5 py-1 rounded-xl border text-center min-w-[58px] ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                                                    >
                                                        <div className="text-base font-extrabold font-mono leading-none">
                                                            {countdown.paddedCountdown}
                                                        </div>
                                                        <div className="text-[10px] font-bold uppercase tracking-wider mt-0.5">
                                                            {countdown.urgency === 'OVERDUE'
                                                                ? 'Late'
                                                                : countdown.urgency === 'DUE_TODAY'
                                                                ? 'Today'
                                                                : countdown.urgency === 'COMPLETED'
                                                                ? 'Done'
                                                                : 'Days'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
};
