import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { IBOMPart, IInventoryPartRef } from './types';

interface BOMRowProps {
    partEntry: IBOMPart;
    index: number;
    item: IInventoryPartRef;
    onUpdatePart: (
        partId: string,
        field: 'quantity_required' | 'manual_size',
        value: string | number
    ) => void;
    onRemovePart: (partId: string) => void;
    onPreviewImage: (imageUrl: string) => void;
    variant: 'table' | 'card';
}

export const BOMRow: React.FC<BOMRowProps> = ({
    partEntry,
    index,
    item,
    onUpdatePart,
    onRemovePart,
    onPreviewImage,
    variant,
}) => {
    const [qtyInput, setQtyInput] = useState<string>(String(partEntry.quantity_required));
    const [manualSize, setManualSize] = useState<string>(partEntry.manual_size || '');

    useEffect(() => {
        setQtyInput(String(partEntry.quantity_required));
        setManualSize(partEntry.manual_size || '');
    }, [partEntry.quantity_required, partEntry.manual_size]);

    const commitSize = () => {
        if (manualSize !== (partEntry.manual_size || '')) {
            onUpdatePart(item._id, 'manual_size', manualSize);
        }
    };

    const commitQty = (rawValue: string) => {
        const parsed = parseInt(rawValue, 10);
        if (!Number.isNaN(parsed) && parsed > 0) {
            if (parsed !== partEntry.quantity_required) {
                onUpdatePart(item._id, 'quantity_required', parsed);
            }
        } else {
            setQtyInput(String(partEntry.quantity_required));
        }
    };

    const stepQty = (delta: number) => {
        const current = Math.max(1, Number(partEntry.quantity_required) || 1);
        const next = Math.max(1, current + delta);
        if (next !== current) {
            setQtyInput(String(next));
            onUpdatePart(item._id, 'quantity_required', next);
        }
    };

    const thumbnail = item.image_url ? (
        <button
            type="button"
            onClick={() => item.image_url && onPreviewImage(item.image_url)}
            className="w-10 h-10 rounded-xl bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border overflow-hidden shrink-0 flex items-center justify-center p-1 hover:border-[#1C47C5] dark:hover:border-[#4f77f5] transition-colors cursor-zoom-in"
            title="Preview part image"
        >
            <img src={item.image_url} alt={item.name} className="max-w-full max-h-full object-contain" />
        </button>
    ) : (
        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border flex items-center justify-center shrink-0 text-slate-400 dark:text-dark-muted">
            <Icons.Inventory className="w-5 h-5" />
        </div>
    );

    const sizeInputCls =
        'w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200/90 dark:border-dark-border text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5] dark:focus:border-[#4f77f5] transition-all';

    const qtyControl = (
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg overflow-hidden shrink-0">
            <button
                type="button"
                onClick={() => stepQty(-1)}
                aria-label={`Decrease quantity for ${item.name}`}
                className="w-8 h-9 flex items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors disabled:opacity-40"
                disabled={partEntry.quantity_required <= 1}
            >
                −
            </button>
            <input
                type="number"
                min="1"
                step="1"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                onBlur={() => commitQty(qtyInput)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        commitQty(qtyInput);
                        (e.target as HTMLInputElement).blur();
                    }
                }}
                aria-label={`Quantity for ${item.name}`}
                className="w-11 h-9 bg-transparent text-center text-xs font-extrabold tabular-nums text-slate-900 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
                type="button"
                onClick={() => stepQty(1)}
                aria-label={`Increase quantity for ${item.name}`}
                className="w-8 h-9 flex items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
            >
                +
            </button>
        </div>
    );

    const stockLabel =
        typeof item.current_stock === 'number'
            ? `${item.current_stock}${item.unit ? ` ${item.unit}` : ''} stock`
            : null;

    if (variant === 'card') {
        return (
            <div className="rounded-xl bg-slate-50/90 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {thumbnail}
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-dark-hover text-slate-600 dark:text-slate-300">
                                    #{index + 1}
                                </span>
                                {item.sku && (
                                    <span className="text-[11px] font-mono text-slate-500 dark:text-dark-muted truncate">
                                        {item.sku}
                                    </span>
                                )}
                                {stockLabel && (
                                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        · {stockLabel}
                                    </span>
                                )}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 leading-snug break-words">
                                {item.name}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onRemovePart(item._id)}
                        aria-label={`Remove ${item.name} from BOM`}
                        title="Remove from BOM"
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-500/40 flex items-center justify-center shrink-0 transition-colors"
                    >
                        <Icons.Trash className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={manualSize}
                        onChange={(e) => setManualSize(e.target.value)}
                        onBlur={commitSize}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                commitSize();
                                (e.target as HTMLInputElement).blur();
                            }
                        }}
                        placeholder="Size / Spec..."
                        aria-label={`Size or spec for ${item.name}`}
                        className={sizeInputCls}
                    />
                    {qtyControl}
                </div>
            </div>
        );
    }

    return (
        <tr className="hover:bg-slate-50/80 dark:hover:bg-dark-hover/40 transition-colors group">
            <td className="py-3.5 pl-5 pr-3 text-center">
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted tabular-nums">
                    {index + 1}
                </span>
            </td>
            <td className="py-3.5 px-4">
                <div className="flex items-center gap-3 min-w-0">
                    {thumbnail}
                    <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-[#1C47C5] dark:group-hover:text-blue-400 transition-colors truncate">
                            {item.name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] font-medium text-slate-500 dark:text-dark-muted">
                            {item.sku && <span className="font-mono">{item.sku}</span>}
                            {stockLabel && (
                                <>
                                    {item.sku && <span>·</span>}
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                                        {stockLabel}
                                    </span>
                                </>
                            )}
                            {item.description && (
                                <span className="hidden xl:inline truncate max-w-xs">· {item.description}</span>
                            )}
                        </div>
                    </div>
                </div>
            </td>
            <td className="py-3.5 px-4">
                <input
                    type="text"
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    onBlur={commitSize}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            commitSize();
                            (e.target as HTMLInputElement).blur();
                        }
                    }}
                    placeholder="Enter size / spec..."
                    aria-label={`Size or spec for ${item.name}`}
                    className={sizeInputCls}
                />
            </td>
            <td className="py-3.5 px-4 text-center">{qtyControl}</td>
            <td className="py-3.5 pl-3 pr-5 text-right">
                <button
                    type="button"
                    onClick={() => onRemovePart(item._id)}
                    aria-label={`Remove ${item.name} from BOM`}
                    title="Remove from BOM"
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50 dark:hover:bg-red-500/10 inline-flex items-center justify-center transition-colors"
                >
                    <Icons.Trash className="w-3.5 h-3.5" />
                </button>
            </td>
        </tr>
    );
};
