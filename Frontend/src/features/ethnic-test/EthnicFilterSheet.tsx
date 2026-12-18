import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ETHNIC_COLORS } from './ethnicCatalog.data';
import type { EthnicColorId, EthnicSortOrder } from './ethnicCatalog.types';

interface EthnicFilterSheetProps {
    open: boolean;
    sort: EthnicSortOrder;
    color: EthnicColorId;
    onSelectSort: (sort: EthnicSortOrder) => void;
    onSelectColor: (color: EthnicColorId) => void;
    onApply: () => void;
    onClose: () => void;
}

const SORT_OPTIONS: Array<{ id: EthnicSortOrder; label: string }> = [
    { id: 'featured', label: 'Featured' },
    { id: 'price_asc', label: 'Price: Low to High' },
    { id: 'price_desc', label: 'Price: High to Low' },
];

/** Accessible bottom sheet / dialog for sorting and color filtering. */
export const EthnicFilterSheet: React.FC<EthnicFilterSheetProps> = ({
    open,
    sort,
    color,
    onSelectSort,
    onSelectColor,
    onApply,
    onClose,
}) => {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center md:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ethnic-filter-title"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md rounded-t-3xl md:rounded-3xl p-5 sm:p-6 border shadow-2xl space-y-5"
                style={{
                    backgroundColor: 'var(--md-surface)',
                    borderColor: 'var(--md-border)',
                    color: 'var(--md-ink)',
                }}
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-3">
                    <h2 id="ethnic-filter-title" className="text-lg font-extrabold">
                        Filter &amp; Sort Collection
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close filters"
                        className="w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E24]"
                        style={{
                            backgroundColor: 'var(--md-surface-soft)',
                            borderColor: 'var(--md-border)',
                            color: 'var(--md-ink)',
                        }}
                    >
                        <X size={18} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                </div>

                <div>
                    <p
                        className="text-xs font-extrabold uppercase tracking-wider mb-2"
                        style={{ color: 'var(--md-muted)' }}
                    >
                        Sort By
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {SORT_OPTIONS.map(option => {
                            const selected = sort === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => onSelectSort(option.id)}
                                    aria-pressed={selected}
                                    className="min-h-11 px-4 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                                    style={{
                                        backgroundColor: selected
                                            ? 'var(--md-crimson)'
                                            : 'var(--md-surface-soft)',
                                        borderColor: selected
                                            ? 'var(--md-crimson)'
                                            : 'var(--md-border)',
                                        color: selected
                                            ? 'var(--md-on-crimson)'
                                            : 'var(--md-ink)',
                                    }}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <p
                        className="text-xs font-extrabold uppercase tracking-wider mb-2"
                        style={{ color: 'var(--md-muted)' }}
                    >
                        Filter Color
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {ETHNIC_COLORS.map(option => {
                            const selected = color === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => onSelectColor(option.id)}
                                    aria-pressed={selected}
                                    className="min-h-11 px-4 rounded-full border text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                                    style={{
                                        backgroundColor: selected
                                            ? 'var(--md-crimson)'
                                            : 'var(--md-surface-soft)',
                                        borderColor: selected
                                            ? 'var(--md-crimson)'
                                            : 'var(--md-border)',
                                        color: selected
                                            ? 'var(--md-on-crimson)'
                                            : 'var(--md-ink)',
                                    }}
                                >
                                    {option.hex && (
                                        <span
                                            className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                            style={{ backgroundColor: option.hex }}
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span>{option.id}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onApply}
                    className="w-full min-h-12 rounded-full text-sm font-extrabold shadow-md cursor-pointer transition-opacity hover:opacity-95"
                    style={{
                        backgroundColor: 'var(--md-crimson)',
                        color: 'var(--md-on-crimson)',
                    }}
                >
                    Show Matching Outfits
                </button>
            </div>
        </div>
    );
};
