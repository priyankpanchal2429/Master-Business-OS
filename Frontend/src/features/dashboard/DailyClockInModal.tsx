import React, { useEffect, useState } from 'react';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { useToast } from '../../components/ui/Toast';
import { extractApiErrorMessage } from './vehicleInsurance.service';
import {
    getTodayIstDateIso,
    normalizeTimeToHHmm,
    upsertEmployeeClockIn
} from '../payroll/payroll.service';

export interface AttendanceEmployeeSummary {
    id: string;
    name: string;
    role: string;
    status: string;
    punchIn: string;
    profile_picture?: string;
    date_of_birth?: string;
}

interface DailyClockInModalProps {
    employee: AttendanceEmployeeSummary | null;
    onClose: () => void;
    onSaved: (employeeId: string, clockInTimeHHmm: string) => void;
}

const PRESET_TIMES = ['08:30', '09:00', '09:30'] as const;

/**
 * Compact modal triggered when clicking an employee card in Daily Attendance
 * to log or update today's Clock-In time and sync it automatically to Payroll.
 */
export const DailyClockInModal: React.FC<DailyClockInModalProps> = ({
    employee,
    onClose,
    onSaved
}) => {
    const { showToast } = useToast();
    const [clockInTime, setClockInTime] = useState('09:00');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!employee) return;
        const initial =
            employee.status === 'Present' && employee.punchIn && employee.punchIn !== '-'
                ? normalizeTimeToHHmm(employee.punchIn, '09:00')
                : '09:00';
        setClockInTime(initial);
        setErrorMsg(null);
    }, [employee]);

    useEffect(() => {
        if (!employee) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !saving) {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [employee, saving, onClose]);

    if (!employee) return null;

    const todayIso = getTodayIstDateIso();
    const todayFormatted = new Date(`${todayIso}T00:00:00+05:30`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
    const isPresent = employee.status === 'Present';

    const setNowTime = () => {
        const istMs = Date.now() + 5.5 * 3600 * 1000;
        const istDate = new Date(istMs);
        const hh = String(istDate.getUTCHours()).padStart(2, '0');
        const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
        setClockInTime(`${hh}:${mm}`);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;

        const clean = normalizeTimeToHHmm(clockInTime, '');
        if (!clean) {
            setErrorMsg('Please select a valid clock-in time.');
            return;
        }

        try {
            setSaving(true);
            setErrorMsg(null);
            const result = await upsertEmployeeClockIn(employee.id, clean, todayIso);
            onSaved(employee.id, clean);
            showToast(
                result.mode === 'updated'
                    ? `Updated ${employee.name}'s clock-in to ${clean} (synced to Payroll)`
                    : `Clocked in ${employee.name} at ${clean} (synced to Payroll)`,
                'success'
            );
            onClose();
        } catch (err) {
            const msg = extractApiErrorMessage(err, 'Failed to save clock-in time');
            setErrorMsg(msg);
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            onClick={() => !saving && onClose()}
            className="fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="daily-clockin-modal-title"
                onClick={e => e.stopPropagation()}
                className="w-full max-w-sm bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-2xl p-5 space-y-4 animate-scale-in"
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-[52px] h-[52px] rounded-2xl overflow-hidden bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border shrink-0">
                            <LazyAvatar
                                employeeId={employee.id}
                                name={employee.name}
                                src={employee.profile_picture}
                                size={52}
                                variant="simple"
                                shape="square"
                                className="!w-full !h-full object-cover object-center"
                            />
                        </div>
                        <div className="min-w-0">
                            <h3
                                id="daily-clockin-modal-title"
                                className="text-base font-extrabold text-slate-900 dark:text-white truncate"
                            >
                                {employee.name}
                            </h3>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted truncate">
                                {employee.role && employee.role.trim() && employee.role.trim() !== '-'
                                    ? `${employee.role.trim()} · ${todayFormatted}`
                                    : todayFormatted}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        aria-label="Close clock-in dialog"
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-xs">
                    <span className="font-semibold text-slate-500 dark:text-dark-muted">
                        Current Status
                    </span>
                    <span
                        className={`font-bold tabular-nums ${
                            isPresent
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                        }`}
                    >
                        {isPresent && employee.punchIn !== '-'
                            ? `Present · In ${employee.punchIn}`
                            : 'Absent'}
                    </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                        <label
                            htmlFor="daily-clock-in-time-input"
                            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                            Today&apos;s Clock-In Time
                        </label>
                        <input
                            id="daily-clock-in-time-input"
                            type="time"
                            required
                            autoFocus
                            value={clockInTime}
                            onChange={e => setClockInTime(e.target.value)}
                            className="w-full h-12 px-4 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-lg font-extrabold font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        />

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {PRESET_TIMES.map(preset => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setClockInTime(preset)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors tabular-nums ${
                                        clockInTime === preset
                                            ? 'bg-primary text-white border-primary'
                                            : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 border-slate-200 dark:border-dark-border hover:border-slate-300'
                                    }`}
                                >
                                    {preset}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={setNowTime}
                                className="px-2.5 py-1 rounded-lg text-xs font-bold border bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
                            >
                                Now
                            </button>
                        </div>
                    </div>

                    <p className="text-[11px] font-medium text-slate-500 dark:text-dark-muted">
                        Saves directly to today&apos;s attendance and updates Payroll automatically.
                    </p>

                    {errorMsg && (
                        <div className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-700 dark:text-red-300">
                            {errorMsg}
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-dark-border">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-extrabold shadow-xs transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {saving && <Icons.Loader className="w-3.5 h-3.5 animate-spin" />}
                            <span>{isPresent && employee.punchIn !== '-' ? 'Update Time' : 'Save Clock-In'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
