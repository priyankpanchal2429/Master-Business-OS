import React, { useState } from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { AttendanceRow } from './AttendanceRow';
import { DailyWorkRecord, PayslipTotals } from './salary-utils';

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
    loan_active?: boolean;
    loan_weekly_deduction?: number;
    loan_total_amount?: number;
    loan_balance_amount?: number;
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
    onClose: () => void;
    currentLoanBalance: number;
    showLoanForm: boolean;
    setShowLoanForm: (show: boolean) => void;
    handleCreateLoan: (amount: number, deduction: number, date: string) => void;
    onSave?: () => void;
    onUpdateLoanDeduction?: (amount: number) => void;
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
    currentLoanBalance,
    showLoanForm,
    setShowLoanForm,
    handleCreateLoan,
    onSave,
    onUpdateLoanDeduction
}) => {
    // Internal state for forms
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate] = useState(new Date().toISOString().split('T')[0]);

    // Edit advance state
    const [editingAdvanceId, setEditingAdvanceId] = useState<string | null>(null);
    const [editAdvanceAmount, setEditAdvanceAmount] = useState<number>(0);
    const [editAdvanceReason, setEditAdvanceReason] = useState('');

    // Loan internal state
    const [newLoanAmount, setNewLoanAmount] = useState<number>(0);
    const newLoanDeduction = 500; // Fixed default deduction
    const [newLoanDate] = useState(new Date().toISOString().split('T')[0]);

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-6 overflow-hidden">
            <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-[32px] w-full max-w-[1400px] h-[95vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/10">

                {/* Header */}
                <div className="bg-[#1e293b]/50 px-8 py-6 border-b border-white/5 flex items-center justify-between shrink-0 z-20 backdrop-blur-md">
                    <div className="flex items-center gap-5">
                        <div className="relative">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-0.5 shadow-lg shadow-blue-500/20">
                                <div className="w-full h-full bg-[#1e293b] rounded-[14px] overflow-hidden flex items-center justify-center">
                                    {employee.profile_picture ? (
                                        <img src={employee.profile_picture} alt={employee.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-xl font-black text-blue-400">{employee.first_name[0]}</span>
                                    )}
                                </div>
                            </div>
                            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-[3px] border-[#1e293b]"></div>
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white tracking-tight">{employee.name}</h2>
                            <div className="flex items-center gap-3 mt-1">
                                <span className="text-base font-bold text-emerald-400">
                                    ₹{employee.per_day_salary?.toLocaleString()}/Day • ₹{Math.round((employee.per_day_salary || 0) / 9).toLocaleString()}/Hr
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Net Payable</div>
                            <div className="text-3xl font-black text-white leading-none tracking-tight">₹{totals.netPay.toLocaleString()}</div>
                        </div>
                        {onSave && (
                            <button
                                onClick={onSave}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-500/20 transition-all border border-blue-500/50 flex items-center gap-2"
                            >
                                <Icons.Save className="w-4 h-4" />
                                <span>Save</span>
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-slate-400 hover:text-white border border-white/5"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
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
                                    <h3 className="font-bold text-white">Deductions</h3>
                                    {!isFinalized && (
                                        <button
                                            onClick={() => setShowAdvanceForm(!showAdvanceForm)}
                                            className="text-xs bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-lg font-bold transition-colors border border-white/5"
                                        >
                                            + Advance
                                        </button>
                                    )}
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

                                {advanceEntries.length === 0 ? (
                                    <div className="text-center py-6 border-2 border-dashed border-white/5 rounded-xl bg-white/[0.02]">
                                        <p className="text-xs text-slate-500 font-medium">No advances recorded</p>
                                    </div>
                                ) : (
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
                                                                                ? { ...e, amount: editAdvanceAmount, reason: editAdvanceReason }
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

                            {/* Loan Section */}
                            <div className="pt-3 border-t border-white/5">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-bold text-white text-sm">Loans</h3>
                                    {currentLoanBalance > 0 && (
                                        <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-amber-500/20">Active</span>
                                    )}
                                </div>

                                {currentLoanBalance > 0 ? (
                                    <div className="bg-[#0f172a]/40 rounded-xl border border-white/5 p-4 font-mono text-sm">
                                        {/* Row 1: Opening Balance */}
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-slate-400 font-medium">Opening Balance</span>
                                            <span className="font-bold text-white tracking-wide">₹ {currentLoanBalance.toLocaleString()}</span>
                                        </div>

                                        {/* Row 2: Deduction (Editable) */}
                                        <div className="flex justify-between items-center mb-3 group">
                                            <div className="flex items-center gap-2">
                                                <span className="text-red-400 font-medium group-hover:text-red-300 transition-colors">Deduction</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-red-400 font-bold">- ₹</span>
                                                <input
                                                    type="number"
                                                    value={totals.loanDeduction || ''}
                                                    onChange={(e) => onUpdateLoanDeduction?.(Number(e.target.value))}
                                                    disabled={isFinalized}
                                                    className="w-24 bg-[#1e293b] border border-white/10 rounded px-2 py-0.5 text-right font-bold text-red-400 focus:outline-none focus:border-red-500/50 focus:bg-[#1e293b]/80 transition-all placeholder:text-red-900/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                    placeholder="0"
                                                />
                                            </div>
                                        </div>

                                        {/* Divider */}
                                        <div className="h-px bg-white/10 border-t border-dashed border-slate-600 mb-3 mx-1"></div>

                                        {/* Row 3: Balance Due */}
                                        <div className="flex justify-between items-center">
                                            <span className="text-emerald-400 font-bold">Balance Due</span>
                                            <span className="font-black text-emerald-400 tracking-wide text-base">
                                                ₹ {Math.max(0, currentLoanBalance - totals.loanDeduction).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    !showLoanForm ? (
                                        <button
                                            onClick={() => setShowLoanForm(true)}
                                            className="w-full py-3 border-2 border-dashed border-white/10 rounded-xl text-slate-500 font-bold text-xs hover:border-blue-500/50 hover:text-blue-400 hover:bg-blue-500/5 transition-all flex flex-col items-center gap-1"
                                        >
                                            <Icons.Plus className="w-4 h-4" />
                                            <span>Issue New Loan</span>
                                        </button>
                                    ) : (
                                        <div className="bg-[#1e293b]/50 border border-white/10 rounded-xl p-4 shadow-inner">
                                            <h4 className="text-xs font-bold text-white mb-3">New Loan Details</h4>
                                            <div className="space-y-2">
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Total Amount</label>
                                                    <input type="number" value={newLoanAmount} onChange={e => setNewLoanAmount(Number(e.target.value))} className="w-full px-2 py-1.5 bg-[#0f172a] border border-white/10 rounded-lg text-xs font-bold text-white focus:outline-none focus:border-blue-500/50" placeholder="50000" />
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Date</label>
                                                    <input type="date" value={newLoanDate} disabled className="w-full px-2 py-1.5 bg-[#0f172a]/50 border border-white/5 rounded-lg text-xs font-medium text-slate-500 cursor-not-allowed" />
                                                </div>
                                                <div className="pt-2 flex gap-2">
                                                    <button onClick={() => setShowLoanForm(false)} className="flex-1 py-1.5 text-[10px] font-bold text-slate-400 hover:bg-white/5 rounded-lg">Cancel</button>
                                                    <button onClick={() => handleCreateLoan(newLoanAmount, newLoanDeduction, newLoanDate)} className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-bold shadow-lg shadow-blue-500/20">Confirm</button>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                )}
                            </div>

                            {/* Summary Widget */}
                            <div className="p-1 rounded-2xl bg-gradient-to-b from-blue-500/20 to-blue-600/5 border border-blue-500/20">
                                <div className="bg-[#0f172a]/60 p-5 rounded-xl backdrop-blur-md">
                                    <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-3">Earnings Breakdown</h4>
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-400">Basic Salary</span>
                                            <span className="font-bold text-white">₹{totals.totalBasicPay.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-400">Overtime Pay</span>
                                            <span className="font-bold text-white">₹{totals.totalOTPay.toLocaleString()}</span>
                                        </div>

                                        <div className="h-px bg-white/10 my-1.5"></div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-bold text-slate-200">Gross Earnings</span>
                                            <span className="font-black text-white">₹{totals.grossPay.toLocaleString()}</span>
                                        </div>

                                        {/* Deductions Section */}
                                        <div className="h-px bg-white/10 my-1.5"></div>
                                        <h4 className="text-[10px] font-bold text-red-400 uppercase tracking-widest">Deductions</h4>
                                        {totals.advanceDeduction > 0 && (
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Advance Salary</span>
                                                <span className="font-bold text-red-400">-₹{totals.advanceDeduction.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {totals.loanDeduction > 0 && (
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Loan EMI</span>
                                                <span className="font-bold text-red-400">-₹{totals.loanDeduction.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {totals.advanceDeduction === 0 && totals.loanDeduction === 0 && (
                                            <div className="text-[10px] text-slate-500 text-center py-0.5">No deductions</div>
                                        )}

                                        {/* Net Pay */}
                                        <div className="h-px bg-white/10 my-1.5"></div>
                                        <div className="flex justify-between items-center text-sm">
                                            <span className="font-bold text-emerald-300">Net Payable</span>
                                            <span className="font-black text-emerald-400 text-base">₹{totals.netPay.toLocaleString()}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Attendance Bonus Section */}
                            <div className="pt-2 border-t border-white/5">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-bold text-white text-sm">Attendance Bonus</h3>
                                    {totals.attendanceBonus > 0 && (
                                        <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold uppercase rounded-md tracking-wider border border-emerald-500/20">Applied</span>
                                    )}
                                </div>

                                <div className="p-3 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 rounded-xl border border-emerald-500/20 flex justify-between items-center">
                                    <div>
                                        <div className="text-[10px] text-emerald-400/80 font-medium mb-0.5">
                                            {totals.presentDays} Days Worked
                                        </div>
                                        <div className="text-xl font-black text-white">₹{totals.attendanceBonus.toLocaleString()}</div>
                                    </div>
                                    <Icons.Zap className="w-5 h-5 text-emerald-500 opacity-50" />
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
