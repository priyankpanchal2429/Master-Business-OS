import React, { useEffect, useState } from 'react';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { TimeInput } from '../../components/ui/TimeInput';
import { useToast } from '../../components/ui/Toast';
import { formatTime12Hour } from '../../utils/dateUtils';
import { extractApiErrorMessage } from './vehicleInsurance.service';
import {
    getTodayIstDateIso,
    normalizeTimeToHHmm,
    upsertEmployeeClockIn,
    upsertEmployeeClockOut
} from '../payroll/payroll.service';

export type DailyPunchType = 'IN' | 'OUT';

export interface AttendanceEmployeeSummary {
    id: string;
    name: string;
    role: string;
    status: string;
    punchIn: string;
    punchOut?: string;
    profile_picture?: string;
    date_of_birth?: string;
}

interface DailyClockInModalProps {
    employee: AttendanceEmployeeSummary | null;
    onClose: () => void;
    onSaved: (employeeId: string, punchType: DailyPunchType, timeHHmm: string) => void;
}

const CLOCK_IN_PRESETS = ['08:30', '09:00', '09:30'] as const;
const CLOCK_OUT_PRESETS = ['18:00', '18:30', '19:00'] as const;

/**
 * Picks the initial modal action: 1st tap on an Absent employee prompts Clock-In;
 * 2nd tap on an already Present employee prompts Clock-Out.
 */
export function resolveDefaultDailyPunchType(employee: AttendanceEmployeeSummary): DailyPunchType {
    const hasClockIn =
        employee.status === 'Present' &&
        Boolean(employee.punchIn) &&
        employee.punchIn !== '-';
    return hasClockIn ? 'OUT' : 'IN';
}

/**
 * Ensures Clock-Out happens strictly after Clock-In when an IN punch exists for today.
 * Returns null if valid, or a user-facing error message otherwise.
 */
export function validateClockOutAfterClockIn(
    clockInRaw: string | undefined,
    clockOutHHmm: string
): string | null {
    const cleanIn = normalizeTimeToHHmm(clockInRaw, '');
    if (!cleanIn) return null;
    if (clockOutHHmm <= cleanIn) {
        return `Clock-out time (${formatTime12Hour(clockOutHHmm)}) must be after clock-in time (${formatTime12Hour(cleanIn)}).`;
    }
    return null;
}

/**
 * Compact modal triggered when clicking an employee card in Daily Attendance
 * to log Clock-In (1st click) or Clock-Out (2nd click) and sync automatically to Payroll.
 */
export const DailyClockInModal: React.FC<DailyClockInModalProps> = ({
    employee,
    onClose,
    onSaved
}) => {
    const { showToast } = useToast();
    const [punchType, setPunchType] = useState<DailyPunchType>('IN');
    const [timeValue, setTimeValue] = useState('09:00');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const resolveInitialTimeForMode = (
        emp: AttendanceEmployeeSummary,
        mode: DailyPunchType
    ): string => {
        if (mode === 'OUT') {
            return emp.punchOut && emp.punchOut !== '-'
                ? normalizeTimeToHHmm(emp.punchOut, '18:00')
                : '18:00';
        }
        return emp.status === 'Present' && emp.punchIn && emp.punchIn !== '-'
            ? normalizeTimeToHHmm(emp.punchIn, '09:00')
            : '09:00';
    };

    useEffect(() => {
        if (!employee) return;
        const initialMode = resolveDefaultDailyPunchType(employee);
        setPunchType(initialMode);
        setTimeValue(resolveInitialTimeForMode(employee, initialMode));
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
    const hasClockIn = isPresent && employee.punchIn !== '-';
    const hasClockOut = Boolean(employee.punchOut && employee.punchOut !== '-');
    const presets = punchType === 'OUT' ? CLOCK_OUT_PRESETS : CLOCK_IN_PRESETS;

    const handleModeSwitch = (nextMode: DailyPunchType) => {
        if (nextMode === punchType || saving) return;
        setPunchType(nextMode);
        setTimeValue(resolveInitialTimeForMode(employee, nextMode));
        setErrorMsg(null);
    };

    const setNowTime = () => {
        const istMs = Date.now() + 5.5 * 3600 * 1000;
        const istDate = new Date(istMs);
        const hh = String(istDate.getUTCHours()).padStart(2, '0');
        const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
        setTimeValue(`${hh}:${mm}`);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;

        const clean = normalizeTimeToHHmm(timeValue, '');
        if (!clean) {
            setErrorMsg(`Please select a valid clock-${punchType.toLowerCase()} time.`);
            return;
        }

        if (punchType === 'OUT') {
            const orderError = validateClockOutAfterClockIn(employee.punchIn, clean);
            if (orderError) {
                setErrorMsg(orderError);
                return;
            }
        }

        try {
            setSaving(true);
            setErrorMsg(null);
            const result =
                punchType === 'IN'
                    ? await upsertEmployeeClockIn(employee.id, clean, todayIso)
                    : await upsertEmployeeClockOut(employee.id, clean, todayIso);
            onSaved(employee.id, punchType, clean);

            const actionLabel = punchType === 'IN' ? 'clock-in' : 'clock-out';
            const displayTime = formatTime12Hour(clean, clean);
            const verbLabel =
                result.mode === 'updated'
                    ? `Updated ${employee.name}'s ${actionLabel} to ${displayTime}`
                    : punchType === 'IN'
                    ? `Clocked in ${employee.name} at ${displayTime}`
                    : `Clocked out ${employee.name} at ${displayTime}`;
            showToast(`${verbLabel} (synced to Payroll)`, 'success');
            onClose();
        } catch (err) {
            const msg = extractApiErrorMessage(
                err,
                `Failed to save clock-${punchType.toLowerCase()} time`
            );
            setErrorMsg(msg);
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    const submitLabel =
        punchType === 'OUT'
            ? hasClockOut
                ? 'Update Clock-Out'
                : 'Save Clock-Out'
            : hasClockIn
            ? 'Update Clock-In'
            : 'Save Clock-In';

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
                        aria-label="Close attendance time dialog"
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-xs">
                    <span className="font-semibold text-slate-500 dark:text-dark-muted">
                        Today&apos;s Status
                    </span>
                    <span
                        className={`font-bold tabular-nums ${
                            hasClockIn
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                        }`}
                    >
                        {hasClockIn
                            ? hasClockOut
                                ? `In ${formatTime12Hour(employee.punchIn, employee.punchIn)} · Out ${formatTime12Hour(employee.punchOut, employee.punchOut || '')}`
                                : `Present · In ${formatTime12Hour(employee.punchIn, employee.punchIn)}`
                            : 'Absent'}
                    </span>
                </div>

                {hasClockIn && (
                    <div
                        className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border"
                        role="tablist"
                        aria-label="Attendance punch type"
                    >
                        {(['IN', 'OUT'] as const).map(mode => {
                            const active = punchType === mode;
                            return (
                                <button
                                    key={mode}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => handleModeSwitch(mode)}
                                    className={`py-1.5 px-3 rounded-xl text-xs font-extrabold transition-colors ${
                                        active
                                            ? mode === 'OUT'
                                                ? 'bg-amber-500 text-slate-950 shadow-xs'
                                                : 'bg-white dark:bg-dark-card text-primary shadow-xs'
                                            : 'text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    {mode === 'IN' ? 'Clock In' : 'Clock Out'}
                                </button>
                            );
                        })}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                        <label
                            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                            {punchType === 'OUT' ? "Today's Clock-Out Time" : "Today's Clock-In Time"}
                        </label>
                        <TimeInput
                            value={timeValue}
                            onChange={setTimeValue}
                            disabled={saving}
                            placeholder="09:00 AM"
                            className="w-full h-12 pl-4 pr-10 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-lg font-extrabold font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        />

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <button
                                type="button"
                                onClick={setNowTime}
                                className="px-2.5 py-1 rounded-lg text-xs font-bold border bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
                            >
                                Now
                            </button>
                            {presets.map(preset => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setTimeValue(preset)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors tabular-nums ${
                                        timeValue === preset
                                            ? punchType === 'OUT'
                                                ? 'bg-amber-500 text-slate-950 border-amber-500'
                                                : 'bg-primary text-white border-primary'
                                            : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 border-slate-200 dark:border-dark-border hover:border-slate-300'
                                    }`}
                                >
                                    {formatTime12Hour(preset, preset)}
                                </button>
                            ))}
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
                            className={`px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-xs transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 ${
                                punchType === 'OUT'
                                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                    : 'bg-primary hover:bg-primary-hover text-white'
                            }`}
                        >
                            {saving && <Icons.Loader className="w-3.5 h-3.5 animate-spin" />}
                            <span>{submitLabel}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
