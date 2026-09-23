import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
    Banknote,
    Coins,
    RotateCcw,
    Calculator,
    Check,
} from 'lucide-react';
import {
    IDenominations,
    NOTE_DENOMS,
    COIN_DENOMS,
    getBlankDenominations,
} from './dailyCash.service';

interface DenominationModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    initialDenominations?: IDenominations | null;
    onSave: (denominations: IDenominations, total: number) => Promise<void>;
}

export const DenominationModal: React.FC<DenominationModalProps> = ({
    isOpen,
    onClose,
    title,
    subtitle,
    initialDenominations,
    onSave,
}) => {
    const [denoms, setDenoms] = useState<IDenominations>(getBlankDenominations());
    const [saving, setSaving] = useState(false);

    // Populate when opening
    useEffect(() => {
        if (isOpen) {
            if (initialDenominations) {
                setDenoms({
                    notes: {
                        '500': initialDenominations.notes?.['500'] || 0,
                        '200': initialDenominations.notes?.['200'] || 0,
                        '100': initialDenominations.notes?.['100'] || 0,
                        '50': initialDenominations.notes?.['50'] || 0,
                        '20': initialDenominations.notes?.['20'] || 0,
                        '10': initialDenominations.notes?.['10'] || 0,
                    },
                    coins: {
                        '20': initialDenominations.coins?.['20'] || 0,
                        '10': initialDenominations.coins?.['10'] || 0,
                        '5': initialDenominations.coins?.['5'] || 0,
                        '2': initialDenominations.coins?.['2'] || 0,
                        '1': initialDenominations.coins?.['1'] || 0,
                    },
                });
            } else {
                setDenoms(getBlankDenominations());
            }
        }
    }, [isOpen, initialDenominations]);

    // Update single note quantity
    const updateNoteQty = (denom: keyof IDenominations['notes'], val: number) => {
        const qty = Math.max(0, Math.floor(val || 0));
        setDenoms(prev => ({
            ...prev,
            notes: {
                ...prev.notes,
                [denom]: qty,
            },
        }));
    };

    // Update single coin quantity
    const updateCoinQty = (denom: keyof IDenominations['coins'], val: number) => {
        const qty = Math.max(0, Math.floor(val || 0));
        setDenoms(prev => ({
            ...prev,
            coins: {
                ...prev.coins,
                [denom]: qty,
            },
        }));
    };

    // Calculate sub-totals
    const notesTotal = useMemo(() => {
        return NOTE_DENOMS.reduce((sum, item) => {
            const count = denoms.notes[item.value] || 0;
            return sum + item.num * count;
        }, 0);
    }, [denoms.notes]);

    const coinsTotal = useMemo(() => {
        return COIN_DENOMS.reduce((sum, item) => {
            const count = denoms.coins[item.value] || 0;
            return sum + item.num * count;
        }, 0);
    }, [denoms.coins]);

    const grandTotal = notesTotal + coinsTotal;

    const handleClear = () => {
        setDenoms(getBlankDenominations());
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave(denoms, grandTotal);
            onClose();
        } catch {
            // Error handled by parent
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            subtitle={subtitle || 'Count individual currency notes and coins in the cash bag'}
            size="xl"
        >
            <div className="space-y-5">
                {/* Live Grand Total Banner */}
                <div className="bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/20 dark:border-emerald-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
                            <Calculator className="w-6 h-6 stroke-[2.2]" />
                        </div>
                        <div>
                            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider block">
                                Total Cash in Bag
                            </span>
                            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                                ₹{grandTotal.toLocaleString('en-IN')}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                        <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-dark-text shadow-2xs">
                            Notes: <strong className="text-emerald-600 dark:text-emerald-400">₹{notesTotal.toLocaleString('en-IN')}</strong>
                        </span>
                        <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-dark-text shadow-2xs">
                            Coins: <strong className="text-amber-600 dark:text-amber-400">₹{coinsTotal.toLocaleString('en-IN')}</strong>
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Currency Notes Section */}
                    <div className="bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                                        Currency Notes
                                    </h4>
                                </div>
                                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                                    ₹{notesTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {NOTE_DENOMS.map(item => {
                                    const count = denoms.notes[item.value] || 0;
                                    const rowTotal = item.num * count;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-2xs"
                                        >
                                            <div className="w-16 shrink-0">
                                                <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 block text-center">
                                                    {item.label}
                                                </span>
                                            </div>

                                            {/* Stepper & input */}
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => updateNoteQty(item.value, count - 1)}
                                                    disabled={count <= 0}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-white flex items-center justify-center font-bold text-xs disabled:opacity-30 hover:bg-slate-200 transition-colors"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={count === 0 ? '' : count}
                                                    onChange={e => updateNoteQty(item.value, parseInt(e.target.value, 10) || 0)}
                                                    placeholder="0"
                                                    className="w-12 text-center py-1 text-xs font-extrabold bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateNoteQty(item.value, count + 1)}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-white flex items-center justify-center font-bold text-xs hover:bg-slate-200 transition-colors"
                                                >
                                                    +
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateNoteQty(item.value, count + 5)}
                                                    className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold text-[10px] hover:bg-emerald-100 transition-colors"
                                                >
                                                    +5
                                                </button>
                                            </div>

                                            {/* Row Total */}
                                            <div className="w-20 text-right shrink-0">
                                                <span className="text-xs font-black text-slate-800 dark:text-dark-text whitespace-nowrap">
                                                    ₹{rowTotal.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Coins Section */}
                    <div className="bg-slate-50 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Coins className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                                        Coins
                                    </h4>
                                </div>
                                <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                                    ₹{coinsTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {COIN_DENOMS.map(item => {
                                    const count = denoms.coins[item.value] || 0;
                                    const rowTotal = item.num * count;
                                    return (
                                        <div
                                            key={item.value}
                                            className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-2xs"
                                        >
                                            <div className="w-16 shrink-0">
                                                <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40 block text-center">
                                                    {item.label}
                                                </span>
                                            </div>

                                            {/* Stepper & input */}
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => updateCoinQty(item.value, count - 1)}
                                                    disabled={count <= 0}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-white flex items-center justify-center font-bold text-xs disabled:opacity-30 hover:bg-slate-200 transition-colors"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={count === 0 ? '' : count}
                                                    onChange={e => updateCoinQty(item.value, parseInt(e.target.value, 10) || 0)}
                                                    placeholder="0"
                                                    className="w-12 text-center py-1 text-xs font-extrabold bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-amber-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateCoinQty(item.value, count + 1)}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-white flex items-center justify-center font-bold text-xs hover:bg-slate-200 transition-colors"
                                                >
                                                    +
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateCoinQty(item.value, count + 5)}
                                                    className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 font-bold text-[10px] hover:bg-amber-100 transition-colors"
                                                >
                                                    +5
                                                </button>
                                            </div>

                                            {/* Row Total */}
                                            <div className="w-20 text-right shrink-0">
                                                <span className="text-xs font-black text-slate-800 dark:text-dark-text whitespace-nowrap">
                                                    ₹{rowTotal.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Modal.Footer>
                <div className="flex items-center justify-between w-full">
                    <button
                        type="button"
                        onClick={handleClear}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-red-500 dark:hover:text-red-400 transition-colors"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset All to 0
                    </button>

                    <div className="flex items-center gap-2">
                        <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={handleSave}
                            loading={saving}
                            className="inline-flex items-center gap-1.5"
                        >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                            Save Count (₹{grandTotal.toLocaleString('en-IN')})
                        </Button>
                    </div>
                </div>
            </Modal.Footer>
        </Modal>
    );
};
