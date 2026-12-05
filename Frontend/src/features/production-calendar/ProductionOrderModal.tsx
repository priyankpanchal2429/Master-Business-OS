import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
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

interface ProductionOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (savedOrder: ProductionOrder, isEdit: boolean) => void;
    editingOrder?: ProductionOrder | null;
    defaultStartDate?: string;
    customHolidayMap: Map<string, FactoryHoliday>;
}

const createEmptyForm = (defaultDate: string): ProductionOrderInput => ({
    customer_name: '',
    phone_number: '',
    location: '',
    start_date: defaultDate,
    expected_completion_date: defaultDate,
    notes: ''
});

export const ProductionOrderModal: React.FC<ProductionOrderModalProps> = ({
    isOpen,
    onClose,
    onSuccess,
    editingOrder,
    defaultStartDate,
    customHolidayMap
}) => {
    const todayStr = useMemo(() => toLocalIsoDate(new Date()), []);
    const isEditMode = Boolean(editingOrder);

    const [form, setForm] = useState<ProductionOrderInput>(() =>
        createEmptyForm(defaultStartDate || todayStr)
    );
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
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
    }, [isOpen, editingOrder, defaultStartDate, todayStr]);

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
            const label = startHoliday.labels.join(' / ') || 'Sunday';
            warnings.push(`Start date is a non-working day (${label}).`);
        }
        if (endHoliday.isNonWorking) {
            const label = endHoliday.labels.join(' / ') || 'Sunday';
            warnings.push(`Expected completion date falls on a non-working day (${label}).`);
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
            onClose();
        } catch (err) {
            setErrorMsg(
                extractApiErrorMessage(err, 'Failed to save production order. Please try again.')
            );
        } finally {
            setSubmitting(false);
        }
    };

    const inputClass =
        'w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface text-gray-900 dark:text-dark-text placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5] transition-colors';
    const labelClass =
        'block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 mb-1.5';

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditMode ? 'Edit Production Order' : 'Add Production Order'}
            subtitle={
                isEditMode
                    ? 'Update customer schedule, delivery date, or machine specifications.'
                    : 'Schedule a new machine production order on the factory calendar.'
            }
            size="lg"
            persistent={submitting}
        >
            <form onSubmit={handleSubmit}>
                <Modal.Body className="space-y-4">
                    {errorMsg && (
                        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelClass}>
                                Start Date <span className="text-red-500">*</span>
                            </label>
                            <IndianDateInput
                                value={form.start_date}
                                required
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
                                className={inputClass}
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
                                onDateChange={(iso) =>
                                    setForm((prev) => ({ ...prev, expected_completion_date: iso }))
                                }
                                className={inputClass}
                            />
                        </div>
                    </div>

                    {/* Working-day schedule preview & non-working day advisory */}
                    {scheduleInsights && (
                        <div className="rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2.5 text-xs space-y-1">
                            <div className="flex items-center justify-between text-[#1C47C5] dark:text-blue-300 font-semibold">
                                <span className="inline-flex items-center gap-1.5">
                                    <Icons.Calendar className="w-3.5 h-3.5" />
                                    Working Days in Schedule (excl. Sundays &amp; Holidays)
                                </span>
                                <span className="font-mono text-sm">
                                    {String(scheduleInsights.workingDays).padStart(2, '0')} working{' '}
                                    {scheduleInsights.workingDays === 1 ? 'day' : 'days'}
                                </span>
                            </div>
                            {scheduleInsights.warnings.map((warning) => (
                                <p
                                    key={warning}
                                    className="text-amber-700 dark:text-amber-300 flex items-center gap-1.5"
                                >
                                    <Icons.Info className="w-3.5 h-3.5 shrink-0" />
                                    <span>{warning}</span>
                                </p>
                            ))}
                        </div>
                    )}

                    {/* 6. Notes */}
                    <div>
                        <label htmlFor="prod-notes" className={labelClass}>
                            Notes
                        </label>
                        <textarea
                            id="prod-notes"
                            rows={5}
                            value={form.notes}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, notes: e.target.value }))
                            }
                            placeholder="Enter machine specifications, motor HP, capacity, accessories, delivery terms, and additional order instructions..."
                            className={`${inputClass} resize-y min-h-[120px] leading-relaxed`}
                        />
                    </div>
                </Modal.Body>

                <Modal.Footer className="flex items-center justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="px-4 py-2 text-sm font-semibold rounded-xl border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border/50 transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#1C47C5] hover:bg-[#16389E] text-white shadow-sm transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                    >
                        {submitting && <Icons.Loader className="w-4 h-4 animate-spin" />}
                        <span>{isEditMode ? 'Save Changes' : 'Save Order'}</span>
                    </button>
                </Modal.Footer>
            </form>
        </Modal>
    );
};
