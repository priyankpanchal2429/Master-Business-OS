import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { FloorOrderCreateInput, formatModelAndSize, normalizeVendorName } from './floorOrder.service';

export interface CartEntry extends FloorOrderCreateInput {
    localKey: string;
}

interface QuickOrderCartListProps {
    cart: CartEntry[];
    totalCartQty: number;
    submitting: boolean;
    vendorOptions?: string[];
    onUpdateQty: (localKey: string, nextQty: number) => void;
    onUpdateVendor: (localKey: string, vendorName: string) => void;
    onClearCart?: () => void;
    onSubmit: () => void;
    compact?: boolean;
}

const CUSTOM_VENDOR_SENTINEL = '__CUSTOM_VENDOR__';

export const QuickOrderCartList: React.FC<QuickOrderCartListProps> = ({
    cart,
    totalCartQty,
    submitting,
    vendorOptions = [],
    onUpdateQty,
    onUpdateVendor,
    onClearCart,
    onSubmit,
    compact = false
}) => {
    const [editingVendorKey, setEditingVendorKey] = useState<string | null>(null);
    const [typingVendorKey, setTypingVendorKey] = useState<string | null>(null);

    const vendorGroups = useMemo(() => {
        const map = new Map<string, CartEntry[]>();
        for (const item of cart) {
            const vendor = normalizeVendorName(item.vendor_name);
            const list = map.get(vendor);
            if (list) {
                list.push(item);
            } else {
                map.set(vendor, [item]);
            }
        }
        return Array.from(map.entries())
            .map(([vendorName, items]) => ({
                vendorName,
                items,
                groupQty: items.reduce((s, i) => s + (Number(i.quantity) || 0), 0)
            }))
            .sort((a, b) => {
                if (a.vendorName === 'Unassigned Vendor') return 1;
                if (b.vendorName === 'Unassigned Vendor') return -1;
                return a.vendorName.localeCompare(b.vendorName);
            });
    }, [cart]);

    if (cart.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50/50 dark:bg-dark-bg/30">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                    <Icons.Inventory className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-dark-text">
                    Order list is empty
                </p>
                <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 max-w-[240px]">
                    Tap any product card to add it here. Quantities group automatically by vendor.
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            {!compact && (
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-dark-text">
                            Draft Order ({cart.length} {cart.length === 1 ? 'item' : 'items'})
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-dark-muted">
                            {vendorGroups.length} {vendorGroups.length === 1 ? 'supplier' : 'suppliers'} · {totalCartQty} total qty
                        </p>
                    </div>
                    {onClearCart && (
                        <button
                            type="button"
                            onClick={onClearCart}
                            className="text-xs font-bold text-slate-400 hover:text-red-500 px-2 py-1 rounded-lg transition-colors"
                        >
                            Clear all
                        </button>
                    )}
                </div>
            )}

            <div className={`space-y-3 ${compact ? 'max-h-[45dvh] overflow-y-auto pr-0.5' : ''}`}>
                {vendorGroups.map(group => (
                    <div
                        key={group.vendorName}
                        className="rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg/40 overflow-hidden"
                    >
                        <div className="px-3 py-2 bg-slate-100/80 dark:bg-dark-hover/70 border-b border-slate-200/80 dark:border-dark-border flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">
                                {group.vendorName}
                            </span>
                            <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
                                {group.items.length} · Qty {group.groupQty}
                            </span>
                        </div>

                        <div className="divide-y divide-slate-200/70 dark:divide-dark-border/60 bg-white dark:bg-dark-card">
                            {group.items.map(entry => {
                                const spec = formatModelAndSize(entry);
                                const isEditingVendor = editingVendorKey === entry.localKey;

                                return (
                                    <div key={entry.localKey} className="p-2.5 space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <div className="text-xs font-bold text-slate-900 dark:text-dark-text leading-snug">
                                                    {entry.item_name}
                                                </div>
                                                {(spec !== '-' || entry.notes) && (
                                                    <div className="text-[11px] text-slate-500 dark:text-dark-muted truncate mt-0.5">
                                                        {[spec !== '-' ? spec : '', entry.notes || '']
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setTypingVendorKey(null);
                                                        setEditingVendorKey(prev =>
                                                            prev === entry.localKey ? null : entry.localKey
                                                        );
                                                    }}
                                                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 flex items-center justify-center transition-colors"
                                                    title="Change vendor"
                                                    aria-label="Change vendor"
                                                >
                                                    <Icons.Edit className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onUpdateQty(entry.localKey, 0)}
                                                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center transition-colors"
                                                    title="Remove item"
                                                    aria-label="Remove item"
                                                >
                                                    <Icons.Trash className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        {isEditingVendor && (
                                            <div className="flex items-center gap-1.5">
                                                {vendorOptions.length > 0 && typingVendorKey !== entry.localKey ? (
                                                    <select
                                                        value={
                                                            vendorOptions.some(
                                                                v => v.toLowerCase() === (entry.vendor_name || '').trim().toLowerCase()
                                                            )
                                                                ? vendorOptions.find(
                                                                      v => v.toLowerCase() === (entry.vendor_name || '').trim().toLowerCase()
                                                                  ) || ''
                                                                : ''
                                                        }
                                                        onChange={e => {
                                                            const nextVal = e.target.value;
                                                            if (nextVal === CUSTOM_VENDOR_SENTINEL) {
                                                                setTypingVendorKey(entry.localKey);
                                                                onUpdateVendor(entry.localKey, '');
                                                            } else {
                                                                onUpdateVendor(entry.localKey, nextVal);
                                                            }
                                                        }}
                                                        aria-label="Select vendor from list"
                                                        className="flex-1 h-9 sm:h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-blue-400 text-slate-900 dark:text-dark-text text-base sm:text-xs font-semibold focus:outline-none"
                                                    >
                                                        <option value="">Unassigned Vendor</option>
                                                        {vendorOptions.map(v => (
                                                            <option key={v} value={v}>
                                                                {v}
                                                            </option>
                                                        ))}
                                                        <option value={CUSTOM_VENDOR_SENTINEL}>+ Type new vendor...</option>
                                                    </select>
                                                ) : (
                                                    <input
                                                        type="text"
                                                        autoFocus
                                                        value={
                                                            entry.vendor_name === 'Unassigned Vendor'
                                                                ? ''
                                                                : entry.vendor_name || ''
                                                        }
                                                        onChange={e => onUpdateVendor(entry.localKey, e.target.value)}
                                                        onKeyDown={e => {
                                                            if (e.key === 'Enter') {
                                                                setEditingVendorKey(null);
                                                                setTypingVendorKey(null);
                                                            }
                                                        }}
                                                        placeholder="Supplier / Vendor Name"
                                                        className="flex-1 h-9 sm:h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-blue-400 text-slate-900 dark:text-dark-text text-base sm:text-xs font-semibold focus:outline-none"
                                                    />
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingVendorKey(null);
                                                        setTypingVendorKey(null);
                                                    }}
                                                    className="h-8 px-2.5 rounded-lg bg-blue-600 text-white text-xs font-bold shrink-0"
                                                >
                                                    Done
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex items-center justify-end pt-0.5">
                                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-dark-bg rounded-lg p-0.5 border border-slate-200 dark:border-dark-border">
                                                <button
                                                    type="button"
                                                    onClick={() => onUpdateQty(entry.localKey, entry.quantity - 1)}
                                                    className="w-7 h-7 rounded-md bg-white dark:bg-dark-card text-slate-800 dark:text-dark-text font-black text-sm flex items-center justify-center shadow-2xs active:scale-95"
                                                    aria-label="Decrease quantity"
                                                >
                                                    −
                                                </button>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={entry.quantity}
                                                    onChange={e =>
                                                        onUpdateQty(
                                                            entry.localKey,
                                                            Math.max(1, parseInt(e.target.value, 10) || 1)
                                                        )
                                                    }
                                                    className="w-11 text-center text-base sm:text-xs font-black text-slate-900 dark:text-dark-text bg-transparent focus:outline-none appearance-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => onUpdateQty(entry.localKey, entry.quantity + 1)}
                                                    className="w-7 h-7 rounded-md bg-white dark:bg-dark-card text-slate-800 dark:text-dark-text font-black text-sm flex items-center justify-center shadow-2xs active:scale-95"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            {!compact && (
                <button
                    type="button"
                    disabled={submitting}
                    onClick={onSubmit}
                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all mt-1"
                >
                    <Icons.Check className="w-4 h-4" />
                    <span>
                        {submitting
                            ? 'Sending to Office...'
                            : `Send to Office (${cart.length} · ${totalCartQty} qty)`}
                    </span>
                </button>
            )}
        </div>
    );
};
