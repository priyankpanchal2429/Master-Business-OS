import React, { useState, useCallback } from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { AttendanceRow } from './AttendanceRow';
import { DailyWorkRecord, PayslipTotals, formatDecimalAsTime } from './salary-utils';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { format, getISOWeek } from 'date-fns';
import api from '../../services/api';

interface ILoanLedger {
    _id: string;
    employeeId: string;
    periodStartDate: string;
    periodEndDate: string;
    openingBalance: number;
    newLoanTotal: number;
    deductionAmount: number;
    closingBalance: number;
    isFinalized: boolean;
    newLoansDetails?: { _id: string; date: string; amount: number; reason?: string }[];
}
// ... (skip down to render) ...
// Note: I can't skip in one replacement block unless I use multi_replace.
// I will split this into two replacements or one if contiguous?
// They are far apart (Line 10 and Line 509). I should use `multi_replace_file_content` or just two calls.
// Since tool definition says "Do NOT use this tool if you are only editing a single contiguous block",
// but here I have TWO modifications.
// I'll start with updating the Interface (lines 10-20) then the JSX.
// Wait, I can use multi_replace_file_content.


interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    role: string;
    department: string;
    profile_picture?: string;
    per_day_salary?: number;
    base_salary?: number;
    loan_total_amount?: number;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    // carry_forward_balance REMOVED
}

export interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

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
    // Internal state for forms
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate, setNewAdvanceDate] = useState(new Date().toISOString().split('T')[0]);
    const [isSaving, setIsSaving] = useState(false);

    // Period calculation
    const startDate = dailyRecords.length > 0 ? new Date(dailyRecords[0].date) : new Date();
    const endDate = dailyRecords.length > 0 ? new Date(dailyRecords[dailyRecords.length - 1].date) : new Date();
    const dateRangeString = `${format(startDate, 'dd/MMM/yyyy')} — ${format(endDate, 'dd/MMM/yyyy')}`;

    // Edit advance state
    const [editingAdvanceId, setEditingAdvanceId] = useState<string | null>(null);
    const [editAdvanceAmount, setEditAdvanceAmount] = useState<number>(0);
    const [editAdvanceReason, setEditAdvanceReason] = useState('');
    const [editAdvanceDate, setEditAdvanceDate] = useState('');

    // Miscellaneous State
    const [miscAmount, setMiscAmount] = useState<number>(manualAdditions || manualDeductions || 0);
    const [miscReason, setMiscReason] = useState<string>(manualReason || '');
    const [miscType, setMiscType] = useState<'add' | 'subtract'>(manualDeductions > 0 ? 'subtract' : 'add');
    const [showMiscForm, setShowMiscForm] = useState(false);

    // Update internal state when props change
    React.useEffect(() => {
        setMiscAmount(manualAdditions || manualDeductions || 0);
        setMiscReason(manualReason || '');
        setMiscType(manualDeductions > 0 ? 'subtract' : 'add');
    }, [manualAdditions, manualDeductions, manualReason]);

    const handleSaveMisc = () => {
        onUpdateManualAdjustment(miscType, miscAmount, miscReason);
        setShowMiscForm(false);
    };

    // Loan System State
    const [loanLedger, setLoanLedger] = useState<ILoanLedger | null>(null);


    // Use a ref for the callback to avoid infinite re-render loops
    // (inline arrow function from parent gets new reference every render)
    const loanDeductionChangeRef = React.useRef(onLoanDeductionChange);
    React.useEffect(() => {
        loanDeductionChangeRef.current = onLoanDeductionChange;
    }, [onLoanDeductionChange]);

    const fetchLedger = useCallback(async () => {
        try {
            if (!dailyRecords.length) return;
            const startDate = dailyRecords[0].date;
            const endDate = dailyRecords[dailyRecords.length - 1].date;

            const response = await api.get(`/employees/${employee.id}/loans/ledger`, {
                params: {
                    startDate,
                    endDate
                }
            });
            const ledgerData = response.data;
            setLoanLedger(ledgerData);
            // Propagate authoritative deduction amount and opening balance to parent
            if (loanDeductionChangeRef.current && ledgerData) {
                loanDeductionChangeRef.current(ledgerData.deductionAmount || 0, ledgerData.openingBalance || 0);
            }
        } catch (error) {
            console.error('Failed to fetch loan ledger:', error);
        }
    }, [employee.id, dailyRecords]);

    // Fetch Loan Ledger when Period Changes
    React.useEffect(() => {
        if (employee.id && dailyRecords.length > 0) {
            fetchLedger();
        }
    }, [employee.id, dailyRecords, fetchLedger]);



    const handleUpdateDeduction = (amount: number) => {
        if (!loanLedger) return;

        // 1. Optimistic Update (Local & Parent)
        const updatedLedger = { ...loanLedger, deductionAmount: amount, closingBalance: loanLedger.openingBalance - amount };
        setLoanLedger(updatedLedger);

        if (onLoanDeductionChange) {
            onLoanDeductionChange(amount, loanLedger.openingBalance);
        }
    };

    // Loan internal state REMOVED

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-6 overflow-hidden">
            <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-[24px] w-full max-w-[1350px] h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/10">

                {/* Header */}
                {/* Header */}
                <div className="bg-[#1e293b]/80 px-8 py-5 border-b border-white/5 flex items-center justify-between shrink-0 z-20 backdrop-blur-xl">
                    <div className="flex items-center gap-6">
                        {/* Avatar */}
                        <div className="relative group">
                            <div className="w-[72px] h-[72px] rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-0.5 shadow-lg shadow-blue-500/20 transition-transform group-hover:scale-105 duration-300">
                                <div className="w-full h-full bg-[#1e293b] rounded-[14px] overflow-hidden flex items-center justify-center">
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


                        {/* Info Block */}
                        <div>
                            <div className="flex items-center gap-6 mb-1.5">
                                <div className="flex items-center gap-3">
                                    <h2 className="text-3xl font-black text-white tracking-tight leading-none">{employee.name}</h2>
                                    {/* Carry forward badge REMOVED */}
                                </div>

                                {/* Period Badge */}
                                <div className="flex flex-col border-l-2 border-white/10 pl-6 py-0.5">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-0.5">Current Period</span>
                                    <div className="flex flex-col">
                                        <span className="text-2xl font-black text-white tracking-tight leading-tight">
                                            Week {getISOWeek(startDate)}{getISOWeek(endDate) !== getISOWeek(startDate) ? `-${getISOWeek(endDate)}` : ''}
                                        </span>
                                        <span className="text-xs font-bold text-slate-400 font-mono tracking-wide">{dateRangeString}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-md border border-emerald-400/20">
                                    ₹{employee.per_day_salary?.toLocaleString()}/Day • ₹{Math.round(hourlyRate).toLocaleString()}/Hr
                                </span>
                            </div>
                        </div>
                    </div>


                    {/* Right Actions */}
                    <div className="flex items-center gap-8">
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Net Payable</div>
                            <div className="text-4xl font-black text-white leading-none tracking-tight">₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}</div>
                        </div>

                        <div className="h-10 w-px bg-white/10"></div>

                        <div className="flex items-center gap-3">
                            {onSave && !isFinalized && (
                                <button
                                    onClick={async () => {
                                        setIsSaving(true);
                                        try {
                                            // 1. Save Loan Deduction first (if ledger exists)
                                            if (loanLedger) {
                                                await api.put(`/employees/${employee.id}/loans/ledger/${loanLedger._id}`, { amount: loanLedger.deductionAmount });
                                            }
                                            // 2. Save Timesheet
                                            await onSave();
                                        } catch (error) {
                                            console.error("Failed to save:", error);
                                            // Handle error if needed (maybe show toast?)
                                        } finally {
                                            setIsSaving(false);
                                        }
                                    }}
                                    disabled={isSaving}
                                    className={`h-11 px-10 min-w-[140px] justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-600/20 group ${isSaving ? 'opacity-70 cursor-wait' : ''}`}
                                >
                                    {isSaving ? (
                                        <>
                                            <Icons.Loader className="w-4 h-4 animate-spin" />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Icons.Save className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                            <span>Save</span>
                                        </>
                                    )}
                                </button>
                            )}
                            <button
                                onClick={onClose}
                                className="h-11 w-11 bg-white/5 hover:bg-white/10 active:bg-white/20 text-slate-400 hover:text-white rounded-full flex items-center justify-center transition-all backdrop-blur-sm border border-white/5 hover:border-white/10"
                            >
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 overflow-hidden flex bg-[#0f172a]/20">

                    {/* LEFT COLUMN: Attendance (Scrollable) */}
                    <div className="flex-1 overflow-y-auto p-0 custom-scrollbar">
                        <div className="w-full space-y-4 p-6">

                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-bold text-white">Attendance Log</h3>
                                    <p className="text-sm text-slate-400">Daily check-in and overtime records</p>
                                </div>
                                <div className="flex gap-4">
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1e293b] rounded-lg border border-white/5">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                                        <span className="text-xs font-bold text-slate-300">{totals.presentDays} Days Present</span>
                                    </div>
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1e293b] rounded-lg border border-white/5">
                                        <Icons.Clock className="w-3 h-3 text-white" />
                                        <span className="text-xs font-bold text-slate-300">{formatDecimalAsTime(totals.totalOTHours)} Hrs OT</span>
                                    </div>
                                </div>
                            </div>

                            {/* Table Header */}
                            <GlassCard className="overflow-hidden border-0 bg-[#1e293b]/30 ring-1 ring-white/5">
                                <div className="grid grid-cols-[0.8fr_1.15fr_1.15fr_0.7fr_0.8fr_1.6fr_0.7fr_0.6fr_1fr] gap-2 px-4 py-3 bg-[#1e293b]/50 border-b border-white/5 text-[10px] font-bold text-slate-500 uppercase tracking-wider items-center">
                                    <div className="pl-1">Date</div>
                                    <div className="text-center">In</div>
                                    <div className="text-center">Out</div>
                                    <div className="text-center">Break</div>
                                    <div className="text-center">Actions</div>
                                    <div className="text-center">Modifiers</div>
                                    <div className="text-center">Total Hrs</div>
                                    <div className="text-right pr-2">OT</div>
                                    <div className="text-right pr-2">Pay</div>
                                </div>

                                <div className="divide-y divide-white/5 p-2 space-y-1">
                                    {dailyRecords.map((rec, idx) => (
                                        <AttendanceRow
                                            key={rec.date}
                                            record={rec}
                                            index={idx}
                                            globalIndex={idx}
                                            updateRecord={updateRecord}
                                            isFinalized={isFinalized}
                                            date={rec.date}
                                            defaultStartTime={employee.shift_start_time}
                                            defaultEndTime={employee.shift_end_time}
                                            defaultBreakMinutes={employee.break_time}
                                        />
                                    ))}
                                </div>
                            </GlassCard>
                        </div>
                    </div>

                    {/* RIGHT COLUMN: Financials (Fixed Width) */}
                    <div className="w-[380px] bg-[#111827]/80 border-l border-white/10 flex flex-col h-full overflow-y-auto custom-scrollbar shadow-2xl z-10 backdrop-blur-sm">
                        <div className="p-8 space-y-8">

                            {/* Deductions Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Advance Salary</h3>
                                    <div className="flex items-center gap-3">
                                        {totals.advanceDeduction > 0 && (
                                            <span className="px-1.5 py-0.5 bg-red-500/10 text-red-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-red-500/20">Active</span>
                                        )}
                                        {!isFinalized && (
                                            <button
                                                onClick={() => setShowAdvanceForm(!showAdvanceForm)}
                                                className="text-xs bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-lg font-bold transition-colors border border-white/5 flex items-center gap-1.5"
                                            >
                                                <Icons.Plus className="w-3.5 h-3.5" />
                                                <span>Add</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {advanceEntries.length === 0 && (
                                    <div className="text-center py-6 border-2 border-dashed border-white/5 rounded-xl bg-white/[0.02] mb-4">
                                        <p className="text-xs text-slate-500 font-medium">No advances recorded</p>
                                    </div>
                                )}



                                {showAdvanceForm && !isFinalized && (
                                    <div className="p-4 bg-[#1e293b]/50 rounded-xl mb-4 animate-in slide-in-from-top-2 border border-white/10">
                                        <input
                                            type="number"
                                            value={newAdvanceAmount || ''}
                                            onChange={e => setNewAdvanceAmount(Number(e.target.value))}
                                            placeholder="Amount (₹)"
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white placeholder:text-slate-600"
                                        />
                                        <input
                                            type="text"
                                            value={newAdvanceReason}
                                            onChange={e => setNewAdvanceReason(e.target.value)}
                                            placeholder="Reason"
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white placeholder:text-slate-600"
                                        />
                                        <input
                                            type="date"
                                            value={newAdvanceDate}
                                            onChange={e => setNewAdvanceDate(e.target.value)}
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white placeholder:text-slate-600"
                                        />
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setShowAdvanceForm(false)}
                                                className="flex-1 py-2 text-xs font-bold text-slate-400 hover:bg-white/5 rounded-lg"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                onClick={() => {
                                                    if (newAdvanceAmount > 0) {
                                                        setAdvanceEntries(prev => [...prev, { id: Date.now().toString(), amount: newAdvanceAmount, reason: newAdvanceReason, date: newAdvanceDate }]);
                                                        setNewAdvanceAmount(0); setNewAdvanceReason(''); setShowAdvanceForm(false);
                                                    }
                                                }}
                                                className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-blue-500/20"
                                            >
                                                Add Deduction
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {advanceEntries.length > 0 && (
                                    <div className="space-y-2">
                                        {advanceEntries.map(entry => (
                                            <div key={entry.id} className="group p-3 bg-[#1e293b]/50 border border-white/5 rounded-xl">
                                                {editingAdvanceId === entry.id ? (
                                                    // Edit Mode
                                                    <div className="space-y-3">
                                                        <input
                                                            type="number"
                                                            value={editAdvanceAmount || ''}
                                                            onChange={e => setEditAdvanceAmount(Number(e.target.value))}
                                                            placeholder="Amount (₹)"
                                                            className="w-full px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editAdvanceReason}
                                                            onChange={e => setEditAdvanceReason(e.target.value)}
                                                            placeholder="Reason"
                                                            className="w-full px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white"
                                                        />
                                                        <input
                                                            type="date"
                                                            value={editAdvanceDate}
                                                            onChange={e => setEditAdvanceDate(e.target.value)}
                                                            className="w-full px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white"
                                                        />
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => setEditingAdvanceId(null)}
                                                                className="flex-1 py-2 text-xs font-bold text-slate-400 hover:bg-white/5 rounded-lg"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    if (editAdvanceAmount > 0) {
                                                                        setAdvanceEntries(prev => prev.map(e =>
                                                                            e.id === entry.id
                                                                                ? { ...e, amount: editAdvanceAmount, reason: editAdvanceReason, date: editAdvanceDate }
                                                                                : e
                                                                        ));
                                                                        setEditingAdvanceId(null);
                                                                    }
                                                                }}
                                                                className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold"
                                                            >
                                                                Save
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    // View Mode
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                                                <Icons.Wallet className="w-4 h-4 text-red-500" />
                                                            </div>
                                                            <div>
                                                                <div className="text-sm font-bold text-white">{entry.reason || 'Advance'}</div>
                                                                <div className="text-[10px] font-medium text-slate-500">{format(new Date(entry.date), 'dd/MMM/yyyy')}</div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-sm font-black text-red-400 bg-red-500/5 px-2 py-1 rounded-md border border-red-500/10">-₹{entry.amount.toLocaleString()}</span>
                                                            {!isFinalized && (
                                                                <div className="flex items-center gap-1">
                                                                    <button
                                                                        onClick={() => {
                                                                            setEditingAdvanceId(entry.id);
                                                                            setEditAdvanceAmount(entry.amount);
                                                                            setEditAdvanceReason(entry.reason);
                                                                            setEditAdvanceDate(entry.date);
                                                                        }}
                                                                        className="p-1.5 hover:bg-white/10 rounded-md text-slate-400 hover:text-blue-400 transition-colors"
                                                                    >
                                                                        <Icons.Edit className="w-3.5 h-3.5" />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => setAdvanceEntries(prev => prev.filter(e => e.id !== entry.id))}
                                                                        className="p-1.5 hover:bg-white/10 rounded-md text-slate-400 hover:text-red-400 transition-colors"
                                                                    >
                                                                        <Icons.Trash className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Summary Card */}
                                <div className="p-3 bg-gradient-to-br from-red-500/10 to-rose-500/5 rounded-xl border border-red-500/20 flex justify-between items-center mb-4 mt-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                            <Icons.Wallet className="w-4 h-4 text-red-400" />
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-red-400/80 font-bold uppercase tracking-wider mb-0.5">Total Advance</div>
                                            <div className="text-xs text-slate-300 font-medium">
                                                {advanceEntries.length} Records <span className="text-slate-500">•</span> Deducted
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-xl font-black text-white">₹{totals.advanceDeduction.toLocaleString()}</div>
                                </div>
                            </div>



                            {/* Employee Loan Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Employee Loan</h3>
                                    <div className="flex items-center gap-3">
                                        {loanLedger && loanLedger.openingBalance > 0 && (
                                            <span className="px-1.5 py-0.5 bg-violet-500/10 text-violet-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-violet-500/20">Active</span>
                                        )}
                                    </div>
                                </div>

                                {loanLedger ? (
                                    <div className="p-3 bg-gradient-to-br from-violet-500/10 to-purple-500/5 rounded-xl border border-violet-500/20 mb-6">
                                        <div className="flex justify-between items-center mb-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center border border-violet-500/20">
                                                    <Icons.Landmark className="w-4 h-4 text-violet-400" />
                                                </div>
                                                <div>
                                                    <div className="text-[10px] text-violet-400/80 font-bold uppercase tracking-wider mb-0.5">Opening Balance</div>
                                                    <div className="text-xl font-black text-white">₹{loanLedger.openingBalance.toLocaleString()}</div>
                                                </div>
                                            </div>
                                            {loanLedger.newLoansDetails && loanLedger.newLoansDetails.length > 0 ? (
                                                <div className="text-right space-y-1">
                                                    {loanLedger.newLoansDetails.map((loan) => (
                                                        <div key={loan._id}>
                                                            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-0.5">
                                                                New Loan • {format(new Date(loan.date), 'dd MMM')}
                                                            </div>
                                                            <div className="text-sm font-bold text-emerald-400">
                                                                +₹{loan.amount.toLocaleString()}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : loanLedger.newLoanTotal > 0 && (
                                                <div className="text-right">
                                                    <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-0.5">New Loan</div>
                                                    <div className="text-sm font-bold text-emerald-400">+₹{loanLedger.newLoanTotal.toLocaleString()}</div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Original Loan Total */}
                                        {(employee.loan_total_amount || 0) > 0 && (
                                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5 border-dashed">
                                                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Original Loan Amount</span>
                                                <span className="text-xs font-bold text-slate-400">₹{((employee.loan_total_amount || 0)).toLocaleString()}</span>
                                            </div>
                                        )}

                                        <div className="h-px bg-white/5 my-3"></div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-slate-400">Deduction this Period:</span>
                                            {isFinalized ? (
                                                <span className="text-sm font-bold text-red-400">-₹{loanLedger.deductionAmount.toLocaleString()}</span>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-red-400 text-sm font-bold">-₹</span>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        pattern="[0-9]*"
                                                        value={loanLedger.deductionAmount || ''}
                                                        onChange={(e) => {
                                                            const val = e.target.value.replace(/[^0-9]/g, '');
                                                            handleUpdateDeduction(val === '' ? 0 : parseInt(val));
                                                        }}
                                                        className="w-24 px-2 py-1 bg-[#0f172a] border border-white/10 rounded text-right text-sm font-bold text-white focus:outline-none focus:ring-1 focus:ring-violet-500/50"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5 border-dashed">
                                            <span className="text-xs font-bold text-slate-300">Closing Balance:</span>
                                            <span className="text-sm font-bold text-white">₹{loanLedger.closingBalance.toLocaleString()}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-6 border-2 border-dashed border-white/5 rounded-xl bg-white/[0.02] mb-6">
                                        <p className="text-xs text-slate-500 font-medium">No active loan ledger</p>
                                    </div>
                                )}
                            </div>

                            {/* Overtime Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Overtime</h3>
                                    {totals.totalOTPay > 0 && (
                                        <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-amber-500/20">Active</span>
                                    )}
                                </div>

                                <div className="p-3 bg-gradient-to-br from-amber-500/10 to-orange-500/5 rounded-xl border border-amber-500/20 flex justify-between items-center mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                                            <Icons.Clock className="w-4 h-4 text-amber-400" />
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-amber-400/80 font-bold uppercase tracking-wider mb-0.5">Overtime Calculation</div>
                                            <div className="text-xs text-slate-300 font-medium">
                                                {formatDecimalAsTime(totals.totalOTHours)} Hrs <span className="text-slate-500">x</span> ₹{Math.round(hourlyRate * 1.5).toLocaleString()}/hr
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-xl font-black text-white">₹{totals.totalOTPay.toLocaleString()}</div>
                                </div>
                            </div>

                            {/* Miscellaneous Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Miscellaneous</h3>
                                    {(manualAdditions > 0 || manualDeductions > 0) && (
                                        <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-md tracking-wider border ${manualAdditions > 0 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                                            Active
                                        </span>
                                    )}
                                    {!isFinalized && !showMiscForm && manualAdditions === 0 && manualDeductions === 0 && (
                                        <button
                                            onClick={() => setShowMiscForm(true)}
                                            className="text-xs bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-lg font-bold transition-colors border border-white/5 flex items-center gap-1.5"
                                        >
                                            <Icons.Plus className="w-3.5 h-3.5" />
                                            <span>Add</span>
                                        </button>
                                    )}
                                </div>

                                {showMiscForm ? (
                                    <div className="p-4 bg-[#1e293b]/50 rounded-xl mb-6 animate-in slide-in-from-top-2 border border-white/10">
                                        <div className="flex gap-2 mb-3">
                                            <button
                                                onClick={() => setMiscType('add')}
                                                className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-all ${miscType === 'add' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-[#0f172a] text-slate-400 border-white/5 hover:bg-white/5'}`}
                                            >
                                                Add (Pay)
                                            </button>
                                            <button
                                                onClick={() => setMiscType('subtract')}
                                                className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-all ${miscType === 'subtract' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-[#0f172a] text-slate-400 border-white/5 hover:bg-white/5'}`}
                                            >
                                                Subtract (Deduct)
                                            </button>
                                        </div>

                                        <input
                                            type="text"
                                            value={miscReason}
                                            onChange={e => setMiscReason(e.target.value)}
                                            placeholder="Reason (e.g. Incentive, Fine)"
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white placeholder:text-slate-600"
                                        />

                                        <input
                                            type="number"
                                            value={miscAmount || ''}
                                            onChange={e => setMiscAmount(Number(e.target.value))}
                                            placeholder="Amount (₹)"
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-white placeholder:text-slate-600"
                                        />

                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setShowMiscForm(false)}
                                                className="flex-1 py-2 text-xs font-bold text-slate-400 hover:bg-white/5 rounded-lg"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                onClick={handleSaveMisc}
                                                className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-blue-500/20"
                                            >
                                                Save
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    (manualAdditions > 0 || manualDeductions > 0) ? (
                                        <div className={`p-3 rounded-xl border flex justify-between items-center mb-6 ${manualAdditions > 0 ? 'bg-gradient-to-br from-emerald-500/10 to-teal-500/5 border-emerald-500/20' : 'bg-gradient-to-br from-red-500/10 to-rose-500/5 border-red-500/20'}`}>
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${manualAdditions > 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20'}`}>
                                                    {manualAdditions > 0 ? <Icons.ArrowUpRight className="w-4 h-4 text-emerald-400" /> : <Icons.ArrowDownRight className="w-4 h-4 text-red-400" />}
                                                </div>
                                                <div>
                                                    <div className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${manualAdditions > 0 ? 'text-emerald-400/80' : 'text-red-400/80'}`}>
                                                        {manualReason || 'Miscellaneous'}
                                                    </div>
                                                    <div className="text-xs text-slate-300 font-medium">
                                                        {manualAdditions > 0 ? 'Addition' : 'Deduction'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="text-xl font-black text-white">
                                                    {manualAdditions > 0 ? '+' : '-'}₹{(manualAdditions || manualDeductions).toLocaleString()}
                                                </div>
                                                {!isFinalized && (
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            onClick={() => setShowMiscForm(true)}
                                                            className="p-1.5 hover:bg-white/10 rounded-md text-slate-400 hover:text-blue-400 transition-colors"
                                                        >
                                                            <Icons.Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => onUpdateManualAdjustment('add', 0, '')}
                                                            className="p-1.5 hover:bg-white/10 rounded-md text-slate-400 hover:text-red-400 transition-colors"
                                                        >
                                                            <Icons.Trash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-center py-6 border-2 border-dashed border-white/5 rounded-xl bg-white/[0.02] mb-6 cursor-pointer hover:border-white/10 hover:bg-white/5 transition-all" onClick={() => !isFinalized && setShowMiscForm(true)}>
                                            <p className="text-xs text-slate-500 font-medium">No miscellaneous adjustments</p>
                                        </div>
                                    )
                                )}
                            </div>

                            {/* Summary Widget */}
                            <div>
                                <h3 className="font-bold text-white mb-4">Earnings Breakdown</h3>
                                <div className="p-1 rounded-2xl bg-gradient-to-b from-blue-500/20 to-blue-600/5 border border-blue-500/20">
                                    <div className="bg-[#0f172a]/60 p-5 rounded-xl backdrop-blur-md">
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="font-bold text-slate-200">Basic Salary</span>
                                                <span className="font-bold text-white">₹{totals.totalBasicPay.toLocaleString()}</span>
                                            </div>

                                            {totals.totalOTPay > 0 && (
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="font-bold text-amber-400">Overtime</span>
                                                    <span className="font-bold text-amber-400">+₹{totals.totalOTPay.toLocaleString()}</span>
                                                </div>
                                            )}

                                            {totals.advanceDeduction > 0 && (
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="font-bold text-red-400">Advance Salary</span>
                                                    <span className="font-bold text-red-400">-₹{totals.advanceDeduction.toLocaleString()}</span>
                                                </div>
                                            )}

                                            {totals.loanDeduction > 0 && (
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="font-bold text-red-400">Deduction this Period</span>
                                                    <span className="font-bold text-red-400">-₹{totals.loanDeduction.toLocaleString()}</span>
                                                </div>
                                            )}

                                            {/* Miscellaneous Breakdown */}
                                            {totals.manualAdditions > 0 && (
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="font-bold text-emerald-400">{manualReason || 'Misc Addition'}</span>
                                                    <span className="font-bold text-emerald-400">+₹{totals.manualAdditions.toLocaleString()}</span>
                                                </div>
                                            )}
                                            {totals.manualDeductions > 0 && (
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="font-bold text-red-400">{manualReason || 'Misc Deduction'}</span>
                                                    <span className="font-bold text-red-400">-₹{totals.manualDeductions.toLocaleString()}</span>
                                                </div>
                                            )}

                                            <div className="h-px bg-white/10 my-1.5"></div>

                                            {/* Net Pay */}
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="font-bold text-emerald-300">Net Payable</span>
                                                <span className="font-black text-emerald-400 text-base">₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Bonus Program Stats */}
                            {(bonusAmount > 0 || bonusDays > 0) && (
                                <div className="mt-6">
                                    <h3 className="font-bold text-white mb-4">Bonus Program</h3>
                                    <div className="p-3 bg-gradient-to-br from-purple-500/10 to-fuchsia-500/5 rounded-xl border border-purple-500/20">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                                                    <Icons.Zap className="w-4 h-4 text-purple-400" />
                                                </div>
                                                <div>
                                                    <div className="text-[10px] text-purple-400/80 font-bold uppercase tracking-wider mb-0.5">Bonus (Till Date)</div>
                                                    <div className="text-xs text-slate-300 font-medium">
                                                        {bonusDays} Days <span className="text-slate-500">accumulated</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-xl font-black text-white">₹{bonusAmount.toLocaleString()}</div>
                                        </div>
                                    </div>
                                </div>
                            )}



                        </div>
                    </div>
                </div>
            </div>
        </div >
    );
};
