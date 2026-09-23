import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
    Banknote,
    Coins,
    RotateCcw,
    Check,
} from 'lucide-react';
import {
    IDenominations,
    NOTE_DENOMS,
    COIN_DENOMS,
    getBlankDenominations,
} from './dailyCash.service';
import { DenominationDrawer } from './DenominationDrawer';

interface DenominationModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    initialDenominations?: IDenominations | null;
    onSave: (denominations: IDenominations, total: number) => Promise<void>;
}

// Ordered keys for sequential Tab & Enter navigation across the cash drawer
const ORDERED_KEYS = [
    'notes-500',
    'notes-200',
    'notes-100',
    'notes-50',
    'notes-20',
    'notes-10',
    'coins-20',
    'coins-10',
    'coins-5',
    'coins-2',
    'coins-1',
] as const;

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

    // References for instant keyboard navigation
    const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
    const saveButtonRef = useRef<HTMLButtonElement | null>(null);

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

            // Auto-focus ₹500 note input on modal open
            const timer = setTimeout(() => {
                const firstInput = inputRefs.current['notes-500'];
                if (firstInput) {
                    firstInput.focus();
                    firstInput.select();
                }
            }, 80);
            return () => clearTimeout(timer);
        }
    }, [isOpen, initialDenominations]);

    // Quantity update handlers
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

    // Calculate live totals & piece counts
    const { notesTotal, notesCount } = useMemo(() => {
        let total = 0;
        let count = 0;
        for (const item of NOTE_DENOMS) {
            const qty = denoms.notes[item.value] || 0;
            total += item.num * qty;
            count += qty;
        }
        return { notesTotal: total, notesCount: count };
    }, [denoms.notes]);

    const { coinsTotal, coinsCount } = useMemo(() => {
        let total = 0;
        let count = 0;
        for (const item of COIN_DENOMS) {
            const qty = denoms.coins[item.value] || 0;
            total += item.num * qty;
            count += qty;
        }
        return { coinsTotal: total, coinsCount: count };
    }, [denoms.coins]);

    const grandTotal = notesTotal + coinsTotal;

    // Reset handler
    const handleClear = () => {
        setDenoms(getBlankDenominations());
        inputRefs.current['notes-500']?.focus();
    };

    // Save handler
    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave(denoms, grandTotal);
            onClose();
        } catch {
            // Handled by parent
        } finally {
            setSaving(false);
        }
    };

    // Keyboard navigation helper
    const handleKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        key: string,
        isNote: boolean,
        denomKey: string
    ) => {
        const currentIdx = ORDERED_KEYS.indexOf(key as any);

        if (e.key === 'Enter') {
            e.preventDefault();
            if (currentIdx !== -1 && currentIdx < ORDERED_KEYS.length - 1) {
                const nextKey = ORDERED_KEYS[currentIdx + 1];
                const nextInput = inputRefs.current[nextKey];
                if (nextInput) {
                    nextInput.focus();
                    nextInput.select();
                }
            } else {
                saveButtonRef.current?.focus();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.shiftKey ? 5 : 1;
            if (isNote) {
                const curr = denoms.notes[denomKey as keyof IDenominations['notes']] || 0;
                updateNoteQty(denomKey as any, curr + step);
            } else {
                const curr = denoms.coins[denomKey as keyof IDenominations['coins']] || 0;
                updateCoinQty(denomKey as any, curr + step);
            }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            const step = e.shiftKey ? 5 : 1;
            if (isNote) {
                const curr = denoms.notes[denomKey as keyof IDenominations['notes']] || 0;
                updateNoteQty(denomKey as any, Math.max(0, curr - step));
            } else {
                const curr = denoms.coins[denomKey as keyof IDenominations['coins']] || 0;
                updateCoinQty(denomKey as any, Math.max(0, curr - step));
            }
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
            <Modal.Body className="space-y-5">
                {/* 1. Hero Grand Total & POS Summary Panel */}
                <div className="bg-slate-50 dark:bg-dark-bg/80 border border-slate-200/90 dark:border-dark-border rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Prominent Grand Total */}
                    <div>
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted block">
                            Total Cash in Bag
                        </span>
                        <div className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-none mt-1">
                            ₹{grandTotal.toLocaleString('en-IN')}
                        </div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted mt-2">
                            {notesCount} notes &middot; {coinsCount} coins counted
                        </p>
                    </div>

                    {/* Right: Notes & Coins Summary Tiles */}
                    <div className="flex items-center gap-3 shrink-0">
                        {/* Notes Subtotal Tile */}
                        <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-xl p-3 min-w-[130px] shadow-2xs">
                            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted block">
                                Notes Total
                            </span>
                            <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 block mt-0.5">
                                ₹{notesTotal.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 block mt-0.5">
                                {notesCount} pcs
                            </span>
                        </div>

                        {/* Coins Subtotal Tile */}
                        <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-xl p-3 min-w-[130px] shadow-2xs">
                            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted block">
                                Coins Total
                            </span>
                            <span className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 block mt-0.5">
                                ₹{coinsTotal.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 block mt-0.5">
                                {coinsCount} pcs
                            </span>
                        </div>
                    </div>
                </div>

                {/* 2. Denomination Grid (Clean, Flat, Unified POS Rows via Reusable Drawer) */}
                <DenominationDrawer
                    denominations={denoms}
                    onUpdateNote={(val, qty) => updateNoteQty(val as any, qty)}
                    onUpdateCoin={(val, qty) => updateCoinQty(val as any, qty)}
                    disabled={saving}
                    inputRefs={inputRefs}
                    onKeyDown={handleKeyDown}
                />
            </Modal.Body>

            {/* 3. Action Footer (Proper POS Layout & Visual Weight) */}
            <Modal.Footer>
                <div className="flex items-center justify-between w-full">
                    {/* Left: Reset */}
                    <button
                        type="button"
                        onClick={handleClear}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset All to 0
                    </button>

                    {/* Right: Cancel & Save Count */}
                    <div className="flex items-center gap-2.5">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={onClose}
                            disabled={saving}
                            className="text-xs font-bold"
                        >
                            Cancel
                        </Button>
                        <button
                            ref={saveButtonRef}
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="px-5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all inline-flex items-center gap-2 disabled:opacity-40"
                        >
                            <Check className="w-4 h-4 stroke-[3]" />
                            {saving
                                ? 'Saving...'
                                : `Save Opening Count (₹${grandTotal.toLocaleString('en-IN')})`}
                        </button>
                    </div>
                </div>
            </Modal.Footer>
        </Modal>
    );
};
