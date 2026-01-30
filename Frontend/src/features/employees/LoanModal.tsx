import React, { useState, useEffect, useCallback } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';

interface Loan {
    _id: string;
    amount: number;
    date: string;
    reason?: string;
    status: 'ACTIVE' | 'CLOSED';
    createdAt: string;
}

interface LoanModalProps {
    employeeId: string;
    employeeName: string;
    onClose: () => void;
}

export const LoanModal: React.FC<LoanModalProps> = ({ employeeId, employeeName, onClose }) => {
    const [loans, setLoans] = useState<Loan[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [showAddForm, setShowAddForm] = useState(false);
    const [amount, setAmount] = useState<number>(0);
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    const [editingLoan, setEditingLoan] = useState<Loan | null>(null);

    const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; loanId: string | null }>({
        isOpen: false,
        loanId: null
    });

    const fetchLoans = useCallback(async () => {
        try {
            setLoading(true);
            const response = await api.get(`/employees/${employeeId}/loans`);
            setLoans(response.data);
        } catch (error) {
            console.error('Failed to fetch loans:', error);
        } finally {
            setLoading(false);
        }
    }, [employeeId]);

    useEffect(() => {
        fetchLoans();
    }, [fetchLoans]);

    const handleAddLoan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!amount || !date) return;

        try {
            setSubmitting(true);
            await api.post(`/employees/${employeeId}/loans`, {
                amount: Number(amount),
                date
            });

            await fetchLoans();
            setAmount(0);
            setShowAddForm(false);
        } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            alert(`Failed to add loan: ${error.response?.data?.message || error.message}`);
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDeleteLoan = async () => {
        if (!deleteConfirm.loanId) return;

        try {
            await api.delete(`/employees/${employeeId}/loans/${deleteConfirm.loanId}`);
            await fetchLoans();
            setDeleteConfirm({ isOpen: false, loanId: null });
        } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            alert(`Failed to delete loan: ${error.response?.data?.message || error.message}`);
        }
    };

    const handleUpdateLoan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingLoan) return;

        try {
            setSubmitting(true);
            await api.put(`/employees/${employeeId}/loans/${editingLoan._id}`, {
                amount: editingLoan.amount,
                date: editingLoan.date
            });

            await fetchLoans();
            setEditingLoan(null);
        } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            alert(`Failed to update loan: ${error.response?.data?.message || error.message}`);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
            <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-3xl w-full max-w-2xl shadow-2xl shadow-black/50 border border-white/10 flex flex-col max-h-[90vh] overflow-hidden relative">

                {/* Delete Confirmation Overlay */}
                {deleteConfirm.isOpen && (
                    <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in">
                        <div className="bg-[#1e293b] border border-white/10 p-6 rounded-2xl shadow-2xl max-w-sm w-full text-center">
                            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Icons.Trash className="w-8 h-8 text-red-500" />
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2">Delete Loan?</h3>
                            <p className="text-sm text-slate-400 mb-6">
                                Are you sure you want to delete this loan record? This action cannot be undone and will affect payroll calculations.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setDeleteConfirm({ isOpen: false, loanId: null })}
                                    className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDeleteLoan}
                                    className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold hover:bg-red-500 transition-colors shadow-lg shadow-red-500/20"
                                >
                                    Yes, Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Header */}
                <div className="relative p-6 border-b border-white/10 shrink-0">
                    <div className="absolute inset-0 bg-gradient-to-r from-violet-600/10 via-purple-600/5 to-transparent"></div>
                    <div className="relative flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
                                <Icons.Landmark className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-xl font-black text-white tracking-tight">Employee Loans</h2>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{employeeName}</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all hover:scale-105"
                        >
                            <Icons.X className="w-5 h-5 text-slate-400" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">

                    {/* Add Loan Button / Form */}
                    {!showAddForm && !editingLoan ? (
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="w-full py-4 rounded-xl border-2 border-dashed border-white/10 hover:border-violet-500/50 hover:bg-violet-500/5 text-slate-400 hover:text-violet-400 transition-all font-bold flex items-center justify-center gap-2 mb-6 group"
                        >
                            <Icons.Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            Record New Loan Disbursement
                        </button>
                    ) : (
                        <form onSubmit={editingLoan ? handleUpdateLoan : handleAddLoan} className="bg-[#1e293b]/50 rounded-2xl border border-white/10 p-5 mb-6 animate-in slide-in-from-top-2">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-white text-sm">{editingLoan ? 'Edit Loan Details' : 'New Loan Details'}</h3>
                                <button
                                    type="button"
                                    onClick={() => { setShowAddForm(false); setEditingLoan(null); }}
                                    className="text-xs text-slate-500 hover:text-white"
                                >
                                    Cancel
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5">Amount (₹)</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={editingLoan ? editingLoan.amount : (amount || '')}
                                        onChange={e => {
                                            const val = Number(e.target.value);
                                            if (editingLoan) setEditingLoan({ ...editingLoan, amount: val });
                                            else setAmount(val);
                                        }}
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-2.5 text-white font-bold focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5">Loan Date</label>
                                    <div className="relative">
                                        <input
                                            type="date"
                                            required
                                            value={editingLoan ? editingLoan.date.split('T')[0] : date}
                                            onChange={e => {
                                                const val = e.target.value;
                                                if (editingLoan) setEditingLoan({ ...editingLoan, date: val });
                                                else setDate(val);
                                            }}
                                            className="absolute inset-0 w-full opacity-0 cursor-pointer z-10"
                                        />
                                        <div className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-2.5 text-white font-bold focus-within:ring-2 focus-within:ring-violet-500/50 pointer-events-none">
                                            {(() => {
                                                const dateVal = editingLoan ? editingLoan.date.split('T')[0] : date;
                                                if (!dateVal) return <span className="text-slate-500">Select date</span>;
                                                const d = new Date(dateVal);
                                                const day = d.getDate().toString().padStart(2, '0');
                                                const month = d.toLocaleString('en-GB', { month: 'short' });
                                                const year = d.getFullYear();
                                                return `${day}/${month}/${year}`;
                                            })()}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-6 py-2.5 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl shadow-lg shadow-violet-500/20 transition-all flex items-center gap-2"
                                >
                                    {submitting ? <Icons.Refresh className="w-4 h-4 animate-spin" /> : <Icons.Check className="w-4 h-4" />}
                                    {editingLoan ? 'Update Loan' : 'Confirm Disbursement'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Loan History List */}
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Disbursement History</h3>

                    {loading ? (
                        <div className="text-center py-8 text-slate-500">Loading history...</div>
                    ) : loans.length === 0 ? (
                        <div className="text-center py-12 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.02]">
                            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                                <Icons.Landmark className="w-5 h-5 text-slate-600" />
                            </div>
                            <p className="text-sm text-slate-400 font-medium">No loans recorded yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {loans.map(loan => (
                                <div key={loan._id} className="bg-[#1e293b]/30 border border-white/5 p-4 rounded-xl flex items-center justify-between group hover:border-violet-500/20 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center border border-violet-500/10">
                                            <Icons.Wallet className="w-5 h-5 text-violet-400" />
                                        </div>
                                        <div>
                                            <div className="font-bold text-white">₹{loan.amount.toLocaleString()}</div>
                                            <div className="text-xs text-slate-400">
                                                {(() => {
                                                    const d = new Date(loan.date);
                                                    const day = d.getDate().toString().padStart(2, '0');
                                                    const month = d.toLocaleString('en-GB', { month: 'short' });
                                                    const year = d.getFullYear();
                                                    return `${day}/${month}/${year}`;
                                                })()}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full border flex items-center gap-1 ${loan.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-sm shadow-emerald-500/10' : 'bg-slate-700 text-slate-400 border-slate-600'}`}>
                                            {loan.status === 'ACTIVE' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>}
                                            {loan.status}
                                        </span>
                                        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => { setEditingLoan(loan); setShowAddForm(false); }}
                                                className="p-2 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"
                                                title="Edit Loan"
                                            >
                                                <Icons.Edit className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setDeleteConfirm({ isOpen: true, loanId: loan._id })}
                                                className="p-2 hover:bg-red-500/20 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                                                title="Delete Loan"
                                            >
                                                <Icons.Trash className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
