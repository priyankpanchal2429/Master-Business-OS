import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import { INDIAN_HOLIDAYS } from '../payroll/holiday-utils';
import { formatDisplayDate, toLocalIsoDate } from './productionCalendarUtils';
import {
    createFactoryHoliday,
    deleteFactoryHoliday,
    extractApiErrorMessage
} from './productionCalendar.service';
import type { FactoryHoliday } from './productionCalendar.types';

interface FactoryHolidayModalProps {
    isOpen: boolean;
    onClose: () => void;
    customHolidays: FactoryHoliday[];
    viewYear: number;
    onChanged: () => void;
}

export const FactoryHolidayModal: React.FC<FactoryHolidayModalProps> = ({
    isOpen,
    onClose,
    customHolidays,
    viewYear,
    onChanged
}) => {
    const [date, setDate] = useState(() => toLocalIsoDate(new Date()));
    const [name, setName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [deletingHoliday, setDeletingHoliday] = useState<FactoryHoliday | null>(null);

    const statutoryForYear = useMemo(() => {
        const prefix = `${viewYear}-`;
        return INDIAN_HOLIDAYS.filter((entry) => entry.date.startsWith(prefix)).sort((a, b) =>
            a.date.localeCompare(b.date)
        );
    }, [viewYear]);

    const handleAddHoliday = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);

        if (!date || !name.trim()) {
            setErrorMsg('Please select a date and enter a holiday name.');
            return;
        }

        try {
            setSubmitting(true);
            await createFactoryHoliday({ date, name: name.trim() });
            setName('');
            onChanged();
        } catch (err) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to add custom factory holiday.'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deletingHoliday) return;
        try {
            await deleteFactoryHoliday(deletingHoliday._id);
            setDeletingHoliday(null);
            onChanged();
        } catch (err) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to delete custom holiday.'));
            setDeletingHoliday(null);
        }
    };

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Factory & Public Holidays"
                subtitle="Manage custom factory off-days alongside Indian National and Gujarat Public Holidays."
                size="lg"
            >
                <Modal.Body className="space-y-5">
                    {errorMsg && (
                        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
                            <Icons.AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* Add Custom Factory Holiday Form */}
                    <form
                        onSubmit={handleAddHoliday}
                        className="p-4 rounded-xl border border-gray-200 dark:border-dark-border bg-gray-50/70 dark:bg-dark-surface space-y-3"
                    >
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-700 dark:text-gray-200">
                            Add Custom Factory Holiday
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                            <div className="sm:col-span-4">
                                <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                                    Holiday Date
                                </label>
                                <IndianDateInput
                                    value={date}
                                    required
                                    onDateChange={setDate}
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5]"
                                />
                            </div>
                            <div className="sm:col-span-5">
                                <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                                    Holiday Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Annual Maintenance Shutdown"
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5]"
                                />
                            </div>
                            <div className="sm:col-span-3">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="w-full px-3.5 py-2 text-sm font-semibold rounded-xl bg-[#1C47C5] hover:bg-[#16389E] text-white transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                                >
                                    <Icons.Plus className="w-4 h-4" />
                                    <span>Add</span>
                                </button>
                            </div>
                        </div>
                    </form>

                    {/* Custom Factory Holidays */}
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 mb-2">
                            Custom Factory Holidays ({customHolidays.length})
                        </h4>
                        {customHolidays.length === 0 ? (
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic py-2">
                                No custom factory holidays added yet.
                            </p>
                        ) : (
                            <div className="divide-y divide-gray-100 dark:divide-dark-border rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden">
                                {customHolidays.map((holiday) => (
                                    <div
                                        key={holiday._id}
                                        className="flex items-center justify-between px-3.5 py-2.5 bg-white dark:bg-dark-card text-sm"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                                {formatDisplayDate(holiday.date)}
                                            </span>
                                            <span className="font-medium text-gray-800 dark:text-dark-text">
                                                {holiday.name}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setDeletingHoliday(holiday)}
                                            title="Remove custom holiday"
                                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                        >
                                            <Icons.Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Built-in National & Gujarat Holidays Reference */}
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 mb-2">
                            {viewYear} Indian National &amp; Gujarat Public Holidays ({statutoryForYear.length})
                        </h4>
                        <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 dark:border-dark-border divide-y divide-gray-100 dark:divide-dark-border">
                            {statutoryForYear.length === 0 ? (
                                <p className="text-xs text-gray-500 p-3">
                                    Statutory holiday presets cover 2025–2027. Use Custom Factory Holidays above for additional years.
                                </p>
                            ) : (
                                statutoryForYear.map((entry) => (
                                    <div
                                        key={`${entry.date}-${entry.name}`}
                                        className="flex items-center justify-between px-3.5 py-2 bg-white dark:bg-dark-card text-xs"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-semibold text-gray-700 dark:text-gray-200 w-24 shrink-0">
                                                {formatDisplayDate(entry.date)}
                                            </span>
                                            <span className="text-gray-800 dark:text-dark-text font-medium">
                                                {entry.name}
                                            </span>
                                        </div>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                entry.category === 'national'
                                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                                    : 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300'
                                            }`}
                                        >
                                            {entry.category === 'national' ? 'National' : 'Gujarat'}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </Modal.Body>

                <Modal.Footer className="flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-dark-surface dark:hover:bg-dark-border text-gray-800 dark:text-dark-text transition-colors"
                    >
                        Close
                    </button>
                </Modal.Footer>
            </Modal>

            <ConfirmDialog
                isOpen={Boolean(deletingHoliday)}
                title="Remove Custom Holiday"
                message={
                    deletingHoliday
                        ? `Remove "${deletingHoliday.name}" (${formatDisplayDate(deletingHoliday.date)}) from custom factory holidays?`
                        : ''
                }
                confirmLabel="Remove"
                variant="danger"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingHoliday(null)}
            />
        </>
    );
};
