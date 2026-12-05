import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import {
    countOrderScheduledWorkingDays,
    formatDisplayDate,
    getOrderCountdown
} from './productionCalendarUtils';
import type {
    FactoryHoliday,
    OrderUrgencyLevel,
    ProductionOrder
} from './productionCalendar.types';

interface ProductionOrderDetailModalProps {
    order: ProductionOrder | null;
    isOpen: boolean;
    onClose: () => void;
    onEdit: (order: ProductionOrder) => void;
    onDelete: (order: ProductionOrder) => Promise<void>;
    onToggleStatus: (order: ProductionOrder) => Promise<void>;
    todayStr: string;
    customHolidayMap: Map<string, FactoryHoliday>;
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
        'bg-blue-50 text-[#1C47C5] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
};

export const ProductionOrderDetailModal: React.FC<ProductionOrderDetailModalProps> = ({
    order,
    isOpen,
    onClose,
    onEdit,
    onDelete,
    onToggleStatus,
    todayStr,
    customHolidayMap
}) => {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [toggling, setToggling] = useState(false);

    const countdown = useMemo(() => {
        if (!order) return null;
        return getOrderCountdown(order, todayStr, customHolidayMap);
    }, [order, todayStr, customHolidayMap]);

    const totalWorkingDays = useMemo(() => {
        if (!order) return 0;
        return countOrderScheduledWorkingDays(order, customHolidayMap);
    }, [order, customHolidayMap]);

    if (!order || !countdown) return null;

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
        onClose();
    };

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title={order.customer_name}
                subtitle="Production Order Details & Schedule"
                size="lg"
            >
                <Modal.Body className="space-y-4">
                    {/* Status & Countdown Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-dark-surface border border-gray-100 dark:border-dark-border">
                        <div className="flex items-center gap-2.5">
                            <span
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${URGENCY_BADGE_CLASSES[countdown.urgency]}`}
                            >
                                <Icons.Clock className="w-3.5 h-3.5" />
                                <span>{countdown.badgeLabel}</span>
                            </span>
                            {order.status === 'ACTIVE' && countdown.workingDaysRemaining > 0 && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                    ({countdown.paddedCountdown} working{' '}
                                    {countdown.workingDaysRemaining === 1 ? 'day' : 'days'} remaining)
                                </span>
                            )}
                        </div>
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Planned Production: {String(totalWorkingDays).padStart(2, '0')} working{' '}
                            {totalWorkingDays === 1 ? 'day' : 'days'}
                        </span>
                    </div>

                    {/* Key Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="p-3 rounded-xl border border-gray-100 dark:border-dark-border bg-white dark:bg-dark-card">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                                Phone Number
                            </p>
                            {order.phone_number ? (
                                <a
                                    href={`tel:${order.phone_number}`}
                                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1C47C5] dark:text-blue-400 hover:underline"
                                >
                                    <Icons.Phone className="w-3.5 h-3.5" />
                                    <span>{order.phone_number}</span>
                                </a>
                            ) : (
                                <p className="text-sm text-gray-400">Not specified</p>
                            )}
                        </div>

                        <div className="p-3 rounded-xl border border-gray-100 dark:border-dark-border bg-white dark:bg-dark-card">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                                Location
                            </p>
                            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-dark-text">
                                <Icons.MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span>{order.location || 'Not specified'}</span>
                            </p>
                        </div>

                        <div className="p-3 rounded-xl border border-gray-100 dark:border-dark-border bg-white dark:bg-dark-card">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                                Start Date
                            </p>
                            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-dark-text">
                                <Icons.Calendar className="w-3.5 h-3.5 text-[#1C47C5] dark:text-blue-400" />
                                <span>{formatDisplayDate(order.start_date)}</span>
                            </p>
                        </div>

                        <div className="p-3 rounded-xl border border-gray-100 dark:border-dark-border bg-white dark:bg-dark-card">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                                Expected Completion Date
                            </p>
                            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-dark-text">
                                <Icons.Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>{formatDisplayDate(order.expected_completion_date)}</span>
                            </p>
                        </div>
                    </div>

                    {/* Notes & Machine Specs */}
                    <div className="p-3.5 rounded-xl border border-gray-100 dark:border-dark-border bg-gray-50/70 dark:bg-dark-surface">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 inline-flex items-center gap-1.5">
                            <Icons.FileText className="w-3.5 h-3.5" />
                            <span>Order Details &amp; Specifications</span>
                        </p>
                        <p className="text-sm text-gray-800 dark:text-dark-text whitespace-pre-wrap leading-relaxed">
                            {order.notes || 'No specifications or notes added for this order.'}
                        </p>
                    </div>
                </Modal.Body>

                <Modal.Footer className="flex flex-wrap items-center justify-between gap-2.5">
                    <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="px-3.5 py-2 text-sm font-semibold rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900 transition-colors inline-flex items-center gap-1.5"
                    >
                        <Icons.Trash2 className="w-4 h-4" />
                        <span>Delete</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onEdit(order);
                            }}
                            className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-dark-border/50 transition-colors inline-flex items-center gap-1.5"
                        >
                            <Icons.Edit className="w-4 h-4" />
                            <span>Edit</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleToggleCompleted}
                            disabled={toggling}
                            className={`px-4 py-2 text-sm font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 ${
                                order.status === 'COMPLETED'
                                    ? 'bg-gray-800 hover:bg-gray-900 dark:bg-gray-700 dark:hover:bg-gray-600 text-white'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                        >
                            {toggling ? (
                                <Icons.Loader className="w-4 h-4 animate-spin" />
                            ) : order.status === 'COMPLETED' ? (
                                <Icons.RotateCcw className="w-4 h-4" />
                            ) : (
                                <Icons.Check className="w-4 h-4" />
                            )}
                            <span>
                                {order.status === 'COMPLETED' ? 'Reopen Order' : 'Mark Completed'}
                            </span>
                        </button>
                    </div>
                </Modal.Footer>
            </Modal>

            <ConfirmDialog
                isOpen={showDeleteConfirm}
                title="Delete Production Order"
                message={`Are you sure you want to delete the production order for "${order.customer_name}"? This action cannot be undone.`}
                confirmLabel="Delete Order"
                variant="danger"
                onConfirm={handleConfirmDelete}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </>
    );
};
