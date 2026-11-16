import React, { useState, useCallback, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { AttendanceRow } from './AttendanceRow';
import { DailyWorkRecord, PayslipTotals, formatDecimalAsTime, calculateSplitBonus } from './salary-utils';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { format, getISOWeek } from 'date-fns';
import api from '../../services/api';
import { fetchKioskAttendanceLogs } from './payroll.service';
import { UIEmployee, AdvanceEntry } from './types';
import { TimesheetAdvanceSection } from './components/TimesheetAdvanceSection';
import { TimesheetLoanSection, ILoanLedger } from './components/TimesheetLoanSection';
import { TimesheetManualAdjustments } from './components/TimesheetManualAdjustments';
import { TimesheetSummaryFooter } from './components/TimesheetSummaryFooter';

interface TimesheetModalProps {
    employee: UIEmployee;
    dailyRecords: DailyWorkRecord[];
    updateRecord: (index: number, field: keyof DailyWorkRecord, value: string | number | boolean) => void;
    advanceEntries: AdvanceEntry[];
    setAdvanceEntries: React.Dispatch<React.SetStateAction<AdvanceEntry[]>>;
    totals: PayslipTotals;
    isFinalized: boolean;
    onSave?: () => void;
    onClose: () => void;
    onLoanDeductionChange?: (amount: number, openingBalance: number) => void;
    bonusAmount?: number;
    bonusDays?: number;
    hourlyRate?: number;
    manualAdditions: number;
    manualDeductions: number;
    manualReason: string;
    onUpdateManualAdjustment: (type: 'add' | 'subtract', amount: number, reason: string) => void;
}

export const TimesheetModal: React.FC<TimesheetModalProps> = ({
    employee,
    dailyRecords,
    updateRecord,
    advanceEntries,
    setAdvanceEntries,
    totals,
    isFinalized,
    onClose,
    onSave,
    onLoanDeductionChange,
    bonusAmount = 0,
    bonusDays = 0,
    hourlyRate = 0,
    manualAdditions = 0,
    manualDeductions = 0,
    manualReason = '',
    onUpdateManualAdjustment
}) => {
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    // Dynamic split-bonus calculation responsive to timesheet edits
    const initialSplitBonusRef = React.useRef(
        calculateSplitBonus(
            dailyRecords.map(r => ({
                date: r.date,
                normalHours: r.normalHours,
                otHours: r.otHours,
                dailyEarnings: r.dailyEarnings,
                startTime: r.startTime,
                travelStartTime: r.travelStartTime,
                otStartTime: r.otStartTime,
            }))
        )
    );

    const currentSplitBonus = useMemo(() => {
        return calculateSplitBonus(
            dailyRecords.map(r => ({
                date: r.date,
                normalHours: r.normalHours,
                otHours: r.otHours,
                dailyEarnings: r.dailyEarnings,
                startTime: r.startTime,
                travelStartTime: r.travelStartTime,
                otStartTime: r.otStartTime,
            }))
        );
    }, [dailyRecords]);

    const liveBonusDays = useMemo(() => {
        const currentPeriodDays = currentSplitBonus.oldDays + currentSplitBonus.newDays;
        const initialPeriodDays = initialSplitBonusRef.current.oldDays + initialSplitBonusRef.current.newDays;
        const pastDays = Math.max(0, bonusDays - initialPeriodDays);
        return pastDays + currentPeriodDays;
    }, [bonusDays, currentSplitBonus.oldDays, currentSplitBonus.newDays]);

    const liveBonusAmount = useMemo(() => {
        const pastBonus = Math.max(0, bonusAmount - initialSplitBonusRef.current.bonusAmount);
        return pastBonus + currentSplitBonus.bonusAmount;
    }, [bonusAmount, currentSplitBonus.bonusAmount]);

    // Period calculation
    const startDate = dailyRecords.length > 0 ? new Date(dailyRecords[0].date) : new Date();
    const endDate = dailyRecords.length > 0 ? new Date(dailyRecords[dailyRecords.length - 1].date) : new Date();
    const dateRangeString = `${format(startDate, 'dd/MMM/yyyy')} — ${format(endDate, 'dd/MMM/yyyy')}`;

    // Loan System State
    const [loanLedger, setLoanLedger] = useState<ILoanLedger | null>(null);

    const loanDeductionChangeRef = React.useRef(onLoanDeductionChange);
    React.useEffect(() => {
        loanDeductionChangeRef.current = onLoanDeductionChange;
    }, [onLoanDeductionChange]);

    const fetchLedger = useCallback(async () => {
        try {
            if (!dailyRecords.length) return;
            const sDate = dailyRecords[0].date;
            const eDate = dailyRecords[dailyRecords.length - 1].date;

            const response = await api.get(`/employees/${employee.id}/loans/ledger`, {
                params: { startDate: sDate, endDate: eDate }
            });
            const ledgerData = response.data;
            setLoanLedger(ledgerData);

            if (loanDeductionChangeRef.current && ledgerData) {
                loanDeductionChangeRef.current(ledgerData.deductionAmount || 0, ledgerData.openingBalance || 0);
            }
        } catch (error) {
            console.error('Failed to fetch loan ledger:', error);
        }
    }, [employee.id, dailyRecords]);

    React.useEffect(() => {
        if (employee.id && dailyRecords.length > 0) {
            fetchLedger();
        }
    }, [employee.id, dailyRecords, fetchLedger]);

    const handleUpdateDeduction = (amount: number) => {
        if (!loanLedger) return;

        const updatedLedger = { ...loanLedger, deductionAmount: amount, closingBalance: loanLedger.openingBalance - amount };
        setLoanLedger(updatedLedger);

        if (onLoanDeductionChange) {
            onLoanDeductionChange(amount, loanLedger.openingBalance);
        }
    };

    // Sync kiosk attendance logs
    const handleSyncKiosk = useCallback(async (force = false) => {
        if (!dailyRecords.length || isFinalized) return;

        try {
            setIsSyncing(true);
            const startDateStr = dailyRecords[0].date;
            const endDateStr = dailyRecords[dailyRecords.length - 1].date;

            const logs = await fetchKioskAttendanceLogs(employee.id, startDateStr, endDateStr);
            const logsByDate: { [key: string]: { in?: string; out?: string } } = {};

            logs.forEach((log: any) => {
                const logDate = new Date(log.timestamp);
                const dateStr = format(logDate, 'yyyy-MM-dd');
                const timeStr = format(logDate, 'HH:mm');

                if (!logsByDate[dateStr]) logsByDate[dateStr] = {};

                if (log.type === 'IN') {
                    if (!logsByDate[dateStr].in || timeStr < logsByDate[dateStr].in!) {
                        logsByDate[dateStr].in = timeStr;
                    }
                } else if (log.type === 'OUT') {
                    if (!logsByDate[dateStr].out || timeStr > logsByDate[dateStr].out!) {
                        logsByDate[dateStr].out = timeStr;
                    }
                }
            });

            dailyRecords.forEach((record, index) => {
                const dayLogs = logsByDate[record.date];
                if (force) {
                    updateRecord(index, 'startTime', dayLogs?.in || '');
                    updateRecord(index, 'endTime', dayLogs?.out || '');
                } else if (dayLogs) {
                    if (dayLogs.in && !record.startTime) updateRecord(index, 'startTime', dayLogs.in);
                    if (dayLogs.out && !record.endTime) updateRecord(index, 'endTime', dayLogs.out);
                }
            });
        } catch (error) {
            console.error('Sync kiosk logs failed:', error);
        } finally {
            setIsSyncing(false);
        }
    }, [dailyRecords, isFinalized, employee.id, updateRecord]);

    React.useEffect(() => {
        handleSyncKiosk(false);
    }, [employee.id, isFinalized]);

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-50 p-6 overflow-hidden">
            <div className="bg-white dark:bg-dark-card rounded-[24px] w-full max-w-[1350px] h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-200 dark:border-dark-border font-['DM_Sans',sans-serif]">

                {/* Header */}
                <div className="bg-slate-50 dark:bg-dark-bg px-8 py-5 border-b border-slate-200 dark:border-dark-border flex items-center justify-between shrink-0 z-20 backdrop-blur-xl">
                    <div className="flex items-center gap-6">
                        <div className="relative group">
                            <div className="w-[72px] h-[72px] rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border p-0.5 shadow-sm transition-transform group-hover:scale-105 duration-300">
                                <div className="w-full h-full bg-slate-50 dark:bg-dark-bg rounded-[14px] overflow-hidden flex items-center justify-center text-blue-600">
                                    <LazyAvatar
                                        employeeId={employee.id}
                                        name={employee.first_name}
                                        size={72}
                                        variant="simple"
                                        className="w-full h-full"
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center gap-6 mb-1.5">
                                <div className="flex items-center gap-3">
                                    <h2 className="text-3xl font-black text-slate-900 dark:text-dark-text tracking-tight leading-none">{employee.name}</h2>
                                </div>

                                <div className="flex flex-col border-l-2 border-slate-200 dark:border-dark-border pl-6 py-0.5">
                                    <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest leading-none mb-0.5">Current Period</span>
                                    <div className="flex flex-col">
                                        <span className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight leading-tight">
                                            Week {getISOWeek(startDate)}{getISOWeek(endDate) !== getISOWeek(startDate) ? `-${getISOWeek(endDate)}` : ''}
                                        </span>
                                        <span className="text-xs font-bold text-slate-400 font-mono tracking-wide">{dateRangeString}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
                                    ₹{employee.per_day_salary?.toLocaleString()}/Day • ₹{Math.round(hourlyRate).toLocaleString()}/Hr
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-8">
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1">Net Payable</div>
                            <div className="text-4xl font-black text-slate-900 dark:text-dark-text leading-none tracking-tight">₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}</div>
                        </div>

                        <div className="h-10 w-px bg-slate-200"></div>

                        <div className="flex items-center gap-3">
                            {!isFinalized && (
                                <button
                                    onClick={() => handleSyncKiosk(true)}
                                    disabled={isSyncing}
                                    title="Sync kiosk attendance logs"
                                    className={`h-11 px-5 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 dark:bg-dark-hover dark:hover:bg-slate-700 text-slate-700 dark:text-dark-text rounded-xl font-bold flex items-center gap-2 transition-all border border-slate-200 dark:border-dark-border ${isSyncing ? 'opacity-70 cursor-wait' : ''}`}
                                >
                                    <Icons.RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                                    <span>{isSyncing ? 'Syncing...' : 'Sync Kiosk'}</span>
                                </button>
                            )}
                            {onSave && !isFinalized && (
                                <button
                                    onClick={async () => {
                                        setIsSaving(true);
                                        try {
                                            if (loanLedger) {
                                                await api.put(`/employees/${employee.id}/loans/ledger/${loanLedger._id}`, { amount: loanLedger.deductionAmount });
                                            }
                                            await onSave();
                                        } finally {
                                            setIsSaving(false);
                                        }
                                    }}
                                    disabled={isSaving}
                                    className="h-11 px-7 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2.5 active:scale-95 disabled:opacity-50"
                                >
                                    <Icons.Save className="w-4 h-4" />
                                    <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                                </button>
                            )}
                            <button
                                onClick={onClose}
                                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 dark:bg-dark-hover text-slate-500 hover:text-slate-700 dark:text-dark-muted flex items-center justify-center transition-colors border border-slate-200 dark:border-dark-border"
                            >
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Body Content */}
                <div className="flex-1 overflow-hidden flex divide-x divide-slate-200 dark:divide-dark-border bg-slate-50 dark:bg-dark-bg/50">

                    {/* Left: Attendance Table */}
                    <div className="flex-1 overflow-y-auto px-8 py-6 custom-scrollbar bg-white dark:bg-dark-card">
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">Daily Attendance Records</h3>
                            <span className="text-xs text-slate-500 dark:text-dark-muted font-bold">14-Day Cycle</span>
                        </div>

                        <div className="border border-slate-200 dark:border-dark-border rounded-xl overflow-hidden shadow-sm">
                            <div className="flex flex-col">
                                {/* Header row — matches AttendanceRow's 9-column grid with identical padding/border nesting */}
                                <div className="bg-slate-50 dark:bg-dark-bg border-b border-slate-200 dark:border-dark-border px-2 pt-2 pb-0">
                                    <div className="px-2 py-2 border border-transparent">
                                        <div className="grid grid-cols-[0.8fr_1.15fr_1.15fr_0.7fr_0.8fr_1.6fr_0.7fr_0.6fr_1fr] gap-2 items-center w-full text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                            <div className="text-left pl-1">Date</div>
                                            <div className="text-center">In</div>
                                            <div className="text-center">Out</div>
                                            <div className="text-center">Break</div>
                                            <div className="text-center">Actions</div>
                                            <div className="text-center">Add / Remove</div>
                                            <div className="text-center">Total Time</div>
                                            <div className="text-right pr-2">Overtime</div>
                                            <div className="text-right pr-2">Daily Earnings</div>
                                        </div>
                                    </div>
                                </div>
                                {/* Rows */}
                                <div className="flex flex-col gap-2 p-2">
                                    {dailyRecords.map((record, index) => (
                                        <AttendanceRow
                                            key={record.date}
                                            record={record}
                                            index={index}
                                            globalIndex={index}
                                            updateRecord={updateRecord}
                                            isFinalized={isFinalized}
                                            date={record.date}
                                            defaultStartTime={employee.shift_start_time}
                                            defaultEndTime={employee.shift_end_time}
                                            defaultBreakMinutes={employee.break_time}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Deductions, Adjustments & Calculation Sidebar */}
                    <div className="w-[420px] bg-slate-50 dark:bg-dark-bg/60 p-6 overflow-y-auto border-l border-slate-200 dark:border-dark-border flex flex-col gap-6 custom-scrollbar shrink-0">

                        {/* Advance Salary Section */}
                        <TimesheetAdvanceSection
                            advanceEntries={advanceEntries}
                            setAdvanceEntries={setAdvanceEntries}
                            advanceDeductionTotal={totals.advanceDeduction}
                            isFinalized={isFinalized}
                        />

                        {/* Loan & Advance Ledger Section */}
                        <TimesheetLoanSection
                            loanLedger={loanLedger}
                            isFinalized={isFinalized}
                            onUpdateDeduction={handleUpdateDeduction}
                        />

                        {/* Overtime KPI */}
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-slate-900 dark:text-dark-text">Overtime</h3>
                                {totals.totalOTPay > 0 && (
                                    <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 text-[10px] font-bold uppercase rounded-md tracking-wider border border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400">
                                        Active
                                    </span>
                                )}
                            </div>

                            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex justify-between items-center shadow-sm dark:bg-amber-950/20 dark:border-amber-900/30">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-amber-900/20 flex items-center justify-center border border-amber-100 dark:border-amber-900/30">
                                        <Icons.Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                                    </div>
                                    <div>
                                        <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider mb-0.5">Overtime Calculation</div>
                                        <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                                            {formatDecimalAsTime(totals.totalOTHours)} Hrs <span className="text-slate-400">x</span> ₹{Math.round(hourlyRate * 1.5).toLocaleString()}/hr
                                        </div>
                                    </div>
                                </div>
                                <div className="text-xl font-black text-slate-900 dark:text-amber-200">₹{totals.totalOTPay.toLocaleString()}</div>
                            </div>
                        </div>

                        {/* Miscellaneous Manual Adjustments Section */}
                        <TimesheetManualAdjustments
                            manualAdditions={manualAdditions}
                            manualDeductions={manualDeductions}
                            manualReason={manualReason}
                            isFinalized={isFinalized}
                            onUpdateManualAdjustment={onUpdateManualAdjustment}
                        />

                        {/* Calculation Summary & Actions */}
                        <TimesheetSummaryFooter
                            totals={totals}
                            manualReason={manualReason}
                            liveBonusAmount={liveBonusAmount}
                            liveBonusDays={liveBonusDays}
                            bonusStrategyType={currentSplitBonus.strategyType}
                            splitDetails={{ oldDays: currentSplitBonus.oldDays, newDays: currentSplitBonus.newDays }}
                            isFinalized={isFinalized}
                            isSaving={isSaving}
                            onSave={onSave}
                            onClose={onClose}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
