import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import {
    addDaysIso,
    buildCustomHolidayMap,
    buildMonthGridCells,
    computeProductionCalendarSummary,
    formatDisplayDate,
    formatShortDate,
    getOrderCountdown,
    orderCoversDate,
    resolveDayHolidays,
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
import type {
    FactoryHoliday,
    OrderUrgencyLevel,
    OrderWithCountdown,
    ProductionOrder
} from './productionCalendar.types';

type DeadlineFilterTab = 'UPCOMING' | 'DUE_THIS_WEEK' | 'OVERDUE' | 'COMPLETED';
type RightPanelMode = 'DEADLINES' | 'DETAIL' | 'FORM' | 'HOLIDAYS';

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const COUNTDOWN_PILL_STYLE: Record<OrderUrgencyLevel, string> = {
    OVERDUE:
        'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
    DUE_TODAY:
        'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    APPROACHING:
        'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    SCHEDULED:
        'bg-blue-50 text-[#1C47C5] border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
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
    };

    const handleOpenOrderDetail = (order: ProductionOrder) => {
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
                setRightPanelMode('DEADLINES');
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
            className="bg-white dark:bg-dark-card rounded-2xl border border-gray-200/80 dark:border-dark-border shadow-sm p-5 sm:p-6 mb-8"
        >
            {/* Header Strip */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1C47C5]/10 dark:bg-blue-950/60 text-[#1C47C5] dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Icons.Calendar className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-dark-text leading-tight">
                            Production Calendar
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            Machine delivery countdowns excluding Sundays, National, Gujarat &amp; custom factory holidays
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleOpenHolidays}
                        className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors inline-flex items-center gap-1.5 ${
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
                        className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#1C47C5] hover:bg-[#16389E] text-white shadow-sm transition-colors inline-flex items-center gap-1.5"
                    >
                        <Icons.Plus className="w-3.5 h-3.5" />
                        <span>Add Order</span>
                    </button>
                </div>
            </div>

            {/* In-dashboard Approaching & Overdue Reminders */}
            {!loading && reminderItems.length > 0 && (
                <div className="mb-5 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/25 px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 mr-1">
                            <Icons.Bell className="w-3.5 h-3.5" />
                            <span>Deadline Reminders:</span>
                        </span>
                        {reminderItems.map(({ order, countdown }) => (
                            <button
                                key={order._id}
                                type="button"
                                onClick={() => handleOpenOrderDetail(order)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-transform hover:scale-[1.01] ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                            >
                                <span className="font-mono font-bold">
                                    {countdown.urgency === 'OVERDUE'
                                        ? `${countdown.paddedCountdown}d late`
                                        : countdown.urgency === 'DUE_TODAY'
                                        ? 'Due Today'
                                        : `${countdown.paddedCountdown}d left`}
                                </span>
                                <span className="text-gray-400 dark:text-gray-500">·</span>
                                <span className="truncate max-w-[160px]">{order.customer_name}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* 3 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                <button
                    type="button"
                    onClick={() => handleSelectSummaryFilter('DUE_THIS_WEEK')}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                        rightPanelMode === 'DEADLINES' && activeFilter === 'DUE_THIS_WEEK'
                            ? 'border-[#1C47C5] bg-blue-50/60 dark:bg-blue-950/30 ring-1 ring-[#1C47C5]/30'
                            : 'border-gray-200/80 dark:border-dark-border bg-gray-50/50 dark:bg-dark-surface hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                            Due This Week
                        </span>
                        <span className="w-2 h-2 rounded-full bg-[#1C47C5]" />
                    </div>
                    <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-dark-text font-mono">
                        {String(summary.dueThisWeekCount).padStart(2, '0')}
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectSummaryFilter('OVERDUE')}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                        rightPanelMode === 'DEADLINES' && activeFilter === 'OVERDUE'
                            ? 'border-red-500 bg-red-50/70 dark:bg-red-950/35 ring-1 ring-red-500/30'
                            : 'border-gray-200/80 dark:border-dark-border bg-gray-50/50 dark:bg-dark-surface hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                            Overdue Orders
                        </span>
                        <span
                            className={`w-2 h-2 rounded-full ${
                                summary.overdueCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-gray-300 dark:bg-gray-600'
                            }`}
                        />
                    </div>
                    <p
                        className={`mt-1 text-2xl font-bold font-mono ${
                            summary.overdueCount > 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-gray-900 dark:text-dark-text'
                        }`}
                    >
                        {String(summary.overdueCount).padStart(2, '0')}
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectSummaryFilter('COMPLETED')}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                        rightPanelMode === 'DEADLINES' && activeFilter === 'COMPLETED'
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-emerald-500/30'
                            : 'border-gray-200/80 dark:border-dark-border bg-gray-50/50 dark:bg-dark-surface hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                            Completed Orders
                        </span>
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                        {String(summary.completedCount).padStart(2, '0')}
                    </p>
                </button>
            </div>

            {loadError ? (
                <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 flex items-center justify-between gap-3">
                    <span className="text-sm text-red-700 dark:text-red-300">{loadError}</span>
                    <button
                        type="button"
                        onClick={fetchOverview}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    {/* Left: Monthly Calendar + Selected Day Agenda */}
                    <div className="xl:col-span-7 space-y-4">
                        <div className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-white dark:bg-dark-surface p-3.5 sm:p-4">
                            {/* Calendar Navigation */}
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={handlePrevMonth}
                                        aria-label="Previous month"
                                        className="p-1.5 rounded-lg border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border/50 transition-colors"
                                    >
                                        <Icons.ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <h3 className="text-sm font-bold text-gray-900 dark:text-dark-text min-w-[140px] text-center">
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
                                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-dark-card dark:hover:bg-dark-border text-gray-700 dark:text-gray-200 transition-colors"
                                >
                                    Today
                                </button>
                            </div>

                            {/* Weekday Header */}
                            <div className="grid grid-cols-7 gap-1 mb-1">
                                {WEEKDAY_HEADERS.map((day, idx) => (
                                    <div
                                        key={day}
                                        className={`text-center text-[11px] font-semibold py-1 ${
                                            idx === 0
                                                ? 'text-rose-500 dark:text-rose-400'
                                                : 'text-gray-400 dark:text-gray-500'
                                        }`}
                                    >
                                        {day}
                                    </div>
                                ))}
                            </div>

                            {/* Calendar Day Grid */}
                            <div className="grid grid-cols-7 gap-1">
                                {calendarCells.map((cell) => {
                                    const holidayInfo = resolveDayHolidays(
                                        cell.dateStr,
                                        customHolidayMap
                                    );
                                    const dayOrders = orders.filter((order) =>
                                        orderCoversDate(order, cell.dateStr)
                                    );
                                    const activeSpanOrders = dayOrders.filter(
                                        (o) => o.status === 'ACTIVE'
                                    );
                                    const dueHereOrders = dayOrders.filter(
                                        (o) => o.expected_completion_date === cell.dateStr
                                    );
                                    const hasOverdueDueHere = dueHereOrders.some(
                                        (o) => o.status === 'ACTIVE' && o.expected_completion_date < todayStr
                                    );
                                    const hasActiveDueHere = dueHereOrders.some(
                                        (o) => o.status === 'ACTIVE' && o.expected_completion_date >= todayStr
                                    );

                                    const isToday = cell.dateStr === todayStr;
                                    const isSelected = cell.dateStr === selectedDateStr;

                                    let cellBg = 'bg-white dark:bg-dark-card';
                                    if (!cell.inCurrentMonth) {
                                        cellBg = 'bg-gray-50/70 dark:bg-dark-surface/40 opacity-50';
                                    } else if (holidayInfo.customHoliday) {
                                        cellBg = 'bg-teal-50/70 dark:bg-teal-950/30';
                                    } else if (holidayInfo.nationalHoliday) {
                                        cellBg = 'bg-emerald-50/70 dark:bg-emerald-950/30';
                                    } else if (holidayInfo.gujaratHoliday) {
                                        cellBg = 'bg-violet-50/70 dark:bg-violet-950/30';
                                    } else if (holidayInfo.isSunday) {
                                        cellBg = 'bg-rose-50/60 dark:bg-rose-950/20';
                                    }

                                    const tooltipParts: string[] = [];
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
                                            onClick={() => setSelectedDateStr(cell.dateStr)}
                                            className={`relative min-h-[54px] sm:min-h-[60px] p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all ${cellBg} ${
                                                isSelected
                                                    ? 'border-[#1C47C5] ring-2 ring-[#1C47C5]/30 z-10'
                                                    : isToday
                                                    ? 'border-[#1C47C5]/70'
                                                    : 'border-gray-100 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-0.5 w-full">
                                                <span
                                                    className={`text-xs font-bold leading-none ${
                                                        isToday
                                                            ? 'px-1.5 py-0.5 rounded-md bg-[#1C47C5] text-white'
                                                            : holidayInfo.isSunday
                                                            ? 'text-rose-600 dark:text-rose-400'
                                                            : 'text-gray-800 dark:text-dark-text'
                                                    }`}
                                                >
                                                    {cell.dayNumber}
                                                </span>

                                                {dueHereOrders.length > 0 && (
                                                    <span
                                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                                            hasOverdueDueHere
                                                                ? 'bg-red-500'
                                                                : hasActiveDueHere
                                                                ? 'bg-amber-500'
                                                                : 'bg-emerald-500'
                                                        }`}
                                                    />
                                                )}
                                            </div>

                                            <div className="space-y-0.5 w-full">
                                                {holidayInfo.labels.length > 0 && (
                                                    <div
                                                        className={`truncate text-[9px] font-semibold px-1 rounded ${
                                                            holidayInfo.customHoliday
                                                                ? 'text-teal-700 dark:text-teal-300 bg-teal-100/80 dark:bg-teal-900/50'
                                                                : holidayInfo.nationalHoliday
                                                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/50'
                                                                : 'text-violet-700 dark:text-violet-300 bg-violet-100/80 dark:bg-violet-900/50'
                                                        }`}
                                                    >
                                                        {holidayInfo.labels[0]}
                                                    </div>
                                                )}

                                                {activeSpanOrders.length > 0 && (
                                                    <div className="flex items-center gap-1">
                                                        <span className="h-1.5 flex-1 rounded-full bg-[#1C47C5]/80 dark:bg-blue-400/80" />
                                                        <span className="text-[9px] font-bold text-[#1C47C5] dark:text-blue-300 leading-none">
                                                            {activeSpanOrders.length}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Color Legend */}
                            <div className="mt-3 pt-3 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-3 h-1.5 rounded-full bg-[#1C47C5]" />
                                    Schedule
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                                    Due Date
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-red-500" />
                                    Overdue
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded bg-emerald-100 border border-emerald-300" />
                                    National
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded bg-violet-100 border border-violet-300" />
                                    Gujarat
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded bg-teal-100 border border-teal-300" />
                                    Factory
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded bg-rose-100 border border-rose-300" />
                                    Sunday
                                </span>
                            </div>
                        </div>

                        {/* Selected Date Schedule Drawer */}
                        <div className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-gray-50/60 dark:bg-dark-surface p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-xs font-bold uppercase tracking-wide text-gray-800 dark:text-dark-text">
                                        {formatDisplayDate(selectedDateStr)}
                                    </h4>
                                    {selectedDateHolidayInfo.isSunday && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                            Sunday Off
                                        </span>
                                    )}
                                    {selectedDateHolidayInfo.labels.map((label) => (
                                        <span
                                            key={label}
                                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                                        >
                                            {label}
                                        </span>
                                    ))}
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                                        {selectedDateOrders.length}{' '}
                                        {selectedDateOrders.length === 1 ? 'order' : 'orders'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleOpenAddOrder}
                                        className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-[#1C47C5] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                    >
                                        + Add
                                    </button>
                                </div>
                            </div>

                            {selectedDateOrders.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 py-1">
                                    No production orders scheduled on this date.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {selectedDateOrders.map(({ order, countdown }) => {
                                        const isDueOnSelected =
                                            order.expected_completion_date === selectedDateStr;
                                        const isActiveInPanel =
                                            rightPanelMode === 'DETAIL' &&
                                            selectedOrderId === order._id;
                                        return (
                                            <button
                                                key={order._id}
                                                type="button"
                                                onClick={() => handleOpenOrderDetail(order)}
                                                className={`w-full text-left p-2.5 rounded-xl bg-white dark:bg-dark-card border transition-colors flex items-center justify-between gap-3 ${
                                                    isActiveInPanel
                                                        ? 'border-[#1C47C5] ring-1 ring-[#1C47C5]/30'
                                                        : 'border-gray-200/80 dark:border-dark-border hover:border-[#1C47C5]/60'
                                                }`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold text-gray-900 dark:text-dark-text truncate">
                                                            {order.customer_name}
                                                        </span>
                                                        {isDueOnSelected && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                                                Due Date
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
                                                        {order.location || 'No location'} ·{' '}
                                                        {formatShortDate(order.start_date)} →{' '}
                                                        {formatShortDate(order.expected_completion_date)}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`shrink-0 px-2.5 py-1 rounded-lg border text-xs font-bold font-mono ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                                                >
                                                    {countdown.paddedCountdown}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: Inline Dynamic Workspace (Deadlines / Detail / Form / Holidays) */}
                    <div
                        ref={rightPanelRef}
                        className="xl:col-span-5 rounded-xl border border-gray-200/80 dark:border-dark-border bg-gray-50/50 dark:bg-dark-surface p-3.5 sm:p-4 flex flex-col"
                    >
                        {rightPanelMode === 'FORM' ? (
                            <ProductionOrderFormPanel
                                editingOrder={editingOrder}
                                defaultStartDate={selectedDateStr}
                                customHolidayMap={customHolidayMap}
                                onCancel={() => {
                                    setEditingOrder(null);
                                    setRightPanelMode(selectedOrder ? 'DETAIL' : 'DEADLINES');
                                }}
                                onSuccess={handleOrderSaved}
                            />
                        ) : rightPanelMode === 'DETAIL' && selectedOrder ? (
                            <ProductionOrderDetailPanel
                                order={selectedOrder}
                                todayStr={todayStr}
                                customHolidayMap={customHolidayMap}
                                onBack={() => {
                                    setSelectedOrderId(null);
                                    setRightPanelMode('DEADLINES');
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
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                    <h3 className="text-sm font-bold text-gray-900 dark:text-dark-text">
                                        Order Deadlines
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-1">
                                        {(
                                            [
                                                ['UPCOMING', 'All Active'],
                                                ['DUE_THIS_WEEK', 'This Week'],
                                                ['OVERDUE', 'Overdue'],
                                                ['COMPLETED', 'Completed']
                                            ] as [DeadlineFilterTab, string][]
                                        ).map(([tabKey, tabLabel]) => (
                                            <button
                                                key={tabKey}
                                                type="button"
                                                onClick={() => setActiveFilter(tabKey)}
                                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                                    activeFilter === tabKey
                                                        ? 'bg-[#1C47C5] text-white'
                                                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-dark-card'
                                                }`}
                                            >
                                                {tabLabel}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="py-10 flex items-center justify-center text-gray-400 text-sm gap-2">
                                        <Icons.Loader className="w-4 h-4 animate-spin" />
                                        <span>Loading schedules...</span>
                                    </div>
                                ) : filteredListOrders.length === 0 ? (
                                    <div className="py-10 text-center space-y-2">
                                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                                            No production orders in this view.
                                        </p>
                                        {activeFilter === 'UPCOMING' && (
                                            <button
                                                type="button"
                                                onClick={handleOpenAddOrder}
                                                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1C47C5]/10 text-[#1C47C5] dark:bg-blue-950/40 dark:text-blue-300 hover:bg-[#1C47C5]/20 transition-colors"
                                            >
                                                + Schedule First Order
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                                        {filteredListOrders.map(({ order, countdown }) => (
                                            <button
                                                key={order._id}
                                                type="button"
                                                onClick={() => handleOpenOrderDetail(order)}
                                                className="w-full text-left p-3 rounded-xl border border-gray-200/80 dark:border-dark-border bg-white dark:bg-dark-card hover:border-[#1C47C5]/60 transition-all group"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm font-bold text-gray-900 dark:text-dark-text truncate group-hover:text-[#1C47C5] dark:group-hover:text-blue-400 transition-colors">
                                                            {order.customer_name}
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-gray-500 dark:text-gray-400">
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
                                                        <p className="mt-1.5 text-[11px] font-medium text-gray-600 dark:text-gray-300">
                                                            {formatShortDate(order.start_date)} →{' '}
                                                            <span className="font-semibold">
                                                                {formatDisplayDate(
                                                                    order.expected_completion_date
                                                                )}
                                                            </span>
                                                        </p>
                                                        {order.notes && (
                                                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-1">
                                                                {order.notes}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div
                                                        className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-center min-w-[66px] ${COUNTDOWN_PILL_STYLE[countdown.urgency]}`}
                                                    >
                                                        <div className="text-base font-extrabold font-mono leading-none">
                                                            {countdown.paddedCountdown}
                                                        </div>
                                                        <div className="text-[9px] font-bold uppercase tracking-wider mt-0.5">
                                                            {countdown.urgency === 'OVERDUE'
                                                                ? 'Overdue'
                                                                : countdown.urgency === 'DUE_TODAY'
                                                                ? 'Today'
                                                                : countdown.urgency === 'COMPLETED'
                                                                ? 'Closed'
                                                                : 'Days'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
};
