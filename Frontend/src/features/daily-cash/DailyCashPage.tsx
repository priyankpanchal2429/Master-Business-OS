import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import {
    Wallet,
    Coins,
    Banknote,
    Plus,
    Calendar,
    ChevronLeft,
    ChevronRight,
    ArrowDownRight,
    ArrowUpRight,
    CheckCircle2,
    AlertTriangle,
    RotateCcw,
    Sparkles,
    Trash2,
    Search,
    History,
    Receipt,
    Calculator,
    ArrowLeft,
    Check,
} from 'lucide-react';

import {
    DailyCashRegister,
    IDenominations,
    NOTE_DENOMS,
    COIN_DENOMS,
    CASH_CATEGORIES,
    CashExpenseCategory,
    CashTransactionType,
    getTodayRegister,
    getRegisterByDate,
    setOpeningBalance,
    addTransaction,
    deleteTransaction,
    setClosingBalance,
    reopenDay,
    getMonthlySummary,
    getBlankDenominations,
} from './dailyCash.service';

const formatDateKey = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const DailyCashPage: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();

    // Active date
    const [selectedDate, setSelectedDate] = useState<string>(formatDateKey());
    const isToday = selectedDate === formatDateKey();

    // Data state
    const [register, setRegister] = useState<DailyCashRegister | null>(null);
    const [suggestedOpening, setSuggestedOpening] = useState<number>(0);
    const [suggestedDenominations, setSuggestedDenominations] = useState<IDenominations | null>(null);
    const [loading, setLoading] = useState(true);

    // Active tab: 'OPENING' | 'DIARY' | 'CLOSING' | 'HISTORY'
    const [activeTab, setActiveTab] = useState<'OPENING' | 'DIARY' | 'CLOSING' | 'HISTORY'>('OPENING');

    // Morning Opening Denominations State
    const [openingDenoms, setOpeningDenoms] = useState<IDenominations>(getBlankDenominations());
    const [savingOpening, setSavingOpening] = useState(false);

    // Evening Closing Denominations State
    const [closingDenoms, setClosingDenoms] = useState<IDenominations>(getBlankDenominations());
    const [savingClosing, setSavingClosing] = useState(false);

    // Fast-Add Transaction State
    const [txType, setTxType] = useState<CashTransactionType>('EXPENSE');
    const [txTitle, setTxTitle] = useState('');
    const [txAmount, setTxAmount] = useState('');
    const [txCategory, setTxCategory] = useState<CashExpenseCategory>('TEA_REFRESHMENT');
    const [txPaidTo, setTxPaidTo] = useState('');
    const [txVoucher, setTxVoucher] = useState('');
    const [submittingTx, setSubmittingTx] = useState(false);
    const [searchDiary, setSearchDiary] = useState('');
    const [filterCat, setFilterCat] = useState<string>('ALL');

    // 30-Day History State
    const [historyRegisters, setHistoryRegisters] = useState<DailyCashRegister[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    // Fetch Register for date
    const fetchRegister = useCallback(async (dateKey: string) => {
        setLoading(true);
        try {
            if (dateKey === formatDateKey()) {
                const res = await getTodayRegister();
                setRegister(res.data);
                if (res.suggestedOpening) setSuggestedOpening(res.suggestedOpening);
                if (res.suggestedDenominations) setSuggestedDenominations(res.suggestedDenominations);
                if (res.data.openingDenominations) {
                    setOpeningDenoms(res.data.openingDenominations);
                } else if (res.suggestedDenominations) {
                    setOpeningDenoms(res.suggestedDenominations);
                } else {
                    setOpeningDenoms(getBlankDenominations());
                }
                if (res.data.closingDenominations) {
                    setClosingDenoms(res.data.closingDenominations);
                } else {
                    setClosingDenoms(getBlankDenominations());
                }
            } else {
                const res = await getRegisterByDate(dateKey);
                setRegister(res.data);
                if (res.data.openingDenominations) {
                    setOpeningDenoms(res.data.openingDenominations);
                } else {
                    setOpeningDenoms(getBlankDenominations());
                }
                if (res.data.closingDenominations) {
                    setClosingDenoms(res.data.closingDenominations);
                } else {
                    setClosingDenoms(getBlankDenominations());
                }
            }
        } catch (err: any) {
            setRegister(null);
            showToast('Failed to load cash register for this date', 'error');
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchRegister(selectedDate);
    }, [selectedDate, fetchRegister]);

    // Load history when tab is clicked
    const fetchHistory = useCallback(async () => {
        setLoadingHistory(true);
        try {
            const res = await getMonthlySummary();
            setHistoryRegisters(res.data.recentRegisters || []);
        } catch {
            showToast('Failed to load register history', 'error');
        } finally {
            setLoadingHistory(false);
        }
    }, [showToast]);

    useEffect(() => {
        if (activeTab === 'HISTORY') {
            fetchHistory();
        }
    }, [activeTab, fetchHistory]);

    // Denomination calculation helpers
    const calculateTotals = (d: IDenominations) => {
        const notesTotal = NOTE_DENOMS.reduce((sum, item) => sum + item.num * (d.notes[item.value] || 0), 0);
        const coinsTotal = COIN_DENOMS.reduce((sum, item) => sum + item.num * (d.coins[item.value] || 0), 0);
        return { notesTotal, coinsTotal, grandTotal: notesTotal + coinsTotal };
    };

    const openingTotals = useMemo(() => calculateTotals(openingDenoms), [openingDenoms]);
    const closingTotals = useMemo(() => calculateTotals(closingDenoms), [closingDenoms]);

    // Denomination update handlers
    const updateOpeningNote = (val: string, qty: number) => {
        setOpeningDenoms(prev => ({
            ...prev,
            notes: { ...prev.notes, [val]: Math.max(0, qty) },
        }));
    };

    const updateOpeningCoin = (val: string, qty: number) => {
        setOpeningDenoms(prev => ({
            ...prev,
            coins: { ...prev.coins, [val]: Math.max(0, qty) },
        }));
    };

    const updateClosingNote = (val: string, qty: number) => {
        setClosingDenoms(prev => ({
            ...prev,
            notes: { ...prev.notes, [val]: Math.max(0, qty) },
        }));
    };

    const updateClosingCoin = (val: string, qty: number) => {
        setClosingDenoms(prev => ({
            ...prev,
            coins: { ...prev.coins, [val]: Math.max(0, qty) },
        }));
    };

    // Save Opening Balance
    const handleSaveOpening = async () => {
        setSavingOpening(true);
        try {
            const res = await setOpeningBalance({
                date: selectedDate,
                openingCash: openingTotals.grandTotal,
                denominations: openingDenoms,
            });
            setRegister(res.data);
            showToast(`Morning Opening Bag recorded: ₹${openingTotals.grandTotal.toLocaleString('en-IN')}`, 'success');
            setActiveTab('DIARY');
        } catch (err: any) {
            showToast(err.message || 'Failed to save opening cash', 'error');
        } finally {
            setSavingOpening(false);
        }
    };

    // Carry forward shortcut
    const handleCarryForward = async () => {
        if (suggestedOpening <= 0) return;
        setSavingOpening(true);
        try {
            const res = await setOpeningBalance({
                date: selectedDate,
                openingCash: suggestedOpening,
                denominations: suggestedDenominations || undefined,
            });
            setRegister(res.data);
            if (suggestedDenominations) setOpeningDenoms(suggestedDenominations);
            showToast(`Carried forward ₹${suggestedOpening.toLocaleString('en-IN')} as opening bag`, 'success');
            setActiveTab('DIARY');
        } catch (err: any) {
            showToast(err.message || 'Failed to carry forward balance', 'error');
        } finally {
            setSavingOpening(false);
        }
    };

    // Add Diary Transaction
    const handleAddTx = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(txAmount);
        if (!txTitle.trim()) {
            showToast('Please enter an expense description', 'error');
            return;
        }
        if (isNaN(amt) || amt <= 0) {
            showToast('Please enter a valid amount', 'error');
            return;
        }

        setSubmittingTx(true);
        try {
            const res = await addTransaction({
                date: selectedDate,
                type: txType,
                title: txTitle.trim(),
                category: txCategory,
                amount: amt,
                paidTo: txPaidTo.trim() || undefined,
                voucherNo: txVoucher.trim() || undefined,
            });
            setRegister(res.data);
            setTxTitle('');
            setTxAmount('');
            setTxPaidTo('');
            setTxVoucher('');
            showToast(
                txType === 'INCOME'
                    ? `Added ₹${amt.toLocaleString('en-IN')} to cash bag`
                    : `Recorded ₹${amt.toLocaleString('en-IN')} expense in diary`,
                'success'
            );
        } catch (err: any) {
            showToast(err.message || 'Failed to record entry', 'error');
        } finally {
            setSubmittingTx(false);
        }
    };

    // Delete Transaction
    const handleDeleteTx = async (txId: string) => {
        try {
            const res = await deleteTransaction(txId, selectedDate);
            setRegister(res.data);
            showToast('Entry removed from diary', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to delete transaction', 'error');
        }
    };

    // Save Closing Balance
    const handleSaveClosing = async () => {
        setSavingClosing(true);
        try {
            const res = await setClosingBalance({
                date: selectedDate,
                closingCash: closingTotals.grandTotal,
                denominations: closingDenoms,
            });
            setRegister(res.data);
            showToast('Cash bag tallied and day closed successfully', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to close day', 'error');
        } finally {
            setSavingClosing(false);
        }
    };

    // Reopen Day
    const handleReopen = async () => {
        try {
            const res = await reopenDay(selectedDate);
            setRegister(res.data);
            showToast('Day reopened for edits', 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to reopen day', 'error');
        }
    };

    // Date navigation
    const changeDate = (offset: number) => {
        const [y, m, d] = selectedDate.split('-').map(Number);
        const curr = new Date(y, m - 1, d);
        curr.setDate(curr.getDate() + offset);
        setSelectedDate(formatDateKey(curr));
    };

    // Computed values
    const opening = register?.openingCash || 0;
    const totalExp = register?.totalExpenses || 0;
    const totalInc = register?.totalIncome || 0;
    const expected = register?.expectedClosing || (opening + totalInc - totalExp);
    const isClosed = register?.isClosed || false;
    const discrepancy = register?.discrepancy || 0;
    const transactions = register?.transactions || [];

    // Filtered diary entries
    const filteredTransactions = transactions.filter(t => {
        const matchSearch =
            t.title.toLowerCase().includes(searchDiary.toLowerCase()) ||
            (t.paidTo || '').toLowerCase().includes(searchDiary.toLowerCase());
        const matchCat = filterCat === 'ALL' || t.category === filterCat;
        return matchSearch && matchCat;
    });

    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Top Navigation & Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-dark-border">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="w-10 h-10 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-dark-text flex items-center justify-center transition-colors shadow-2xs"
                        title="Back to Dashboard"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <Wallet className="w-5 h-5 stroke-[2.2]" />
                            </div>
                            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                                Daily Cash Bag & Expense Diary
                            </h1>
                            {isClosed ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                    Closed
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    Live Cash Bag
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-1">
                            Physical cash pouch count, morning note & coin denomination ledger, and evening tally
                        </p>
                    </div>
                </div>

                {/* Date Navigator */}
                <div className="flex items-center gap-2 bg-white dark:bg-dark-card p-1.5 rounded-2xl border border-slate-200/90 dark:border-dark-border shadow-2xs self-start md:self-auto">
                    <button
                        type="button"
                        onClick={() => changeDate(-1)}
                        className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-dark-text flex items-center justify-center transition-colors"
                        title="Previous day"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedDate(formatDateKey())}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            isToday
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-slate-600 dark:text-dark-text hover:bg-slate-100 dark:hover:bg-dark-hover'
                        }`}
                    >
                        Today
                    </button>
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={e => e.target.value && setSelectedDate(e.target.value)}
                        className="bg-transparent border-0 outline-none text-xs font-bold text-slate-800 dark:text-dark-text px-1 cursor-pointer"
                    />
                    <button
                        type="button"
                        onClick={() => changeDate(1)}
                        disabled={isToday}
                        className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-dark-text flex items-center justify-center transition-colors disabled:opacity-30"
                        title="Next day"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* 1. Opening Cash Bag */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                            Opening Cash Bag
                        </span>
                        <Coins className="w-4 h-4 text-emerald-500" />
                    </div>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                        ₹{opening.toLocaleString('en-IN')}
                    </span>
                    <div className="mt-2 text-xs font-medium text-slate-500 dark:text-dark-muted">
                        {opening > 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                Counted at start of day
                            </span>
                        ) : (
                            <span className="text-amber-500 font-bold">Not counted yet</span>
                        )}
                    </div>
                </div>

                {/* 2. Total Inward / Cash In */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Cash Inward (Added)
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-emerald-500" />
                    </div>
                    <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                        +₹{totalInc.toLocaleString('en-IN')}
                    </span>
                    <div className="mt-2 text-xs font-medium text-slate-500 dark:text-dark-muted">
                        {transactions.filter(t => t.type === 'INCOME').length} deposits today
                    </div>
                </div>

                {/* 3. Total Expenses (Diary) */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                            Spent Today (Diary)
                        </span>
                        <ArrowDownRight className="w-4 h-4 text-rose-500" />
                    </div>
                    <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
                        -₹{totalExp.toLocaleString('en-IN')}
                    </span>
                    <div className="mt-2 text-xs font-medium text-slate-500 dark:text-dark-muted">
                        {transactions.filter(t => t.type === 'EXPENSE').length} diary payments
                    </div>
                </div>

                {/* 4. Expected in Cash Bag Now */}
                <div className="bg-white dark:bg-dark-card border border-emerald-500/30 dark:border-emerald-500/40 rounded-2xl p-4 shadow-2xs flex flex-col justify-between bg-emerald-500/5">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            Cash In Bag Now
                        </span>
                        <Wallet className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-300 tracking-tight">
                        ₹{expected.toLocaleString('en-IN')}
                    </span>
                    <div className="mt-2 text-xs font-medium text-slate-600 dark:text-dark-muted">
                        {isClosed ? (
                            discrepancy === 0 ? (
                                <span className="text-emerald-600 font-bold">Exact match tallied</span>
                            ) : discrepancy < 0 ? (
                                <span className="text-rose-600 font-bold">Shortage: ₹{Math.abs(discrepancy)}</span>
                            ) : (
                                <span className="text-blue-600 font-bold">Excess: ₹{discrepancy}</span>
                            )
                        ) : (
                            <span>Physical pouch expected</span>
                        )}
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-dark-border pb-2 overflow-x-auto hide-scrollbar">
                <button
                    type="button"
                    onClick={() => setActiveTab('OPENING')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all whitespace-nowrap ${
                        activeTab === 'OPENING'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white dark:bg-dark-card text-slate-600 dark:text-dark-text hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200/80 dark:border-dark-border'
                    }`}
                >
                    <Coins className="w-4 h-4" />
                    1. Morning Opening Count (Notes & Coins)
                    {opening > 0 && (
                        <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-white/20 text-white font-extrabold">
                            ₹{opening.toLocaleString('en-IN')}
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('DIARY')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all whitespace-nowrap ${
                        activeTab === 'DIARY'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white dark:bg-dark-card text-slate-600 dark:text-dark-text hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200/80 dark:border-dark-border'
                    }`}
                >
                    <Receipt className="w-4 h-4" />
                    2. Expense Diary & Daily Ledger
                    <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-dark-hover text-slate-700 dark:text-dark-text font-bold">
                        {transactions.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('CLOSING')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all whitespace-nowrap ${
                        activeTab === 'CLOSING'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white dark:bg-dark-card text-slate-600 dark:text-dark-text hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200/80 dark:border-dark-border'
                    }`}
                >
                    <Calculator className="w-4 h-4" />
                    3. Evening Tally & Reconciliation
                    {isClosed && (
                        <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-emerald-500 text-white font-bold">
                            Tally Done
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('HISTORY')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all whitespace-nowrap ${
                        activeTab === 'HISTORY'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white dark:bg-dark-card text-slate-600 dark:text-dark-text hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200/80 dark:border-dark-border'
                    }`}
                >
                    <History className="w-4 h-4" />
                    30-Day History & Registers
                </button>
            </div>

            {/* TAB 1: Morning Opening Count (Notes & Coins) */}
            {activeTab === 'OPENING' && (
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-3xl p-6 shadow-xs space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-dark-border">
                        <div>
                            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <Coins className="w-5 h-5 text-emerald-500" />
                                Morning Opening Count (Notes & Coins)
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-0.5">
                                Physical cash bag denomination breakdown at the start of shift ({selectedDate})
                            </p>
                        </div>

                        {suggestedOpening > 0 && isToday && (
                            <button
                                type="button"
                                onClick={handleCarryForward}
                                className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 text-emerald-800 dark:text-emerald-300 transition-colors inline-flex items-center gap-2 self-start sm:self-auto border border-emerald-300 dark:border-emerald-800/60"
                            >
                                <Sparkles className="w-4 h-4 text-emerald-600" />
                                Carry Forward ₹{suggestedOpening.toLocaleString('en-IN')} From Yesterday
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Currency Notes Column */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Banknote className="w-4 h-4 text-emerald-600" />
                                    <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                        Currency Notes (₹)
                                    </h3>
                                </div>
                                <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                    ₹{openingTotals.notesTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {NOTE_DENOMS.map(item => {
                                    const qty = openingDenoms.notes[item.value] || 0;
                                    const subtotal = item.num * qty;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border"
                                        >
                                            <div className="w-20">
                                                <span className="text-sm font-black text-slate-900 dark:text-white">
                                                    {item.label}
                                                </span>
                                            </div>

                                            {/* Quantity input with stepper buttons */}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => updateOpeningNote(item.value, qty - 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-slate-700 dark:text-white flex items-center justify-center transition-colors"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={qty === 0 ? '' : qty}
                                                    onChange={e =>
                                                        updateOpeningNote(item.value, parseInt(e.target.value) || 0)
                                                    }
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateOpeningNote(item.value, qty + 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-slate-700 dark:text-white flex items-center justify-center transition-colors"
                                                >
                                                    +
                                                </button>
                                            </div>

                                            {/* Subtotal */}
                                            <div className="w-24 text-right">
                                                <span className="text-sm font-extrabold text-slate-700 dark:text-zinc-300">
                                                    ₹{subtotal.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Metallic Coins Column */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Coins className="w-4 h-4 text-amber-500" />
                                    <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                        Metallic Coins (₹)
                                    </h3>
                                </div>
                                <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                                    ₹{openingTotals.coinsTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {COIN_DENOMS.map(item => {
                                    const qty = openingDenoms.coins[item.value] || 0;
                                    const subtotal = item.num * qty;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border"
                                        >
                                            <div className="w-20">
                                                <span className="text-sm font-black text-slate-900 dark:text-white">
                                                    {item.label}
                                                </span>
                                            </div>

                                            {/* Quantity input with stepper buttons */}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => updateOpeningCoin(item.value, qty - 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-slate-700 dark:text-white flex items-center justify-center transition-colors"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={qty === 0 ? '' : qty}
                                                    onChange={e =>
                                                        updateOpeningCoin(item.value, parseInt(e.target.value) || 0)
                                                    }
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateOpeningCoin(item.value, qty + 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-slate-700 dark:text-white flex items-center justify-center transition-colors"
                                                >
                                                    +
                                                </button>
                                            </div>

                                            {/* Subtotal */}
                                            <div className="w-24 text-right">
                                                <span className="text-sm font-extrabold text-slate-700 dark:text-zinc-300">
                                                    ₹{subtotal.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Total & Save Footer */}
                    <div className="pt-6 border-t border-slate-200 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-500/5 -mx-6 -mb-6 p-6 rounded-b-3xl">
                        <div className="flex items-center gap-6">
                            <div>
                                <span className="text-xs font-bold text-slate-500 dark:text-dark-muted block">
                                    Notes Total:
                                </span>
                                <span className="text-base font-black text-slate-900 dark:text-white">
                                    ₹{openingTotals.notesTotal.toLocaleString('en-IN')}
                                </span>
                            </div>
                            <div className="h-8 w-px bg-slate-200 dark:bg-dark-border" />
                            <div>
                                <span className="text-xs font-bold text-slate-500 dark:text-dark-muted block">
                                    Coins Total:
                                </span>
                                <span className="text-base font-black text-slate-900 dark:text-white">
                                    ₹{openingTotals.coinsTotal.toLocaleString('en-IN')}
                                </span>
                            </div>
                            <div className="h-8 w-px bg-slate-200 dark:bg-dark-border" />
                            <div>
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 block uppercase tracking-wider">
                                    Total Opening Bag:
                                </span>
                                <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                    ₹{openingTotals.grandTotal.toLocaleString('en-IN')}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleSaveOpening}
                            disabled={savingOpening}
                            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-md transition-all inline-flex items-center gap-2 self-end sm:self-auto disabled:opacity-50"
                        >
                            <Check className="w-4 h-4 stroke-[3]" />
                            {savingOpening ? 'Saving...' : 'Save Morning Opening Count'}
                        </button>
                    </div>
                </div>
            )}

            {/* TAB 2: Expense Diary & Spend Ledger */}
            {activeTab === 'DIARY' && (
                <div className="space-y-6">
                    {/* Fast Add Form */}
                    {!isClosed && (
                        <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-3xl p-6 shadow-xs">
                            <h2 className="text-base font-black text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                                <Plus className="w-4 h-4 text-emerald-500" />
                                Record New Entry in Cash Diary
                            </h2>
                            <form onSubmit={handleAddTx} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    {/* Type Toggle */}
                                    <div className="flex rounded-xl bg-slate-100 dark:bg-dark-hover p-1">
                                        <button
                                            type="button"
                                            onClick={() => setTxType('EXPENSE')}
                                            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                                txType === 'EXPENSE'
                                                    ? 'bg-rose-500 text-white shadow-xs'
                                                    : 'text-slate-600 dark:text-dark-text'
                                            }`}
                                        >
                                            <ArrowDownRight className="w-3.5 h-3.5" />
                                            Expense Out
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTxType('INCOME')}
                                            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                                txType === 'INCOME'
                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                    : 'text-slate-600 dark:text-dark-text'
                                            }`}
                                        >
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                            Cash In
                                        </button>
                                    </div>

                                    {/* Category */}
                                    <select
                                        value={txCategory}
                                        onChange={e => setTxCategory(e.target.value as CashExpenseCategory)}
                                        className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
                                    >
                                        {CASH_CATEGORIES.map(c => (
                                            <option key={c.value} value={c.value}>
                                                {c.label}
                                            </option>
                                        ))}
                                    </select>

                                    {/* Description */}
                                    <input
                                        type="text"
                                        value={txTitle}
                                        onChange={e => setTxTitle(e.target.value)}
                                        placeholder="Where was money spent? (e.g. Tea for visitors)"
                                        className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                                    />

                                    {/* Amount & Submit */}
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            value={txAmount}
                                            onChange={e => setTxAmount(e.target.value)}
                                            placeholder="Amount ₹"
                                            className="flex-1 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2 text-xs font-black text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                                        />
                                        <button
                                            type="submit"
                                            disabled={submittingTx || !txTitle.trim() || !txAmount}
                                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl transition-colors shrink-0 disabled:opacity-40"
                                        >
                                            {submittingTx ? 'Saving...' : 'Add to Diary'}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 text-xs">
                                    <input
                                        type="text"
                                        value={txPaidTo}
                                        onChange={e => setTxPaidTo(e.target.value)}
                                        placeholder="Paid to / Person name (Optional)"
                                        className="w-64 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-white outline-none"
                                    />
                                    <input
                                        type="text"
                                        value={txVoucher}
                                        onChange={e => setTxVoucher(e.target.value)}
                                        placeholder="Voucher # (Optional)"
                                        className="w-40 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-white outline-none"
                                    />
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Diary Table */}
                    <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-3xl p-6 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-emerald-500" />
                                Today's Diary Ledger ({filteredTransactions.length} entries)
                            </h3>
                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchDiary}
                                        onChange={e => setSearchDiary(e.target.value)}
                                        placeholder="Search diary..."
                                        className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                                    />
                                </div>
                                <select
                                    value={filterCat}
                                    onChange={e => setFilterCat(e.target.value)}
                                    className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-white outline-none cursor-pointer"
                                >
                                    <option value="ALL">All Categories</option>
                                    {CASH_CATEGORIES.map(c => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {filteredTransactions.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 text-xs">
                                No expense or income entries recorded for this date yet.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-dark-border text-slate-400 uppercase font-black tracking-wider">
                                            <th className="pb-3 pl-2">Time</th>
                                            <th className="pb-3">Type</th>
                                            <th className="pb-3">Description</th>
                                            <th className="pb-3">Category</th>
                                            <th className="pb-3">Paid To</th>
                                            <th className="pb-3 text-right">Amount (₹)</th>
                                            {!isClosed && <th className="pb-3 pr-2 text-right">Action</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                                        {filteredTransactions.map(t => (
                                            <tr key={t._id} className="hover:bg-slate-50/50 dark:hover:bg-dark-hover/40">
                                                <td className="py-3 pl-2 text-slate-400 font-bold">{t.time}</td>
                                                <td className="py-3">
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                            t.type === 'INCOME'
                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                                        }`}
                                                    >
                                                        {t.type}
                                                    </span>
                                                </td>
                                                <td className="py-3 font-bold text-slate-800 dark:text-white">
                                                    {t.title}
                                                </td>
                                                <td className="py-3">
                                                    <span className="text-[11px] font-bold text-slate-500 dark:text-dark-muted">
                                                        {t.category.replace('_', ' ')}
                                                    </span>
                                                </td>
                                                <td className="py-3 text-slate-600 dark:text-dark-text">
                                                    {t.paidTo || '—'}
                                                </td>
                                                <td
                                                    className={`py-3 text-right font-black text-sm ${
                                                        t.type === 'INCOME'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600 dark:text-rose-400'
                                                    }`}
                                                >
                                                    {t.type === 'INCOME' ? '+' : '-'}₹{t.amount.toLocaleString('en-IN')}
                                                </td>
                                                {!isClosed && (
                                                    <td className="py-3 pr-2 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteTx(t._id)}
                                                            className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                                                            title="Delete entry"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 3: Evening Tally & Reconciliation */}
            {activeTab === 'CLOSING' && (
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-3xl p-6 shadow-xs space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-dark-border">
                        <div>
                            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <Calculator className="w-5 h-5 text-emerald-500" />
                                Evening Closing Count & Reconciliation
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-0.5">
                                Count remaining cash in the bag at end of day and reconcile against diary
                            </p>
                        </div>

                        {isClosed && (
                            <button
                                type="button"
                                onClick={handleReopen}
                                className="px-4 py-2 rounded-xl text-xs font-black bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 text-slate-700 dark:text-white transition-colors inline-flex items-center gap-2"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reopen Day for Changes
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Closing Notes */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border">
                                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                    Closing Notes (₹)
                                </h3>
                                <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                    ₹{closingTotals.notesTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {NOTE_DENOMS.map(item => {
                                    const qty = closingDenoms.notes[item.value] || 0;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border"
                                        >
                                            <span className="text-sm font-black text-slate-900 dark:text-white w-20">
                                                {item.label}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => updateClosingNote(item.value, qty - 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border font-black flex items-center justify-center"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={qty === 0 ? '' : qty}
                                                    onChange={e =>
                                                        updateClosingNote(item.value, parseInt(e.target.value) || 0)
                                                    }
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black outline-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateClosingNote(item.value, qty + 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border font-black flex items-center justify-center"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <div className="w-24 text-right font-extrabold text-sm text-slate-700 dark:text-zinc-300">
                                                ₹{(item.num * qty).toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Closing Coins */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border">
                                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                    Closing Coins (₹)
                                </h3>
                                <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                                    ₹{closingTotals.coinsTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {COIN_DENOMS.map(item => {
                                    const qty = closingDenoms.coins[item.value] || 0;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border"
                                        >
                                            <span className="text-sm font-black text-slate-900 dark:text-white w-20">
                                                {item.label}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => updateClosingCoin(item.value, qty - 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border font-black flex items-center justify-center"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={qty === 0 ? '' : qty}
                                                    onChange={e =>
                                                        updateClosingCoin(item.value, parseInt(e.target.value) || 0)
                                                    }
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black outline-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateClosingCoin(item.value, qty + 1)}
                                                    className="w-8 h-8 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border font-black flex items-center justify-center"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <div className="w-24 text-right font-extrabold text-sm text-slate-700 dark:text-zinc-300">
                                                ₹{(item.num * qty).toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Reconciliation Result Card */}
                    <div className="p-4 rounded-2xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                                Reconciliation Summary:
                            </span>
                            <div className="flex items-center gap-4 mt-1">
                                <div>
                                    <span className="text-xs text-slate-400">Expected:</span>
                                    <span className="text-sm font-black text-slate-800 dark:text-white ml-1">
                                        ₹{expected.toLocaleString('en-IN')}
                                    </span>
                                </div>
                                <div className="h-4 w-px bg-slate-300 dark:bg-dark-border" />
                                <div>
                                    <span className="text-xs text-slate-400">Actual Counted:</span>
                                    <span className="text-sm font-black text-slate-800 dark:text-white ml-1">
                                        ₹{closingTotals.grandTotal.toLocaleString('en-IN')}
                                    </span>
                                </div>
                                <div className="h-4 w-px bg-slate-300 dark:bg-dark-border" />
                                <div>
                                    <span className="text-xs text-slate-400">Difference:</span>
                                    <span
                                        className={`text-sm font-black ml-1 ${
                                            closingTotals.grandTotal - expected === 0
                                                ? 'text-emerald-600'
                                                : closingTotals.grandTotal - expected < 0
                                                ? 'text-rose-600'
                                                : 'text-blue-600'
                                        }`}
                                    >
                                        {closingTotals.grandTotal - expected === 0
                                            ? '₹0 (Exact Match)'
                                            : `₹${(closingTotals.grandTotal - expected).toLocaleString('en-IN')}`}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleSaveClosing}
                            disabled={savingClosing}
                            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-md transition-all inline-flex items-center gap-2 self-end sm:self-auto disabled:opacity-50"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            {savingClosing ? 'Closing Day...' : 'Confirm Evening Tally & Close Day'}
                        </button>
                    </div>
                </div>
            )}

            {/* TAB 4: 30-Day History */}
            {activeTab === 'HISTORY' && (
                <div className="bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border rounded-3xl p-6 shadow-xs space-y-4">
                    <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <History className="w-4 h-4 text-emerald-500" />
                        Last 30 Days Cash Registers & Tally Audits
                    </h3>

                    {loadingHistory ? (
                        <div className="py-12 text-center text-slate-400 text-xs">Loading history...</div>
                    ) : historyRegisters.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">No historical records found.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-dark-border text-slate-400 uppercase font-black tracking-wider">
                                        <th className="pb-3 pl-2">Date</th>
                                        <th className="pb-3">Status</th>
                                        <th className="pb-3 text-right">Opening Bag</th>
                                        <th className="pb-3 text-right">Cash Inward</th>
                                        <th className="pb-3 text-right">Diary Spent</th>
                                        <th className="pb-3 text-right">Closing Cash</th>
                                        <th className="pb-3 pr-2 text-right">Discrepancy</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                                    {historyRegisters.map(r => (
                                        <tr
                                            key={r._id}
                                            onClick={() => {
                                                setSelectedDate(r.date);
                                                setActiveTab('DIARY');
                                            }}
                                            className="hover:bg-slate-50/50 dark:hover:bg-dark-hover/40 cursor-pointer"
                                        >
                                            <td className="py-3 pl-2 font-bold text-slate-800 dark:text-white">
                                                {r.date}
                                            </td>
                                            <td className="py-3">
                                                {r.isClosed ? (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                                                        Closed
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                                        Live
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 text-right font-bold text-slate-800 dark:text-white">
                                                ₹{r.openingCash.toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 text-right font-bold text-emerald-600">
                                                +₹{(r.totalIncome || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 text-right font-bold text-rose-600">
                                                -₹{(r.totalExpenses || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 text-right font-black text-slate-900 dark:text-white">
                                                {r.closingCash !== undefined
                                                    ? `₹${r.closingCash.toLocaleString('en-IN')}`
                                                    : '—'}
                                            </td>
                                            <td className="py-3 pr-2 text-right font-bold">
                                                {r.discrepancy === 0 ? (
                                                    <span className="text-emerald-600">₹0</span>
                                                ) : r.discrepancy < 0 ? (
                                                    <span className="text-rose-600">
                                                        -₹{Math.abs(r.discrepancy).toLocaleString('en-IN')}
                                                    </span>
                                                ) : (
                                                    <span className="text-blue-600">
                                                        +₹{r.discrepancy.toLocaleString('en-IN')}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
