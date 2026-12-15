import React, { useState } from 'react';
import { Icons } from '../../components/Icons';
import {
    formatInr,
    GRINDER_NET_OPTIONS,
    QUOTATION_GST_RATES,
    QuotationGstRate,
    QuotationLineItem,
} from './quotation.types';

interface QuotationLineItemRowProps {
    item: QuotationLineItem;
    index: number;
    onUpdate: (index: number, patch: Partial<QuotationLineItem>) => void;
    onRemove: (index: number) => void;
}

const buildCompactSpecLine = (item: QuotationLineItem): string => {
    const parts: string[] = [];
    if (item.motor_need?.trim()) parts.push(`Motor: ${item.motor_need.trim()}`);
    if (item.capacity_cattle?.trim()) parts.push(`Cattle: ${item.capacity_cattle.trim()}`);
    if (item.capacity_poultry?.trim()) parts.push(`Poultry: ${item.capacity_poultry.trim()}`);
    if (item.grinder_nets_included?.trim()) {
        parts.push(`Nets: ${item.grinder_nets_included.trim()}`);
    }
    if (item.description?.trim()) parts.push(item.description.trim());
    return parts.join(' · ');
};

/**
 * Clean 2-row Quote Line Item card with progressive disclosure:
 * pricing, GST, and name stay visible; technical specs & description open on demand.
 */
export const QuotationLineItemRow: React.FC<QuotationLineItemRowProps> = ({
    item,
    index,
    onUpdate,
    onRemove,
}) => {
    const [specsOpen, setSpecsOpen] = useState<boolean>(() => !item.catalog_item_id);

    const lineCost = (Number(item.qty) || 1) * (Number(item.unit_price) || 0);
    const lineTotalInclGst = lineCost * (1 + item.gst_rate / 100);
    const summaryText = buildCompactSpecLine(item);
    const isMachine = item.item_type === 'machine';

    return (
        <div className="p-3 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg space-y-2.5">
            {/* Row 1: Type badge, Item Name, Model Number, Remove */}
            <div className="flex items-center gap-2">
                <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border shrink-0 ${
                        isMachine
                            ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                    }`}
                >
                    {isMachine ? 'Machine' : 'Accessory'}
                </span>

                <input
                    type="text"
                    value={item.name}
                    onChange={e => onUpdate(index, { name: e.target.value })}
                    placeholder="Item name *"
                    aria-label="Line item name"
                    className="min-w-0 flex-1 h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                />

                <input
                    type="text"
                    value={item.model_number}
                    onChange={e => onUpdate(index, { model_number: e.target.value })}
                    placeholder="Model No."
                    aria-label="Model number"
                    className="w-24 sm:w-32 h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-primary shrink-0"
                />

                <button
                    type="button"
                    onClick={() => onRemove(index)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                    title="Remove line item"
                    aria-label="Remove line item"
                >
                    <Icons.X className="w-4 h-4" />
                </button>
            </div>

            {/* Row 2: Qty Stepper, Unit Cost, GST 5%/18%, Line Total */}
            <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card">
                    <button
                        type="button"
                        onClick={() =>
                            onUpdate(index, {
                                qty: Math.max(1, (Number(item.qty) || 1) - 1),
                            })
                        }
                        aria-label="Decrease quantity"
                        className="w-7 h-full flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold hover:text-slate-900 dark:hover:text-white"
                    >
                        -
                    </button>
                    <input
                        type="number"
                        min="1"
                        aria-label="Quantity"
                        value={item.qty}
                        onChange={e =>
                            onUpdate(index, {
                                qty: Math.max(1, Number(e.target.value) || 1),
                            })
                        }
                        className="w-10 text-center text-xs font-extrabold tabular-nums bg-transparent text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={() =>
                            onUpdate(index, { qty: (Number(item.qty) || 1) + 1 })
                        }
                        aria-label="Increase quantity"
                        className="w-7 h-full flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold hover:text-slate-900 dark:hover:text-white"
                    >
                        +
                    </button>
                </div>

                <div className="flex items-center h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-2">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-dark-muted mr-1">
                        ₹
                    </span>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label="Unit price"
                        value={item.unit_price}
                        onChange={e =>
                            onUpdate(index, {
                                unit_price: Math.max(0, Number(e.target.value) || 0),
                            })
                        }
                        className="w-24 bg-transparent text-xs font-extrabold text-right tabular-nums text-slate-900 dark:text-white focus:outline-none"
                    />
                </div>

                <div className="inline-flex h-8 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border p-0.5">
                    {QUOTATION_GST_RATES.map((rate: QuotationGstRate) => (
                        <button
                            key={rate}
                            type="button"
                            onClick={() => onUpdate(index, { gst_rate: rate })}
                            className={`px-2 rounded-md text-[11px] font-bold transition-all ${
                                item.gst_rate === rate
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            {rate}%
                        </button>
                    ))}
                </div>

                <div className="ml-auto text-right">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                        ₹{formatInr(lineTotalInclGst)}
                    </span>
                </div>
            </div>

            {/* Row 3: Progressive Disclosure Spec Summary + Edit Toggle */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-slate-200 dark:border-dark-border">
                <p className="text-[11.5px] text-slate-500 dark:text-dark-muted truncate">
                    {summaryText || 'No technical specs or description added'}
                </p>
                <button
                    type="button"
                    onClick={() => setSpecsOpen(prev => !prev)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-[11px] font-bold text-primary dark:text-blue-400 hover:border-primary shrink-0 transition-colors"
                >
                    {specsOpen ? 'Hide specs ▴' : 'Edit specs ▾'}
                </button>
            </div>

            {/* Collapsible Detailed Specs */}
            {specsOpen && (
                <div className="pt-2 space-y-2 border-t border-slate-200/70 dark:border-dark-border">
                    {isMachine && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                    Motor Need
                                </label>
                                <input
                                    type="text"
                                    value={item.motor_need || ''}
                                    onChange={e => onUpdate(index, { motor_need: e.target.value })}
                                    placeholder="e.g., 20 HP"
                                    className="w-full h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                    Cattle Feed Capacity
                                </label>
                                <input
                                    type="text"
                                    value={item.capacity_cattle || ''}
                                    onChange={e =>
                                        onUpdate(index, { capacity_cattle: e.target.value })
                                    }
                                    placeholder="e.g., 500 kg/hr"
                                    className="w-full h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                    Poultry Feed Capacity
                                </label>
                                <input
                                    type="text"
                                    value={item.capacity_poultry || ''}
                                    onChange={e =>
                                        onUpdate(index, { capacity_poultry: e.target.value })
                                    }
                                    placeholder="e.g., 800 kg/hr"
                                    className="w-full h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                    Grinder Nets
                                </label>
                                <select
                                    value={
                                        GRINDER_NET_OPTIONS.includes(item.grinder_nets_included || '')
                                            ? item.grinder_nets_included
                                            : item.grinder_nets_included
                                            ? '__custom__'
                                            : ''
                                    }
                                    onChange={e => {
                                        const val = e.target.value;
                                        if (val !== '__custom__') {
                                            onUpdate(index, { grinder_nets_included: val });
                                        }
                                    }}
                                    aria-label="Grinder Net Included"
                                    className="w-full h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                                >
                                    <option value="">None</option>
                                    {GRINDER_NET_OPTIONS.map(opt => (
                                        <option key={opt} value={opt}>
                                            {opt}
                                        </option>
                                    ))}
                                    {item.grinder_nets_included &&
                                        !GRINDER_NET_OPTIONS.includes(item.grinder_nets_included) && (
                                            <option value="__custom__">
                                                {item.grinder_nets_included}
                                            </option>
                                        )}
                                </select>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                            Description &amp; Specifications
                        </label>
                        <input
                            type="text"
                            value={item.description}
                            onChange={e => onUpdate(index, { description: e.target.value })}
                            placeholder="Additional notes, dimensions, material grade..."
                            className="w-full h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
