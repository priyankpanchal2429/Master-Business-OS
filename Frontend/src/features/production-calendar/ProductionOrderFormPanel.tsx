import React, { useEffect, useMemo, useState } from 'react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { Icons } from '../../components/Icons';
import {
    countOrderScheduledWorkingDays,
    resolveDayHolidays,
    toLocalIsoDate
} from './productionCalendarUtils';
import {
    createProductionOrder,
    extractApiErrorMessage,
    updateProductionOrder
} from './productionCalendar.service';
import type {
    FactoryHoliday,
    ProductionOrder,
    ProductionOrderInput
} from './productionCalendar.types';

interface ProductionOrderFormPanelProps {
    editingOrder?: ProductionOrder | null;
    defaultStartDate?: string;
    customHolidayMap: Map<string, FactoryHoliday>;
    onCancel: () => void;
    onSuccess: (savedOrder: ProductionOrder, isEdit: boolean) => void;
}

const createEmptyForm = (defaultDate: string): ProductionOrderInput => ({
    customer_name: '',
    phone_number: '',
    location: '',
    start_date: defaultDate,
    expected_completion_date: defaultDate,
    notes: ''
});

export const ProductionOrderFormPanel: React.FC<ProductionOrderFormPanelProps> = ({
    editingOrder,
    defaultStartDate,
    customHolidayMap,
    onCancel,
    onSuccess
}) => {
    const todayStr = useMemo(() => toLocalIsoDate(new Date()), []);
    const isEditMode = Boolean(editingOrder);

    const [form, setForm] = useState<ProductionOrderInput>(() =>
        createEmptyForm(defaultStartDate || todayStr)
    );
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        setErrorMsg(null);
        if (editingOrder) {
            setForm({
                customer_name: editingOrder.customer_name || '',
                phone_number: editingOrder.phone_number || '',
                location: editingOrder.location || '',
                start_date: editingOrder.start_date || todayStr,
                expected_completion_date: editingOrder.expected_completion_date || todayStr,
                notes: editingOrder.notes || ''
            });
        } else {
            setForm(createEmptyForm(defaultStartDate || todayStr));
        }
    }, [editingOrder, defaultStartDate, todayStr]);

    const scheduleInsights = useMemo(() => {
        if (!form.start_date || !form.expected_completion_date) return null;
        if (form.expected_completion_date < form.start_date) return null;

        const startHoliday = resolveDayHolidays(form.start_date, customHolidayMap);
        const endHoliday = resolveDayHolidays(form.expected_completion_date, customHolidayMap);
        const workingDays = countOrderScheduledWorkingDays(
            {
                _id: 'preview',
                ...form,
                status: 'ACTIVE',
                completed_at: null
            },
            customHolidayMap
        );

        const warnings: string[] = [];
        if (startHoliday.isNonWorking) {
            warnings.push(`Start: ${startHoliday.labels.join(' / ') || 'Sunday'}`);
        }
        if (endHoliday.isNonWorking) {
            warnings.push(`Due: ${endHoliday.labels.join(' / ') || 'Sunday'}`);
        }

        return { workingDays, warnings };
    }, [form, customHolidayMap]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);

        if (!form.customer_name.trim()) {
            setErrorMsg('Customer Name is required.');
            return;
        }
        if (!form.start_date || !form.expected_completion_date) {
            setErrorMsg('Start Date and Expected Completion Date are required.');
            return;
        }
        if (form.expected_completion_date < form.start_date) {
            setErrorMsg('Expected Completion Date cannot be earlier than Start Date.');
            return;
        }

        try {
            setSubmitting(true);
            const payload: ProductionOrderInput = {
                customer_name: form.customer_name.trim(),
                phone_number: form.phone_number.trim(),
                location: form.location.trim(),
                start_date: form.start_date,
                expected_completion_date: form.expected_completion_date,
                notes: form.notes.trim()
            };

            const saved = editingOrder
                ? await updateProductionOrder(editingOrder._id, payload)
                : await createProductionOrder(payload);

            onSuccess(saved, isEditMode);
        } catch (err) {
            setErrorMsg(
                extractApiErrorMessage(err, 'Failed to save production order. Please try again.')
            );
        } finally {
            setSubmitting(false);
        }
    };

    const inputClass =
        'w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-card text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:bg-white dark:focus:bg-dark-card focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/20 focus:border-[#1C47C5] transition-colors';
    const dateInputClass =
        'w-full pl-3 pr-9 py-2 text-sm rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-card text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:bg-white dark:focus:bg-dark-card focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/20 focus:border-[#1C47C5] transition-colors';
    const labelClass = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

    return (
        <div className="flex flex-col">
            {/* Inline Panel Header */}
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-100 dark:border-dark-border">
                <div className="flex items-center gap-2 min-w-0">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={submitting}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-card transition-colors"
                        title="Back to deadlines"
                    >
                        <Icons.ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-dark-text truncate">
                        {isEditMode ? 'Edit Production Order' : 'Add Production Order'}
                    </h3>
                </div>
                {scheduleInsights && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-[#1C47C5] dark:text-blue-300 text-[11px] font-bold font-mono shrink-0">
                        {String(scheduleInsights.workingDays).padStart(2, '0')} working d
                    </span>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
                {errorMsg && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium">
                        <Icons.AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                {/* 1. Customer Name */}
                <div>
                    <label htmlFor="prod-customer-name" className={labelClass}>
                        Customer Name <span className="text-red-500">*</span>
                    </label>
                    <input
                        id="prod-customer-name"
                        type="text"
                        required
                        value={form.customer_name}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, customer_name: e.target.value }))
                        }
                        placeholder="e.g. Patel Agro Industries"
                        className={inputClass}
                    />
                </div>

                {/* 2. Phone Number & 3. Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="prod-phone" className={labelClass}>
                            Phone Number
                        </label>
                        <input
                            id="prod-phone"
                            type="tel"
                            value={form.phone_number}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, phone_number: e.target.value }))
                            }
                            placeholder="e.g. 98250 12345"
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label htmlFor="prod-location" className={labelClass}>
                            Location
                        </label>
                        <input
                            id="prod-location"
                            type="text"
                            value={form.location}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, location: e.target.value }))
                            }
                            placeholder="e.g. Rajkot, Gujarat"
                            className={inputClass}
                        />
                    </div>
                </div>

                {/* 4. Start Date & 5. Expected Completion Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className={labelClass}>
                            Start Date <span className="text-red-500">*</span>
                        </label>
                        <IndianDateInput
                            value={form.start_date}
                            required
                            containerClassName="w-full"
                            onDateChange={(iso) =>
                                setForm((prev) => ({
                                    ...prev,
                                    start_date: iso,
                                    expected_completion_date:
                                        prev.expected_completion_date < iso
                                            ? iso
                                            : prev.expected_completion_date
                                }))
                            }
                            className={dateInputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>
                            Expected Completion Date <span className="text-red-500">*</span>
                        </label>
                        <IndianDateInput
                            value={form.expected_completion_date}
                            min={form.start_date}
                            required
                            containerClassName="w-full"
                            onDateChange={(iso) =>
                                setForm((prev) => ({ ...prev, expected_completion_date: iso }))
                            }
                            className={dateInputClass}
                        />
                    </div>
                </div>

                {scheduleInsights && scheduleInsights.warnings.length > 0 && (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 flex items-center gap-1.5 px-1">
                        <Icons.Info className="w-3.5 h-3.5 shrink-0" />
                        <span>Non-working day: {scheduleInsights.warnings.join(' · ')}</span>
                    </p>
                )}

                {/* 6. Notes */}
                <div>
                    <label htmlFor="prod-notes" className={labelClass}>
                        Notes
                    </label>
                    <textarea
                        id="prod-notes"
                        rows={4}
                        value={form.notes}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, notes: e.target.value }))
                        }
                        placeholder="Machine specs, motor HP, capacity, delivery terms, additional info..."
                        className={`${inputClass} resize-y min-h-[104px] leading-relaxed`}
                    />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={submitting}
                        className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-card transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 text-xs font-bold rounded-xl bg-[#1C47C5] hover:bg-[#16389E] text-white shadow-sm transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                        {submitting && <Icons.Loader className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isEditMode ? 'Save Changes' : 'Save Order'}</span>
                    </button>
                </div>
            </form>
        </div>
    );
};
