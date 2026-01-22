import React, { useState, useCallback } from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { AttendanceRow } from './AttendanceRow';
import { DailyWorkRecord, PayslipTotals } from './salary-utils';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { format } from 'date-fns';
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
}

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
    // loan fields removed
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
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
    // loan props removed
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
    onSave
}) => {
    // Internal state for forms
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate, setNewAdvanceDate] = useState(new Date().toISOString().split('T')[0]);

    // Period calculation
    const startDate = dailyRecords.length > 0 ? new Date(dailyRecords[0].date) : new Date();
    const endDate = dailyRecords.length > 0 ? new Date(dailyRecords[dailyRecords.length - 1].date) : new Date();
    const dateRangeString = `${format(startDate, 'dd/MMM/yyyy')} — ${format(endDate, 'dd/MMM/yyyy')}`;

    // Edit advance state
    const [editingAdvanceId, setEditingAdvanceId] = useState<string | null>(null);
    const [editAdvanceAmount, setEditAdvanceAmount] = useState<number>(0);
    const [editAdvanceReason, setEditAdvanceReason] = useState('');
    const [editAdvanceDate, setEditAdvanceDate] = useState('');

    // Loan System State
    const [loanLedger, setLoanLedger] = useState<ILoanLedger | null>(null);
    const [showLoanForm, setShowLoanForm] = useState(false);
    const [newLoanAmount, setNewLoanAmount] = useState<number>(0);
    const [newLoanDate, setNewLoanDate] = useState(new Date().toISOString().split('T')[0]);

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
            setLoanLedger(response.data);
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

    const handleAddLoan = async () => {
        if (!newLoanAmount || !newLoanDate) return;
        try {
            await api.post(`/employees/${employee.id}/loans`, {
                amount: newLoanAmount,
                date: newLoanDate
            });

            // Allow backend to process, then refresh ledger
            await fetchLedger();

            setShowLoanForm(false);
            setNewLoanAmount(0);
        } catch (error) {
            console.error('Failed to add loan:', error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const msg = (error as any).response?.data?.message || (error as any).message || 'Failed to add loan';
            alert(`Error: ${msg}`);
        }
    };

    const handleUpdateDeduction = async (amount: number) => {
        if (!loanLedger) return;
        try {
            // Optimistic update
            const updatedLedger = { ...loanLedger, deductionAmount: amount, closingBalance: loanLedger.openingBalance - amount };
            setLoanLedger(updatedLedger);

            await api.put(`/employees/${employee.id}/loans/ledger/${loanLedger._id}`, { amount });
            // Ideally re-fetch to confirm
            fetchLedger();
        } catch (error) {
            console.error('Failed to update deduction:', error);
            fetchLedger(); // Revert on error
        }
    };

    // Loan internal state REMOVED

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-6 overflow-hidden">
            <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-[32px] w-full max-w-[1400px] h-[95vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/10">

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
                            <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#10b981] rounded-full border-[4px] border-[#1e293b] flex items-center justify-center">
                                <div className="w-1.5 h-1.5 bg-white rounded-full opacity-50"></div>
                            </div>
                        </div>

                        {/* Info Block */}
                        <div>
                            <div className="flex items-center gap-6 mb-1.5">
                                <h2 className="text-3xl font-black text-white tracking-tight leading-none">{employee.name}</h2>

                                {/* Period Badge */}
                                <div className="flex flex-col border-l-2 border-white/10 pl-6 py-0.5">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1.5">Current Period</span>
                                    <span className="text-sm font-bold text-slate-200 leading-none font-mono tracking-wide">{dateRangeString}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-md border border-emerald-400/20">
                                    ₹{employee.per_day_salary?.toLocaleString()}/Day • ₹{Math.round((employee.per_day_salary || 0) / 9).toLocaleString()}/Hr
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Right Actions */}
                    <div className="flex items-center gap-8">
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Net Payable</div>
                            <div className="text-4xl font-black text-white leading-none tracking-tight">₹{totals.netPay.toLocaleString()}</div>
                        </div>

                        <div className="h-10 w-px bg-white/10"></div>

                        <div className="flex items-center gap-3">
                            {onSave && !isFinalized && (
                                <button
                                    onClick={onSave}
                                    className="h-11 px-10 min-w-[140px] justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-600/20 group"
                                >
                                    <Icons.Save className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                    Save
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
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div className="max-w-4xl mx-auto space-y-8">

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
                                        <span className="text-xs font-bold text-slate-300">{totals.totalOTHours.toFixed(1)} Hrs OT</span>
                                    </div>
                                </div>
                            </div>

                            {/* Table Header */}
                            <GlassCard className="overflow-hidden border-0 bg-[#1e293b]/30 ring-1 ring-white/5">
                                <div className="grid grid-cols-[0.8fr_1.3fr_1.3fr_0.9fr_1fr_1.3fr_0.9fr_0.7fr_1fr] gap-2 px-6 py-4 bg-[#1e293b]/50 border-b border-white/5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    <div className="pl-1">Date</div>
                                    <div>In</div>
                                    <div>Out</div>
                                    <div>Break</div>
                                    <div>Shift</div>
                                    <div className="text-center">Status</div>
                                    <div className="text-center">Hours</div>
                                    <div className="text-center">OT</div>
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
                    <div className="w-[420px] bg-[#111827]/80 border-l border-white/10 flex flex-col h-full overflow-y-auto custom-scrollbar shadow-2xl z-10 backdrop-blur-sm">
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

                                {/* Summary Card */}
                                <div className="p-3 bg-gradient-to-br from-red-500/10 to-rose-500/5 rounded-xl border border-red-500/20 flex justify-between items-center mb-4">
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
                                            <div key={entry.id} className="group p-3 bg-[#1e293b]/50 border border-white/5 rounded-xl hover:border-blue-500/30 transition-colors">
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
                                                    <div className="flex items-center justify-between group-hover:translate-x-1 transition-transform">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                                                <Icons.Wallet className="w-4 h-4 text-red-500" />
                                                            </div>
                                                            <div>
                                                                <div className="text-sm font-bold text-white">{entry.reason || 'Advance'}</div>
                                                                <div className="text-[10px] font-medium text-slate-500">{new Date(entry.date).toLocaleDateString()}</div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-sm font-black text-red-400 bg-red-500/5 px-2 py-1 rounded-md border border-red-500/10">-₹{entry.amount.toLocaleString()}</span>
                                                            {!isFinalized && (
                                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
                            </div>



                            {/* Employee Loan Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Employee Loan</h3>
                                    <div className="flex items-center gap-3">
                                        {loanLedger && loanLedger.openingBalance > 0 && (
                                            <span className="px-1.5 py-0.5 bg-violet-500/10 text-violet-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-violet-500/20">Active</span>
                                        )}
                                        {!isFinalized && (
                                            <button
                                                onClick={() => setShowLoanForm(!showLoanForm)}
                                                className="text-xs bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-lg font-bold transition-colors border border-white/5 flex items-center gap-1.5"
                                            >
                                                <Icons.Plus className="w-3.5 h-3.5" />
                                                <span>Add Loan</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {showLoanForm && !isFinalized && (
                                    <div className="p-4 bg-[#1e293b]/50 rounded-xl mb-4 animate-in slide-in-from-top-2 border border-white/10">
                                        <input
                                            type="number"
                                            value={newLoanAmount || ''}
                                            onChange={e => setNewLoanAmount(Number(e.target.value))}
                                            placeholder="Loan Amount (₹)"
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-white placeholder:text-slate-600"
                                        />

                                        <input
                                            type="date"
                                            value={newLoanDate}
                                            onChange={e => setNewLoanDate(e.target.value)}
                                            className="w-full mb-3 px-3 py-2 bg-[#0f172a] border border-white/10 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-white placeholder:text-slate-600"
                                        />
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setShowLoanForm(false)}
                                                className="flex-1 py-2 text-xs font-bold text-slate-400 hover:bg-white/5 rounded-lg"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                onClick={handleAddLoan}
                                                className="flex-1 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-violet-500/20"
                                            >
                                                Add Loan
                                            </button>
                                        </div>
                                    </div>
                                )}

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
                                            {loanLedger.newLoanTotal > 0 && (
                                                <div className="text-right">
                                                    <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-0.5">New Loan</div>
                                                    <div className="text-sm font-bold text-emerald-400">+₹{loanLedger.newLoanTotal.toLocaleString()}</div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="h-px bg-white/5 my-3"></div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-slate-400">Deduction this Period:</span>
                                            {isFinalized ? (
                                                <span className="text-sm font-bold text-red-400">-₹{loanLedger.deductionAmount.toLocaleString()}</span>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-red-400 text-sm font-bold">-₹</span>
                                                    <input
                                                        type="number"
                                                        value={loanLedger.deductionAmount || ''}
                                                        onChange={(e) => handleUpdateDeduction(Number(e.target.value))}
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
                                                {totals.totalOTHours} Hrs <span className="text-slate-500">x</span> ₹{Math.round(((employee.per_day_salary || 0) / 9) * 1.5).toLocaleString()}/hr
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-xl font-black text-white">₹{totals.totalOTPay.toLocaleString()}</div>
                                </div>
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
                                                    <span className="font-bold text-red-400">Loan EMI</span>
                                                    <span className="font-bold text-red-400">-₹{totals.loanDeduction.toLocaleString()}</span>
                                                </div>
                                            )}

                                            <div className="h-px bg-white/10 my-1.5"></div>

                                            {/* Net Pay */}
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="font-bold text-emerald-300">Net Payable</span>
                                                <span className="font-black text-emerald-400 text-base">₹{totals.netPay.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Attendance Bonus Section */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-white">Attendance Bonus</h3>
                                    {totals.attendanceBonus > 0 && (
                                        <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-emerald-500/20">Applied</span>
                                    )}
                                </div>

                                <div className="p-3 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 rounded-xl border border-emerald-500/20 flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                                            <Icons.Zap className="w-4 h-4 text-emerald-400" />
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-emerald-400/80 font-bold uppercase tracking-wider mb-0.5">Bonus Calculation</div>
                                            <div className="text-xs text-slate-300 font-medium">
                                                {totals.presentDays} Days <span className="text-slate-500">x</span> ₹35/day
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-xl font-black text-white">₹{totals.attendanceBonus.toLocaleString()}</div>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
