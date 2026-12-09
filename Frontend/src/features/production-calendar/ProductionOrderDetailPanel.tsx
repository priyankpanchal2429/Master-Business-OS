import React, { useMemo, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import {
    countOrderScheduledWorkingDays,
    formatDisplayDate,
    getOrderCountdown,
    type OrderColorTheme
} from './productionCalendarUtils';
import type {
    FactoryHoliday,
    OrderUrgencyLevel,
    ProductionOrder
} from './productionCalendar.types';

interface ProductionOrderDetailPanelProps {
    order: ProductionOrder;
    orderColorTheme?: OrderColorTheme;
    todayStr: string;
    customHolidayMap: Map<string, FactoryHoliday>;
    onBack: () => void;
    onEdit: (order: ProductionOrder) => void;
    onDelete: (order: ProductionOrder) => Promise<void>;
    onToggleStatus: (order: ProductionOrder) => Promise<void>;
}

const URGENCY_BADGE_CLASSES: Record<OrderUrgencyLevel, string> = {
    COMPLETED:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    OVERDUE:
        'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
    DUE_TODAY:
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    APPROACHING:
        'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
    SCHEDULED:
        'bg-blue-50 text-primary border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
};

export const ProductionOrderDetailPanel: React.FC<ProductionOrderDetailPanelProps> = ({
    order,
    orderColorTheme,
    todayStr,
    customHolidayMap,
    onBack,
    onEdit,
    onDelete,
    onToggleStatus
}) => {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [toggling, setToggling] = useState(false);

    const countdown = useMemo(
        () => getOrderCountdown(order, todayStr, customHolidayMap),
        [order, todayStr, customHolidayMap]
    );

    const totalWorkingDays = useMemo(
        () => countOrderScheduledWorkingDays(order, customHolidayMap),
        [order, customHolidayMap]
    );

    const handleToggleCompleted = async () => {
        try {
            setToggling(true);
            await onToggleStatus(order);
        } finally {
            setToggling(false);
        }
    };

    const handleConfirmDelete = async () => {
        await onDelete(order);
        setShowDeleteConfirm(false);
    };

    return (
        <div className="flex flex-col space-y-3.5 min-h-0 flex-1 overflow-y-auto pr-1">
            {/* Header Bar */}
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 dark:border-dark-border">
                <div className="flex items-start gap-2 min-w-0">
                    <button
                        type="button"
                        onClick={onBack}
                        title="Back to deadlines"
                        className="mt-0.5 p-1.5 rounded-lg border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-card transition-colors shrink-0"
                    >
                        <Icons.ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            {orderColorTheme && (
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${orderColorTheme.dotClass}`} />
                            )}
                            <h3 className="text-sm font-bold text-slate-900 dark:text-dark-text truncate">
                                {order.customer_name}
                            </h3>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {String(totalWorkingDays).padStart(2, '0')} working{' '}
                            {totalWorkingDays === 1 ? 'day' : 'days'} scheduled
                        </p>
                    </div>
                </div>

                <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${URGENCY_BADGE_CLASSES[countdown.urgency]}`}
                >
                    <Icons.Clock className="w-3 h-3" />
                    <span>{countdown.badgeLabel}</span>
                </span>
            </div>

            {/* Metadata Stack */}
            <div className="space-y-2">
                <div className="grid grid-cols-1 gap-2">
                    <div className="p-2.5 rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                            Phone
                        </span>
                        {order.phone_number ? (
                            <a
                                href={`tel:${order.phone_number}`}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-blue-400 hover:underline truncate"
                            >
                                <Icons.Phone className="w-3.5 h-3.5 shrink-0" />
                                <span>{order.phone_number}</span>
                            </a>
                        ) : (
                            <span className="text-xs text-slate-400">Not specified</span>
                        )}
                    </div>

                    <div className="p-2.5 rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                            Location
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-dark-text truncate">
                            <Icons.MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{order.location || 'Not specified'}</span>
                        </span>
                    </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Start Date
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-dark-text">
                            <Icons.Calendar className="w-3.5 h-3.5 text-primary dark:text-blue-400 shrink-0" />
                            <span>{formatDisplayDate(order.start_date)}</span>
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs pt-1.5 border-t border-slate-100 dark:border-dark-border">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Expected Due
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-dark-text">
                            <Icons.Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>{formatDisplayDate(order.expected_completion_date)}</span>
                        </span>
                    </div>
                </div>
            </div>

            {/* Notes Box */}
            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 inline-flex items-center gap-1">
                    <Icons.FileText className="w-3 h-3" />
                    <span>Notes &amp; Specifications</span>
                </p>
                <p className="text-xs text-slate-800 dark:text-dark-text whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                    {order.notes || 'No specifications or notes added for this order.'}
                </p>
            </div>

            {/* Inline Single-Row Action Footer */}
            <div className="flex items-center gap-1.5 pt-1">
                <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    title="Delete production order"
                    aria-label="Delete production order"
                    className="p-2 rounded-xl text-red-600 dark:text-red-400 bg-white dark:bg-dark-card hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900 transition-colors shrink-0"
                >
                    <Icons.Trash2 className="w-4 h-4" />
                </button>

                <button
                    type="button"
                    onClick={() => onEdit(order)}
                    className="px-2.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors inline-flex items-center gap-1.5 shrink-0"
                >
                    <Icons.Edit className="w-3.5 h-3.5" />
                    <span>Edit</span>
                </button>

                <button
                    type="button"
                    onClick={handleToggleCompleted}
                    disabled={toggling}
                    className={`flex-1 min-w-0 px-3 py-2 text-xs font-bold rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                        order.status === 'COMPLETED'
                            ? 'bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                >
                    {toggling ? (
                        <Icons.Loader className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : order.status === 'COMPLETED' ? (
                        <Icons.RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                        <Icons.Check className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                        {order.status === 'COMPLETED' ? 'Reopen Order' : 'Mark Completed'}
                    </span>
                </button>
            </div>

            <ConfirmDialog
                isOpen={showDeleteConfirm}
                title="Delete Production Order"
                message={`Delete the production order for "${order.customer_name}"? This cannot be undone.`}
                confirmLabel="Delete Order"
                variant="danger"
                onConfirm={handleConfirmDelete}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </div>
    );
};
