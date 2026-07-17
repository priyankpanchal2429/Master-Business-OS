import React, { useState, useEffect, useCallback } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { useToast } from '../../components/ui/Toast';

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
    const { showToast } = useToast();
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
            showToast(`Failed to add loan: ${error.response?.data?.message || error.message}`, 'error');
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
            showToast(`Failed to delete loan: ${error.response?.data?.message || error.message}`, 'error');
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
            showToast(`Failed to update loan: ${error.response?.data?.message || error.message}`, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
            <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-2xl shadow-xl border border-slate-100 dark:border-dark-card flex flex-col max-h-[90vh] overflow-hidden relative">

                {/* Delete Confirmation Overlay */}
                {deleteConfirm.isOpen && (
                    <div className="absolute inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in">
                        <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border p-6 rounded-2xl shadow-2xl max-w-sm w-full text-center">
                            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Icons.Trash className="w-8 h-8 text-red-500" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">Delete Loan?</h3>
                            <p className="text-sm text-slate-500 dark:text-dark-muted mb-6">
                                Are you sure you want to delete this loan record? This action cannot be undone and will affect payroll calculations.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setDeleteConfirm({ isOpen: false, loanId: null })}
                                    className="flex-1 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-650 font-bold hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDeleteLoan}
                                    className="flex-1 py-2.5 rounded-xl bg-red-650 text-white font-bold hover:bg-red-600 transition-colors shadow-sm"
                                >
                                    Yes, Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Header */}
                <div className="relative p-6 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg shrink-0">
                    <div className="relative flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center shadow-md">
                                <Icons.Landmark className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Employee Loans</h2>
                                <p className="text-xs text-slate-500 dark:text-dark-muted font-bold uppercase tracking-wider">{employeeName}</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-xl hover:bg-slate-200/50 flex items-center justify-center transition-all hover:scale-105 text-slate-400 hover:text-slate-700"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-dark-card">

                    {/* Add Loan Button / Form */}
                    {!showAddForm && !editingLoan ? (
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="w-full py-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-dark-border hover:border-slate-350 hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-500 dark:text-dark-muted hover:text-slate-900 transition-all font-bold flex items-center justify-center gap-2 mb-6 group"
                        >
                            <Icons.Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            Record New Loan Disbursement
                        </button>
                    ) : (
                        <form onSubmit={editingLoan ? handleUpdateLoan : handleAddLoan} className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-200 dark:border-dark-border/60 p-5 mb-6 animate-in slide-in-from-top-2">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-900 dark:text-dark-text text-sm">{editingLoan ? 'Edit Loan Details' : 'New Loan Details'}</h3>
                                <button
                                    type="button"
                                    onClick={() => { setShowAddForm(false); setEditingLoan(null); }}
                                    className="text-xs text-slate-500 dark:text-dark-muted hover:text-slate-900 font-bold"
                                >
                                    Cancel
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-[10px] uppercase font-bold text-slate-500 dark:text-dark-muted mb-1.5">Amount (₹)</label>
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
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-slate-900 dark:text-dark-text font-bold focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase font-bold text-slate-550 mb-1.5">Loan Date</label>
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
                                        <div className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-slate-900 dark:text-dark-text font-bold focus-within:ring-2 focus-within:ring-slate-950/10 focus-within:border-slate-400 pointer-events-none">
                                            {(() => {
                                                const dateVal = editingLoan ? editingLoan.date.split('T')[0] : date;
                                                if (!dateVal) return <span className="text-slate-400">Select date</span>;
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
                                    className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm transition-all flex items-center gap-2"
                                >
                                    {submitting ? <Icons.Refresh className="w-4 h-4 animate-spin" /> : <Icons.Check className="w-4 h-4" />}
                                    {editingLoan ? 'Update Loan' : 'Confirm Disbursement'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Loan History List */}
                    <h3 className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-4">Disbursement History</h3>

                    {loading ? (
                        <div className="text-center py-8 text-slate-400">Loading history...</div>
                    ) : loans.length === 0 ? (
                        <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50 dark:bg-dark-bg/50">
                            <div className="w-12 h-12 bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border/60 rounded-full flex items-center justify-center mx-auto mb-3">
                                <Icons.Landmark className="w-5 h-5 text-slate-500 dark:text-dark-muted" />
                            </div>
                            <p className="text-sm text-slate-550 font-medium">No loans recorded yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {loans.map(loan => (
                                <div key={loan._id} className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 p-4 rounded-xl flex items-center justify-between group hover:border-slate-350 transition-colors shadow-[0_2px_8px_rgba(0,0,0,0.01)]">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border/60 flex items-center justify-center">
                                            <Icons.Wallet className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-900 dark:text-dark-text">₹{loan.amount.toLocaleString()}</div>
                                            <div className="text-xs text-slate-500 dark:text-dark-muted">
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
                                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full border flex items-center gap-1 ${loan.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted border-slate-200 dark:border-dark-border'}`}>
                                            {loan.status === 'ACTIVE' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>}
                                            {loan.status}
                                        </span>
                                        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => { setEditingLoan(loan); setShowAddForm(false); }}
                                                className="p-2 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
                                                title="Edit Loan"
                                            >
                                                <Icons.Edit className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setDeleteConfirm({ isOpen: true, loanId: loan._id })}
                                                className="p-2 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-650 transition-colors"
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
