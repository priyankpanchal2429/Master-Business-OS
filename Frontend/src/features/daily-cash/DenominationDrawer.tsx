import React from 'react';
import { Banknote, Coins, Check } from 'lucide-react';
import {
    IDenominations,
    NOTE_DENOMS,
    COIN_DENOMS,
} from './dailyCash.service';

export interface DenominationDrawerProps {
    denominations: IDenominations;
    onUpdateNote: (val: string, qty: number) => void;
    onUpdateCoin: (val: string, qty: number) => void;
    disabled?: boolean;
    showQuickSteps?: boolean;
    inputRefs?: React.MutableRefObject<Record<string, HTMLInputElement | null>>;
    onKeyDown?: (
        e: React.KeyboardEvent<HTMLInputElement>,
        key: string,
        isNote: boolean,
        denomKey: string
    ) => void;
}

/**
 * DenominationDrawer
 * Single source of truth for physical cash denomination counting.
 * Implements an ergonomic POS tray layout with active row indicators,
 * steppers, quick +5 increment shortcuts, and live subtotal calculations.
 */
export const DenominationDrawer: React.FC<DenominationDrawerProps> = ({
    denominations,
    onUpdateNote,
    onUpdateCoin,
    disabled = false,
    showQuickSteps = true,
    inputRefs,
    onKeyDown,
}) => {
    // Calculate column totals & piece counts
    const notesTotal = NOTE_DENOMS.reduce(
        (sum, item) => sum + item.num * (denominations.notes[item.value] || 0),
        0
    );
    const notesPieces = NOTE_DENOMS.reduce(
        (sum, item) => sum + (denominations.notes[item.value] || 0),
        0
    );

    const coinsTotal = COIN_DENOMS.reduce(
        (sum, item) => sum + item.num * (denominations.coins[item.value] || 0),
        0
    );
    const coinsPieces = COIN_DENOMS.reduce(
        (sum, item) => sum + (denominations.coins[item.value] || 0),
        0
    );

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 1. CURRENCY NOTES COLUMN */}
            <div className="flex flex-col rounded-2xl bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border overflow-hidden shadow-2xs">
                {/* Column Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-emerald-500/5 border-b border-slate-200/80 dark:border-dark-border">
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <Banknote className="w-4 h-4 stroke-[2.2]" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                Currency Notes
                            </h4>
                            <span className="text-[10.5px] font-bold text-slate-500 dark:text-dark-muted">
                                {notesPieces} notes counted
                            </span>
                        </div>
                    </div>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                        ₹{notesTotal.toLocaleString('en-IN')}
                    </span>
                </div>

                {/* Notes List */}
                <div className="p-3.5 space-y-2 flex-1">
                    {NOTE_DENOMS.map(item => {
                        const count = denominations.notes[item.value] || 0;
                        const rowTotal = item.num * count;
                        const isCounted = count > 0;
                        const key = `notes-${item.value}`;

                        return (
                            <div
                                key={item.value}
                                className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl transition-all duration-150 border ${
                                    isCounted
                                        ? 'bg-emerald-500/5 dark:bg-emerald-500/10 border-emerald-500/40 border-l-4 border-l-emerald-500 shadow-2xs'
                                        : 'bg-slate-50/70 dark:bg-dark-bg/40 border-slate-200/70 dark:border-dark-border hover:bg-slate-100/70 dark:hover:bg-dark-hover/50'
                                }`}
                            >
                                {/* Left: Denomination Value Badge */}
                                <div className="w-14 sm:w-16 shrink-0">
                                    <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                                        {item.label}
                                    </span>
                                </div>

                                {/* Right: Tightly-Bound Calculation Unit */}
                                <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                                    {/* Multiply Symbol */}
                                    <span className="text-slate-400 font-bold text-xs select-none">
                                        &times;
                                    </span>

                                    {/* Stepper & Direct Typing Input */}
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            disabled={disabled || count <= 0}
                                            onClick={() => onUpdateNote(item.value, count - 1)}
                                            className="w-7 h-7 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-xs flex items-center justify-center disabled:opacity-20 transition-colors shadow-2xs"
                                            title="Decrease 1"
                                        >
                                            -
                                        </button>
                                        <input
                                            ref={el => {
                                                if (inputRefs) inputRefs.current[key] = el;
                                            }}
                                            type="number"
                                            min="0"
                                            disabled={disabled}
                                            value={count === 0 ? '' : count}
                                            onChange={e =>
                                                onUpdateNote(
                                                    item.value,
                                                    Math.max(0, parseInt(e.target.value, 10) || 0)
                                                )
                                            }
                                            onFocus={e => e.target.select()}
                                            onKeyDown={e => {
                                                if (onKeyDown) onKeyDown(e, key, true, item.value);
                                            }}
                                            placeholder="0"
                                            className="w-14 h-8 text-center text-sm font-black bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all shadow-2xs"
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            disabled={disabled}
                                            onClick={() => onUpdateNote(item.value, count + 1)}
                                            className="w-7 h-7 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-xs flex items-center justify-center transition-colors shadow-2xs"
                                            title="Increase 1"
                                        >
                                            +
                                        </button>
                                        {showQuickSteps && (
                                            <button
                                                type="button"
                                                tabIndex={-1}
                                                disabled={disabled}
                                                onClick={() => onUpdateNote(item.value, count + 5)}
                                                className="px-2 py-1 rounded-md text-[10.5px] font-black bg-slate-200/80 dark:bg-dark-hover hover:bg-emerald-100 hover:text-emerald-800 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 text-slate-700 dark:text-zinc-300 transition-colors shadow-2xs"
                                                title="Add 5 notes"
                                            >
                                                +5
                                            </button>
                                        )}
                                    </div>

                                    {/* Equals Symbol */}
                                    <span className="text-slate-400 font-bold text-xs select-none">
                                        =
                                    </span>

                                    {/* Row Subtotal */}
                                    <div className="w-16 sm:w-20 text-right shrink-0">
                                        <span
                                            className={`text-sm font-black whitespace-nowrap inline-flex items-center gap-1 ${
                                                isCounted
                                                    ? 'text-slate-900 dark:text-white'
                                                    : 'text-slate-400 dark:text-zinc-500'
                                            }`}
                                        >
                                            {isCounted && (
                                                <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[3]" />
                                            )}
                                            ₹{rowTotal.toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 2. METALLIC COINS COLUMN */}
            <div className="flex flex-col rounded-2xl bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border overflow-hidden shadow-2xs">
                {/* Column Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-amber-500/5 border-b border-slate-200/80 dark:border-dark-border">
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                            <Coins className="w-4 h-4 stroke-[2.2]" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                Metallic Coins
                            </h4>
                            <span className="text-[10.5px] font-bold text-slate-500 dark:text-dark-muted">
                                {coinsPieces} coins counted
                            </span>
                        </div>
                    </div>
                    <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                        ₹{coinsTotal.toLocaleString('en-IN')}
                    </span>
                </div>

                {/* Coins List */}
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                        {COIN_DENOMS.map(item => {
                            const count = denominations.coins[item.value] || 0;
                            const rowTotal = item.num * count;
                            const isCounted = count > 0;
                            const key = `coins-${item.value}`;

                            return (
                                <div
                                    key={item.value}
                                    className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl transition-all duration-150 border ${
                                        isCounted
                                            ? 'bg-amber-500/5 dark:bg-amber-500/10 border-amber-500/40 border-l-4 border-l-amber-500 shadow-2xs'
                                            : 'bg-slate-50/70 dark:bg-dark-bg/40 border-slate-200/70 dark:border-dark-border hover:bg-slate-100/70 dark:hover:bg-dark-hover/50'
                                    }`}
                                >
                                    {/* Left: Denomination Value Badge */}
                                    <div className="w-14 sm:w-16 shrink-0">
                                        <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                                            {item.label}
                                        </span>
                                    </div>

                                    {/* Right: Tightly-Bound Calculation Unit */}
                                    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                                        {/* Multiply Symbol */}
                                        <span className="text-slate-400 font-bold text-xs select-none">
                                            &times;
                                        </span>

                                        {/* Stepper & Direct Typing Input */}
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                tabIndex={-1}
                                                disabled={disabled || count <= 0}
                                                onClick={() => onUpdateCoin(item.value, count - 1)}
                                                className="w-7 h-7 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-xs flex items-center justify-center disabled:opacity-20 transition-colors shadow-2xs"
                                                title="Decrease 1"
                                            >
                                                -
                                            </button>
                                            <input
                                                ref={el => {
                                                    if (inputRefs) inputRefs.current[key] = el;
                                                }}
                                                type="number"
                                                min="0"
                                                disabled={disabled}
                                                value={count === 0 ? '' : count}
                                                onChange={e =>
                                                    onUpdateCoin(
                                                        item.value,
                                                        Math.max(0, parseInt(e.target.value, 10) || 0)
                                                    )
                                                }
                                                onFocus={e => e.target.select()}
                                                onKeyDown={e => {
                                                    if (onKeyDown) onKeyDown(e, key, false, item.value);
                                                }}
                                                placeholder="0"
                                                className="w-14 h-8 text-center text-sm font-black bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                                            />
                                            <button
                                                type="button"
                                                tabIndex={-1}
                                                disabled={disabled}
                                                onClick={() => onUpdateCoin(item.value, count + 1)}
                                                className="w-7 h-7 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-hover font-black text-xs flex items-center justify-center transition-colors shadow-2xs"
                                                title="Increase 1"
                                            >
                                                +
                                            </button>
                                            {showQuickSteps && (
                                                <button
                                                    type="button"
                                                    tabIndex={-1}
                                                    disabled={disabled}
                                                    onClick={() => onUpdateCoin(item.value, count + 5)}
                                                    className="px-2 py-1 rounded-md text-[10.5px] font-black bg-slate-200/80 dark:bg-dark-hover hover:bg-amber-100 hover:text-amber-800 dark:hover:bg-amber-950/60 dark:hover:text-amber-300 text-slate-700 dark:text-zinc-300 transition-colors shadow-2xs"
                                                    title="Add 5 coins"
                                                >
                                                    +5
                                                </button>
                                            )}
                                        </div>

                                        {/* Equals Symbol */}
                                        <span className="text-slate-400 font-bold text-xs select-none">
                                            =
                                        </span>

                                        {/* Row Subtotal */}
                                        <div className="w-16 sm:w-20 text-right shrink-0">
                                            <span
                                                className={`text-sm font-black whitespace-nowrap inline-flex items-center gap-1 ${
                                                    isCounted
                                                        ? 'text-slate-900 dark:text-white'
                                                        : 'text-slate-400 dark:text-zinc-500'
                                                }`}
                                            >
                                                {isCounted && (
                                                    <Check className="w-3.5 h-3.5 text-amber-500 stroke-[3]" />
                                                )}
                                                ₹{rowTotal.toLocaleString('en-IN')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Equal-Height Balanced Tray Card (Coins has 5 items vs 6 notes) */}
                    <div className="mt-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-dark-bg/30 border border-dashed border-slate-200 dark:border-dark-border/80 flex items-center justify-between text-xs text-slate-500 dark:text-dark-muted font-medium">
                        <span className="text-[11px] font-bold">Loose Coin Tray</span>
                        <span className="text-[11px] font-black text-amber-600 dark:text-amber-400">
                            {coinsPieces} pcs &middot; ₹{coinsTotal.toLocaleString('en-IN')}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};
