import React, { useMemo, useState } from 'react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import { INDIAN_HOLIDAYS } from '../payroll/holiday-utils';
import {
    formatDisplayDate,
    resolveHolidayVisualStyle,
    toLocalIsoDate
} from './productionCalendarUtils';
import { HolidayIcon } from './HolidayIcon';
import {
    createFactoryHoliday,
    deleteFactoryHoliday,
    extractApiErrorMessage
} from './productionCalendar.service';
import type { FactoryHoliday } from './productionCalendar.types';

interface FactoryHolidayPanelProps {
    customHolidays: FactoryHoliday[];
    viewYear: number;
    onBack: () => void;
    onChanged: () => void;
}

export const FactoryHolidayPanel: React.FC<FactoryHolidayPanelProps> = ({
    customHolidays,
    viewYear,
    onBack,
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
        <div className="flex flex-col space-y-3.5 min-h-0 flex-1 overflow-y-auto pr-1">
            {/* Inline Panel Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-dark-border">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onBack}
                        title="Back to deadlines"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-card transition-colors"
                    >
                        <Icons.ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-dark-text">
                        Factory &amp; Public Holidays
                    </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">{viewYear}</span>
            </div>

            {errorMsg && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium">
                    <Icons.AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* Add Custom Factory Holiday */}
            <form
                onSubmit={handleAddHoliday}
                className="p-3 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card space-y-2.5"
            >
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Add Custom Factory Holiday
                </p>
                <div className="space-y-2">
                    <IndianDateInput
                        value={date}
                        required
                        containerClassName="w-full"
                        onDateChange={setDate}
                        className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text focus:bg-white dark:focus:bg-dark-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                    />
                    <div className="flex gap-2 w-full">
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Holiday name..."
                            className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text focus:bg-white dark:focus:bg-dark-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                        />
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-primary hover:bg-primary-hover text-white transition-colors disabled:opacity-50 shrink-0"
                        >
                            Add
                        </button>
                    </div>
                </div>
            </form>

            {/* Custom Factory Holidays List */}
            <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    Custom Factory Holidays ({customHolidays.length})
                </h4>
                {customHolidays.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-1">
                        No custom factory holidays added.
                    </p>
                ) : (
                    <div className="max-h-32 overflow-y-auto divide-y divide-gray-100 dark:divide-dark-border rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card">
                        {customHolidays.map((holiday) => {
                            const theme = resolveHolidayVisualStyle(holiday.name, true);
                            return (
                                <div
                                    key={holiday._id}
                                    className="flex items-center justify-between px-3 py-2 text-xs"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 inline-flex items-center gap-1 ${theme.badgeClass}`}>
                                            <HolidayIcon
                                                iconKey={theme.iconKey}
                                                className="w-3.5 h-3.5 shrink-0"
                                            />
                                            <span>{formatDisplayDate(holiday.date)}</span>
                                        </span>
                                        <span className="font-medium text-slate-800 dark:text-dark-text truncate">
                                            {holiday.name}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDeletingHoliday(holiday)}
                                        title="Remove custom holiday"
                                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0"
                                    >
                                        <Icons.Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Yearly National & Gujarat Holidays */}
            <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    {viewYear} National &amp; Gujarat Holidays ({statutoryForYear.length})
                </h4>
                <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-dark-border divide-y divide-gray-100 dark:divide-dark-border bg-white dark:bg-dark-card">
                    {statutoryForYear.length === 0 ? (
                        <p className="text-xs text-slate-500 p-2.5">
                            Statutory presets cover 2025–2027. Use custom holidays above for additional years.
                        </p>
                    ) : (
                        statutoryForYear.map((entry) => {
                            const theme = resolveHolidayVisualStyle(entry.name, false);
                            return (
                                <div
                                    key={`${entry.date}-${entry.name}`}
                                    className="flex items-center justify-between px-3 py-1.5 text-xs"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-semibold text-slate-600 dark:text-slate-300 w-20 shrink-0">
                                            {formatDisplayDate(entry.date)}
                                        </span>
                                        <HolidayIcon
                                            iconKey={theme.iconKey}
                                            className="w-4 h-4 shrink-0"
                                        />
                                        <span className="text-slate-800 dark:text-dark-text font-medium truncate">
                                            {entry.name}
                                        </span>
                                    </div>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${theme.badgeClass}`}
                                    >
                                        {entry.category === 'national' ? 'National' : 'Gujarat'}
                                    </span>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            <ConfirmDialog
                isOpen={Boolean(deletingHoliday)}
                title="Remove Custom Holiday"
                message={
                    deletingHoliday
                        ? `Remove "${deletingHoliday.name}" (${formatDisplayDate(deletingHoliday.date)})?`
                        : ''
                }
                confirmLabel="Remove"
                variant="danger"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingHoliday(null)}
            />
        </div>
    );
};
