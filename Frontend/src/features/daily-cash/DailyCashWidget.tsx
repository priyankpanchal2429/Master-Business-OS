import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useToast } from '../../components/ui/Toast';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import {
    Banknote,
    Coins,
    ArrowDownRight,
    ArrowUpRight,
    Plus,
    Trash2,
    Calendar,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    AlertTriangle,
    RotateCcw,
    CornerDownLeft,
    Wallet,
    Coffee,
    Wrench,
    Fuel,
    Truck,
    UserCheck,
    Clock,
    Sparkles,
    Receipt,
    Edit2,
    X,
} from 'lucide-react';
import {
    DailyCashRegister,
    CashTransaction,
    CashTransactionType,
    CashExpenseCategory,
    IDenominations,
    CASH_CATEGORIES,
    getCategoryConfig,
    getTodayRegister,
    getRegisterByDate,
    setOpeningBalance,
    addTransaction,
    editTransaction,
    deleteTransaction,
    setClosingBalance,
    reopenDay,
} from './dailyCash.service';
import { DenominationModal } from './DenominationModal';

// Category icon mapper
const CATEGORY_ICONS: Record<CashExpenseCategory, React.ComponentType<{ className?: string }>> = {
    TEA_REFRESHMENT: Coffee,
    FACTORY_SUPPLIES: Wrench,
    TRAVEL_FUEL: Fuel,
    FREIGHT_COURIER: Truck,
    LABOUR_ADVANCE: UserCheck,
    EMPLOYEE_PAY: UserCheck,
    REPAIR_MAINTENANCE: Wrench,
    MISC: Banknote,
};

// Helper to format date key to YYYY-MM-DD
const formatDateKey = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const DailyCashWidget: React.FC = () => {
    const { showToast } = useToast();

    // Date navigation state
    const [selectedDate, setSelectedDate] = useState<string>(formatDateKey());
    const isToday = selectedDate === formatDateKey();

    // Register data state
    const [register, setRegister] = useState<DailyCashRegister | null>(null);
    const [loading, setLoading] = useState(true);
    const [suggestedOpening, setSuggestedOpening] = useState<number>(0);
    const [suggestedDenominations, setSuggestedDenominations] = useState<IDenominations | null>(null);

    // Fast-Add State
    const [quickType, setQuickType] = useState<CashTransactionType>('EXPENSE');
    const [quickCategory, setQuickCategory] = useState<CashExpenseCategory>('TEA_REFRESHMENT');
    const [quickTitle, setQuickTitle] = useState('');
    const [quickAmount, setQuickAmount] = useState('');
    const [quickPaidTo, setQuickPaidTo] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [editingTxId, setEditingTxId] = useState<string | null>(null);

    // Modal state for notes & coins counter
    const [denominationModalMode, setDenominationModalMode] = useState<'OPENING' | 'CLOSING' | null>(null);

    // Fetch register for selected date
    const loadRegister = useCallback(async (dateKey: string) => {
        setLoading(true);
        try {
            if (dateKey === formatDateKey()) {
                const res = await getTodayRegister();
                setRegister(res.data);
                if (res.suggestedOpening) setSuggestedOpening(res.suggestedOpening);
                if (res.suggestedDenominations) setSuggestedDenominations(res.suggestedDenominations);
            } else {
                const res = await getRegisterByDate(dateKey);
                setRegister(res.data);
            }
        } catch {
            setRegister(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadRegister(selectedDate);
    }, [selectedDate, loadRegister]);

    // Fast-Add Handler
    const handleQuickAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(quickAmount);
        if (!quickTitle.trim()) {
            showToast('Please enter an expense note / description', 'error');
            return;
        }
        if (isNaN(amt) || amt <= 0) {
            showToast('Please enter a valid amount greater than 0', 'error');
            return;
        }

        setSubmitting(true);
        try {
            let updated;
            if (editingTxId) {
                updated = await editTransaction(editingTxId, {
                    date: selectedDate,
                    type: quickType,
                    title: quickTitle.trim(),
                    category: quickCategory,
                    amount: amt,
                    paidTo: quickPaidTo.trim() || undefined,
                });
                showToast('Transaction updated successfully', 'success');
                setEditingTxId(null);
            } else {
                updated = await addTransaction({
                    date: selectedDate,
                    type: quickType,
                    title: quickTitle.trim(),
                    category: quickCategory,
                    amount: amt,
                    paidTo: quickPaidTo.trim() || undefined,
                });
                showToast(
                    quickType === 'INCOME' ? `Added ₹${amt.toLocaleString('en-IN')} to cash bag` : `Recorded ₹${amt.toLocaleString('en-IN')} expense`,
                    'success'
                );
            }
            setRegister(updated.data);
            setQuickTitle('');
            setQuickAmount('');
            setQuickPaidTo('');
        } catch (err: any) {
            showToast(err.response?.data?.error || err.message || 'Failed to save', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    // Delete transaction
    const handleDeleteTx = async (txId: string) => {
        try {
            const updated = await deleteTransaction(txId, selectedDate);
            setRegister(updated.data);
            showToast('Transaction removed from diary', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to delete transaction', 'error');
        }
    };

    // Save Denominations (Morning Opening or Evening Closing)
    const handleSaveDenominations = async (denoms: IDenominations, total: number) => {
        if (denominationModalMode === 'OPENING') {
            const res = await setOpeningBalance({
                date: selectedDate,
                openingCash: total,
                denominations: denoms,
            });
            setRegister(res.data);
            showToast(`Opening cash set to ₹${total.toLocaleString('en-IN')}`, 'success');
        } else if (denominationModalMode === 'CLOSING') {
            const res = await setClosingBalance({
                date: selectedDate,
                closingCash: total,
                denominations: denoms,
            });
            setRegister(res.data);
            showToast(`Day closed with ₹${total.toLocaleString('en-IN')} in bag`, 'success');
        }
    };

    // 1-Click Carry Forward from Yesterday
    const handleCarryForward = async () => {
        if (!suggestedOpening && !suggestedDenominations) return;
        try {
            const res = await setOpeningBalance({
                date: selectedDate,
                openingCash: suggestedOpening,
                denominations: suggestedDenominations || undefined,
            });
            setRegister(res.data);
            showToast(`Carried forward ₹${suggestedOpening.toLocaleString('en-IN')} from yesterday`, 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to carry forward', 'error');
        }
    };

    // Reopen day
    const handleReopen = async () => {
        try {
            const res = await reopenDay(selectedDate);
            setRegister(res.data);
            showToast('Day reopened for edits', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to reopen day', 'error');
        }
    };

    // Date offset helpers
    const changeDate = (daysOffset: number) => {
        const [y, m, d] = selectedDate.split('-').map(Number);
        const curr = new Date(y, m - 1, d);
        curr.setDate(curr.getDate() + daysOffset);
        setSelectedDate(formatDateKey(curr));
    };

    // Computed values
    const opening = register?.openingCash || 0;
    const totalExp = register?.totalExpenses || 0;
    const totalInc = register?.totalIncome || 0;
    const expected = register?.expectedClosing || (opening + totalInc - totalExp);
    const isClosed = register?.isClosed || false;
    const actual = register?.closingCash;
    const discrepancy = register?.discrepancy || 0;
    const transactions = register?.transactions || [];
    const sortedTransactions = useMemo(() => {
        return [...transactions].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    }, [transactions]);
    // Denomination chip helper
    const renderDenomChips = (denoms?: IDenominations | null) => {
        if (!denoms) return null;
        const chips: string[] = [];
        if (denoms.notes) {
            Object.entries(denoms.notes).forEach(([d, count]) => {
                if (count > 0) chips.push(`₹${d}×${count}`);
            });
        }
        if (denoms.coins) {
            let coinTotal = 0;
            Object.entries(denoms.coins).forEach(([d, count]) => {
                coinTotal += Number(d) * count;
            });
            if (coinTotal > 0) chips.push(`Coins ₹${coinTotal}`);
        }
        if (chips.length === 0) return null;
        return (
            <div className="flex flex-wrap items-center gap-1">
                {chips.map((c, i) => (
                    <span
                        key={i}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40"
                    >
                        {c}
                    </span>
                ))}
            </div>
        );
    };

    const handleEditClick = (tx: CashTransaction) => {
        setEditingTxId(tx._id);
        setQuickType(tx.type);
        setQuickCategory(tx.category);
        setQuickTitle(tx.title);
        setQuickAmount(tx.amount.toString());
        setQuickPaidTo(tx.paidTo || '');
    };

    const handleCancelEdit = () => {
        setEditingTxId(null);
        setQuickTitle('');
        setQuickAmount('');
        setQuickPaidTo('');
    };

    return (
        <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-2xl p-4 shadow-xs transition-all flex flex-col justify-between h-full">
            <div className="flex-1 flex flex-col min-h-0">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5 pb-3 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <Wallet className="w-4 h-4 stroke-[2.2]" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                                    Daily Cash Bag & Expense
                                </h3>
                                {isClosed ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                                        Closed
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Live Bag
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-0.5">
                                Physical cash pouch register & daily tally
                            </p>
                        </div>
                    </div>

                    {/* Date Navigation & Full Page Link */}
                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-dark-bg p-1 rounded-2xl border border-slate-200/80 dark:border-dark-border">
                            <button
                                type="button"
                                onClick={() => changeDate(-1)}
                                className="w-7 h-7 rounded-xl hover:bg-white dark:hover:bg-dark-card text-slate-600 dark:text-dark-text flex items-center justify-center transition-colors"
                                title="Previous day"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedDate(formatDateKey())}
                                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                                    isToday
                                        ? 'bg-emerald-600 text-white shadow-2xs'
                                        : 'text-slate-600 dark:text-dark-text hover:bg-white dark:hover:bg-dark-card'
                                }`}
                            >
                                Today
                            </button>
                            <IndianDateInput
                                value={selectedDate}
                                onChange={e => e.target.value && setSelectedDate(e.target.value)}
                                className="bg-transparent border-0 outline-none text-xs font-bold text-slate-700 dark:text-dark-text px-1 w-28 cursor-pointer"
                            />
                            <button
                                type="button"
                                onClick={() => changeDate(1)}
                                disabled={isToday}
                                className="w-7 h-7 rounded-xl hover:bg-white dark:hover:bg-dark-card text-slate-600 dark:text-dark-text flex items-center justify-center transition-colors disabled:opacity-30"
                                title="Next day"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Step 1: Morning Opening Count Prominent Banner (When uncounted) */}
                {opening === 0 && !isClosed && (
                    <div className="mb-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border-2 border-emerald-500/40 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                    <Coins className="w-5 h-5 stroke-[2.2]" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-full">
                                            Step 1
                                        </span>
                                        <h4 className="text-sm font-black text-slate-900 dark:text-white">
                                            Morning Opening Count (Notes & Coins)
                                        </h4>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                                        Count physical notes & coins in the cash bag before spending today
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {suggestedOpening > 0 && isToday && (
                                    <button
                                        type="button"
                                        onClick={handleCarryForward}
                                        className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 transition-colors inline-flex items-center gap-1.5"
                                    >
                                        <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                                        Take ₹{suggestedOpening.toLocaleString('en-IN')}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setDenominationModalMode('OPENING')}
                                    className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all inline-flex items-center gap-1.5"
                                >
                                    <Coins className="w-3.5 h-3.5" />
                                    Count Notes & Coins
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3 Top Stat Cards */}
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                    {/* Opening Cash */}
                    <div className="bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border rounded-xl p-2 flex flex-col justify-between min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted truncate">
                                Opening Bag
                            </span>
                            <button
                                type="button"
                                onClick={() => setDenominationModalMode('OPENING')}
                                className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5 shrink-0"
                            >
                                <Coins className="w-2.5 h-2.5" />
                                {opening > 0 ? 'Edit' : 'Count'}
                            </button>
                        </div>
                        <span className="text-sm xl:text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                            ₹{opening.toLocaleString('en-IN')}
                        </span>
                        {opening === 0 && suggestedOpening > 0 && isToday && (
                            <button
                                type="button"
                                onClick={handleCarryForward}
                                className="mt-1.5 text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-md hover:bg-emerald-200 transition-colors inline-flex items-center gap-1"
                            >
                                <Sparkles className="w-2.5 h-2.5" />
                                Take ₹{suggestedOpening.toLocaleString('en-IN')}
                            </button>
                        )}
                    </div>

                    {/* Total Expenses */}
                    <div className="bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/30 rounded-xl p-2 flex flex-col justify-between min-w-0">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-rose-800 dark:text-rose-400 mb-1 truncate">
                            Spent Today
                        </span>
                        <span className="text-sm xl:text-base font-black text-rose-600 dark:text-rose-400 tracking-tight truncate">
                            -₹{totalExp.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] font-bold text-rose-700/70 dark:text-rose-400/70 mt-1 truncate">
                            {transactions.filter(t => t.type === 'EXPENSE').length} items
                        </span>
                    </div>

                    {/* Remaining in Bag */}
                    <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30 rounded-xl p-2 flex flex-col justify-between min-w-0">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400 mb-1 truncate">
                            In Bag Now
                        </span>
                        <span className="text-sm xl:text-base font-black text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
                            ₹{expected.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700/70 dark:text-emerald-400/70 mt-1 truncate">
                            Expected
                        </span>
                    </div>
                </div>

                {/* Counted Opening Breakdown Banner (When opening > 0) */}
                {opening > 0 && (
                    <div className="mb-4 px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                                <Coins className="w-3.5 h-3.5 text-emerald-500" />
                                Morning Count:
                                <span className="text-emerald-600 dark:text-emerald-400 font-black">
                                    ₹{opening.toLocaleString('en-IN')}
                                </span>
                            </span>
                            {renderDenomChips(register?.openingDenominations)}
                        </div>
                        <button
                            type="button"
                            onClick={() => setDenominationModalMode('OPENING')}
                            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 ml-auto"
                        >
                            Edit Count
                        </button>
                    </div>
                )}

                {/* Supercharged Fast Expense Entry Bar */}
                {!isClosed && (
                    <div className="mb-3">
                        <form
                            onSubmit={handleQuickAdd}
                            className={`border rounded-xl p-2.5 shadow-2xs focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all ${editingTxId ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/60' : 'bg-slate-50 dark:bg-dark-bg/80 border-slate-200/90 dark:border-dark-border'}`}
                        >
                            {/* Type Toggle & Category Selector */}
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-dark-hover">
                                    <button
                                        type="button"
                                        onClick={() => setQuickType('EXPENSE')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                            quickType === 'EXPENSE'
                                                ? 'bg-rose-500 text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-dark-text hover:text-slate-900'
                                        }`}
                                    >
                                        <ArrowDownRight className="w-3.5 h-3.5" />
                                        Expense Out
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setQuickType('INCOME')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                            quickType === 'INCOME'
                                                ? 'bg-emerald-600 text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-dark-text hover:text-slate-900'
                                        }`}
                                    >
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                        Cash In
                                    </button>
                                </div>

                                {quickType === 'EXPENSE' && (
                                    <select
                                        value={quickCategory}
                                        onChange={e => setQuickCategory(e.target.value as CashExpenseCategory)}
                                        className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-800 dark:text-white outline-none cursor-pointer"
                                    >
                                        {CASH_CATEGORIES.map(cat => (
                                            <option key={cat.value} value={cat.value}>
                                                {cat.label}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {/* Main Input Row */}
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                                <input
                                    type="text"
                                    value={quickTitle}
                                    onChange={e => setQuickTitle(e.target.value)}
                                    placeholder={
                                        quickType === 'INCOME'
                                            ? 'Source of cash?'
                                            : 'Expense description...'
                                    }
                                    className="flex-1 min-w-[110px] bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
                                    disabled={submitting}
                                />

                                <div className="relative w-24 shrink-0">
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-400">
                                        ₹
                                    </span>
                                    <input
                                        type="number"
                                        min="1"
                                        step="any"
                                        value={quickAmount}
                                        onChange={e => setQuickAmount(e.target.value)}
                                        placeholder="Amount"
                                        className="w-full pl-5 pr-1.5 py-2 text-xs font-black bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
                                        disabled={submitting}
                                    />
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    {editingTxId && (
                                        <button
                                            type="button"
                                            onClick={handleCancelEdit}
                                            disabled={submitting}
                                            className="px-2 py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-200 dark:hover:bg-dark-hover transition-colors"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                    <button
                                        type="submit"
                                        disabled={submitting || !quickTitle.trim() || !quickAmount}
                                        className={`px-2.5 py-2 rounded-lg text-xs font-black text-white shadow-2xs transition-colors disabled:opacity-30 inline-flex items-center gap-1 ${editingTxId ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'}`}
                                    >
                                        <span>{editingTxId ? 'Save' : 'Add'}</span>
                                        {!editingTxId && <CornerDownLeft className="w-3 h-3 stroke-[2.5]" />}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                )}

                {/* Expense Diary List */}
                <div className={`space-y-1.5 mb-3 flex-1 min-h-0 overflow-y-auto pr-1 ${isClosed ? 'max-h-[420px]' : 'max-h-[280px]'}`}>
                    {loading ? (
                        <div className="flex items-center justify-center py-8">
                            <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin" />
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="text-center py-7 px-4 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50/50 dark:bg-dark-bg/30">
                            <Receipt className="w-6 h-6 mx-auto text-slate-400 dark:text-dark-muted mb-2" />
                            <p className="text-xs font-bold text-slate-700 dark:text-dark-text">
                                No cash transactions recorded for this day
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted mt-0.5">
                                Type your chai, supplies, or cash in the box above
                            </p>
                        </div>
                    ) : (
                        sortedTransactions.map(tx => {
                            const isIncome = tx.type === 'INCOME';
                            const CatIcon = CATEGORY_ICONS[tx.category] || Banknote;
                            const catCfg = getCategoryConfig(tx.category);
                            const txTime = new Date(tx.time).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                            });

                            return (
                                <div
                                    key={tx._id}
                                    className="group flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-100 dark:border-dark-border hover:border-slate-200 dark:hover:border-dark-hover transition-colors"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                isIncome
                                                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                                                    : catCfg.bg + ' ' + catCfg.text
                                            }`}
                                        >
                                            <CatIcon className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                {tx.title}
                                            </p>
                                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                                <span>{txTime}</span>
                                                {tx.paidTo && (
                                                    <>
                                                        <span>·</span>
                                                        <span className="truncate">{tx.paidTo}</span>
                                                    </>
                                                )}
                                                <span>·</span>
                                                <span className="font-semibold">{catCfg.label}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <span
                                            className={`text-xs font-black ${
                                                isIncome
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-rose-600 dark:text-rose-400'
                                            }`}
                                        >
                                            {isIncome ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                                        </span>

                                        {!isClosed && (
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditClick(tx)}
                                                    className="p-1 text-slate-400 dark:text-dark-muted hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteTx(tx._id)}
                                                    className="p-1 text-slate-400 dark:text-dark-muted hover:text-rose-500 dark:hover:text-rose-400 rounded-lg transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Bottom: End-of-Day Tally & Reconciliation Section */}
            <div className="pt-3 border-t border-slate-100 dark:border-dark-border">
                {!isClosed ? (
                    <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-dark-bg/60 p-3 rounded-2xl border border-slate-200/80 dark:border-dark-border">
                        <div>
                            <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-white block">
                                End of Day Tally
                            </span>
                            <span className="text-xs text-slate-500 dark:text-dark-muted">
                                Count remaining bag cash to match ₹{expected.toLocaleString('en-IN')}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setDenominationModalMode('CLOSING')}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-2xs transition-colors shrink-0 inline-flex items-center gap-1.5"
                        >
                            <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                            Count & Close Day
                        </button>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <div
                            className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                discrepancy === 0
                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                                    : discrepancy < 0
                                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
                                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300'
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                {discrepancy === 0 ? (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                                ) : (
                                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                                )}
                                <div>
                                    <span className="text-xs font-black block">
                                        {discrepancy === 0
                                            ? 'Perfect Tally! Exact Match (₹0 Difference)'
                                            : discrepancy < 0
                                            ? `Shortage: ₹${Math.abs(discrepancy).toLocaleString('en-IN')} Missing from Bag`
                                            : `Excess: ₹${discrepancy.toLocaleString('en-IN')} Extra in Bag`}
                                    </span>
                                    <span className="text-[11px] opacity-80">
                                        Expected: ₹{expected.toLocaleString('en-IN')} · Counted: ₹{(actual || 0).toLocaleString('en-IN')}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleReopen}
                                className="self-end sm:self-auto text-xs font-bold underline opacity-80 hover:opacity-100 transition-opacity inline-flex items-center gap-1"
                            >
                                <RotateCcw className="w-3 h-3" />
                                Reopen Day
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Notes & Coins Denomination Modal */}
            <DenominationModal
                isOpen={denominationModalMode !== null}
                onClose={() => setDenominationModalMode(null)}
                title={
                    denominationModalMode === 'OPENING'
                        ? 'Morning Opening Count (Notes & Coins)'
                        : 'Evening Closing Count & Reconciliation'
                }
                subtitle={
                    denominationModalMode === 'OPENING'
                        ? 'Count physical cash in the bag at start of shift'
                        : `Count notes and coins left in bag. Expected: ₹${expected.toLocaleString('en-IN')}`
                }
                initialDenominations={
                    denominationModalMode === 'OPENING'
                        ? register?.openingDenominations
                        : register?.closingDenominations || register?.openingDenominations
                }
                onSave={handleSaveDenominations}
            />
        </div>
    );
};
