import React, { useState } from 'react';
import { Icons } from '../../components/Icons';
import { GlassCard } from '../../components/ui/GlassCard';
import { useToast } from '../../components/ui/Toast';
import { AttendanceRow } from './AttendanceRow';
import { DailyWorkRecord, PayslipTotals, toLocalISO } from './salary-utils';

interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    role: string;
    department: string;
    profile_picture?: string;
    // ... other fields needed for hourly rate calc etc
    per_day_salary?: number;
    base_salary?: number;
    loan_active?: boolean;
    loan_weekly_deduction?: number;
    loan_total_amount?: number;
    loan_balance_amount?: number;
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
    updateRecord: (index: number, field: keyof DailyWorkRecord, value: any) => void;
    advanceEntries: AdvanceEntry[];
    setAdvanceEntries: React.Dispatch<React.SetStateAction<AdvanceEntry[]>>;
    totals: PayslipTotals;
    isFinalized: boolean;
    onClose: () => void;
    // Loan props
    currentLoanBalance: number;
    showLoanForm: boolean;
    setShowLoanForm: (show: boolean) => void;
    handleCreateLoan: (amount: number, deduction: number, date: string) => void;
}

// Icons for visual indicators
const MoonIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
);

const PlaneIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M22 2L11 13"></path>
        <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
    </svg>
);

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
    handleCreateLoan
}) => {
    const { showToast } = useToast();

    // Internal state for forms
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [newAdvanceAmount, setNewAdvanceAmount] = useState<number>(0);
    const [newAdvanceReason, setNewAdvanceReason] = useState('');
    const [newAdvanceDate, setNewAdvanceDate] = useState(new Date().toISOString().split('T')[0]);

    // Loan internal state
    const [newLoanAmount, setNewLoanAmount] = useState<number>(0);
    const [newLoanDeduction, setNewLoanDeduction] = useState<number>(500);
    const [newLoanDate, setNewLoanDate] = useState(new Date().toISOString().split('T')[0]);

    const SectionTitle = ({ icon: Icon, title }: { icon: React.FC<any>; title: string }) => (
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-gray-100">
            <div className="p-1.5 bg-blue-50 rounded-lg">
                <Icon className="w-4 h-4 text-blue-600" />
            </div>
            <h3 className="font-bold text-gray-800 text-sm tracking-wide">{title}</h3>
        </div>
    );

    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-6xl h-[90vh] shadow-2xl border border-gray-100 flex flex-col animate-in fade-in zoom-in overflow-hidden">

                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl flex-shrink-0">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Icons.Calendar className="w-5 h-5 text-blue-600" />
                            Timesheet & Adjustments
                        </h3>
                        <p className="text-sm text-gray-500 mt-0.5">{employee.name} • {employee.role}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-500 transition-colors"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                </div>

                {/* Content - Scrollable */}
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="flex gap-6 items-stretch">
                        {/* LEFT COLUMN: Attendance */}
                        <div className="flex-1 flex flex-col min-w-0 bg-white rounded-xl border border-gray-200 shadow-sm">
                            <div className="p-5 flex-shrink-0">
                                <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
                                    <h3 className="font-bold text-gray-800 text-sm tracking-wide">Attendance Log</h3>
                                    <div className="flex items-center gap-4 text-xs">
                                        <div className="flex items-center gap-1.5">
                                            <MoonIcon className="w-3.5 h-3.5 text-amber-500 fill-amber-100" />
                                            <span className="text-gray-500">Overtime</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="px-6 pb-5">
                                <div className="space-y-6">
                                    {/* Week 1 */}
                                    <div>
                                        <div className="mb-3 px-2 py-2 bg-gray-100 rounded-lg">
                                            <div className="flex items-center justify-between">
                                                <div className="text-sm font-bold text-gray-700">Week 1</div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-[0.8fr_1.3fr_1.3fr_0.9fr_1fr_1.3fr_0.9fr_0.7fr_1fr] gap-1 px-4 py-2 bg-gray-50 rounded-lg mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider w-full">
                                            <div className="pl-1">Date</div>
                                            <div className="text-left pl-1">In</div>
                                            <div className="text-left pl-1">Out</div>
                                            <div className="text-left pl-1">Break</div>
                                            <div className="text-left pl-1">Actions</div>
                                            <div className="text-center">Status</div>
                                            <div className="text-center">Hours</div>
                                            <div className="text-center">OT</div>
                                            <div className="text-right pr-3">Pay</div>
                                        </div>
                                        <div className="space-y-2">
                                            {dailyRecords.slice(0, 7).map((rec, idx) => (
                                                <AttendanceRow
                                                    key={rec.date}
                                                    record={rec}
                                                    index={idx}
                                                    globalIndex={idx}
                                                    updateRecord={updateRecord}
                                                    isFinalized={isFinalized}
                                                    date={rec.date}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Week 2 */}
                                    <div>
                                        <div className="mb-3 px-2 py-2 bg-gray-100 rounded-lg">
                                            <div className="text-sm font-bold text-gray-700">Week 2</div>
                                        </div>
                                        <div className="space-y-2">
                                            {dailyRecords.slice(7, 14).map((rec, idx) => (
                                                <AttendanceRow
                                                    key={rec.date}
                                                    record={rec}
                                                    index={idx}
                                                    globalIndex={idx + 7}
                                                    updateRecord={updateRecord}
                                                    isFinalized={isFinalized}
                                                    date={rec.date}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Datalist */}
                                    <datalist id="time-options">
                                        <option value="08:00" /><option value="09:00" /><option value="18:00" />
                                        {/* Add more as needed */}
                                    </datalist>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Deductions */}
                        <div className="w-[400px] flex flex-col gap-4 flex-shrink-0">
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col">
                                <div className="p-5 pb-3 flex-shrink-0">
                                    <SectionTitle icon={Icons.Alert} title="Deductions" />
                                </div>
                                <div className="px-5 pb-5">
                                    {/* Advance Salary */}
                                    <div className="pb-4 border-b border-gray-100">
                                        <div className="flex justify-between items-center mb-3">
                                            <div className="font-medium text-gray-800">Advance Salary</div>
                                            {!isFinalized && (
                                                <button onClick={() => setShowAdvanceForm(!showAdvanceForm)} className="text-xs text-blue-600 font-bold flex items-center gap-1">+ Add</button>
                                            )}
                                        </div>

                                        {showAdvanceForm && !isFinalized && (
                                            <div className="bg-blue-50 rounded-xl p-4 mb-3 border border-blue-100">
                                                <input type="number" value={newAdvanceAmount || ''} onChange={e => setNewAdvanceAmount(Number(e.target.value))} placeholder="Amount" className="w-full mb-2 p-2 rounded border" />
                                                <input type="text" value={newAdvanceReason} onChange={e => setNewAdvanceReason(e.target.value)} placeholder="Reason" className="w-full mb-2 p-2 rounded border" />
                                                <button
                                                    onClick={() => {
                                                        if (newAdvanceAmount > 0) {
                                                            setAdvanceEntries(prev => [...prev, { id: Date.now().toString(), amount: newAdvanceAmount, reason: newAdvanceReason, date: newAdvanceDate }]);
                                                            setNewAdvanceAmount(0); setNewAdvanceReason(''); setShowAdvanceForm(false);
                                                        }
                                                    }}
                                                    className="w-full bg-blue-600 text-white rounded py-2 font-bold"
                                                >Add</button>
                                            </div>
                                        )}

                                        {/* List Advances */}
                                        <div className="space-y-2">
                                            {advanceEntries.map(entry => (
                                                <div key={entry.id} className="flex justify-between bg-red-50 p-2 rounded text-sm">
                                                    <span>{entry.reason}</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-red-700">₹{entry.amount}</span>
                                                        {!isFinalized && (
                                                            <button onClick={() => setAdvanceEntries(prev => prev.filter(e => e.id !== entry.id))}><Icons.X className="w-3 h-3 text-red-400" /></button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Loan Section */}
                                    <div className="pt-4">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="font-medium text-gray-800">Loan Repayment</div>
                                            {currentLoanBalance > 0 ? (
                                                <span className="text-xs bg-amber-100 text-amber-700 px-2 rounded-full font-bold">Active: ₹{currentLoanBalance}</span>
                                            ) : (
                                                <button onClick={() => setShowLoanForm(true)} className="text-xs text-blue-600 font-bold">+ New Loan</button>
                                            )}
                                        </div>
                                        {showLoanForm && (
                                            <div className="bg-blue-50 p-4 rounded-xl mb-3">
                                                <input type="number" value={newLoanAmount} onChange={e => setNewLoanAmount(Number(e.target.value))} placeholder="Total Loan" className="w-full mb-2 p-2 rounded" />
                                                <button onClick={() => handleCreateLoan(newLoanAmount, newLoanDeduction, newLoanDate)} className="w-full bg-blue-600 text-white font-bold py-2 rounded">Create Loan</button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Totals */}
                <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                    <div className="flex gap-6 text-sm">
                        <div>Days: <b>{totals.totalDays}</b></div>
                        <div>Present: <b>{totals.presentDays}</b></div>
                        <div>Bonus: <b className="text-green-600">₹{totals.attendanceBonus}</b></div>
                    </div>
                    <div className="text-lg">
                        Net Pay: <b className="text-blue-700">₹{totals.netPay.toLocaleString()}</b>
                    </div>
                </div>
            </div>
        </div>
    );
};
