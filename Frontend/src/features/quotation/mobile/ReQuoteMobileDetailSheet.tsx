import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../../components/Icons';
import {
    filterNonDuplicateDescription,
    formatInr,
    getCatalogItemImages,
    QuotationCatalogItem,
} from '../quotation.types';

interface ReQuoteMobileDetailSheetProps {
    item: QuotationCatalogItem | null;
    qtyInQuote: number;
    onClose: () => void;
    onAdd: (item: QuotationCatalogItem) => void;
    onAdjustQty: (catalogItemId: string, delta: number) => void;
}

/**
 * Mobile product detail bottom sheet displaying a full-bleed swipeable gallery
 * alongside full machine specifications (Motor, Cattle, Poultry, Nets) and add/qty controls.
 */
export const ReQuoteMobileDetailSheet: React.FC<ReQuoteMobileDetailSheetProps> = ({
    item,
    qtyInQuote,
    onClose,
    onAdd,
    onAdjustQty,
}) => {
    const [photoIndex, setPhotoIndex] = useState(0);
    const galleryRef = useRef<HTMLDivElement>(null);

    const images = useMemo(() => (item ? getCatalogItemImages(item) : []), [item]);

    useEffect(() => {
        setPhotoIndex(0);
        if (galleryRef.current) {
            galleryRef.current.scrollTo({ left: 0 });
        }
    }, [item?._id]);

    useEffect(() => {
        if (!item) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [item, onClose]);

    if (!item) return null;

    const modelTitle = (item.model_number || '').trim() || item.name;
    const showDistinctName =
        Boolean((item.model_number || '').trim()) &&
        item.model_number.trim().toLowerCase() !== item.name.trim().toLowerCase();
    const subtitleParts = [showDistinctName ? item.name : '', item.machine_category || 'General']
        .filter(Boolean)
        .join(' · ');
    const description = filterNonDuplicateDescription(item.description);
    const isMachine = item.item_type === 'machine';

    const handleGalleryScroll = () => {
        const el = galleryRef.current;
        if (!el || el.clientWidth <= 0) return;
        const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
        if (nextIdx !== photoIndex && nextIdx >= 0 && nextIdx < images.length) {
            setPhotoIndex(nextIdx);
        }
    };

    const jumpToPhoto = (idx: number) => {
        const el = galleryRef.current;
        if (!el) return;
        el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
        setPhotoIndex(idx);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={`${modelTitle} details`}
        >
            <section
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text rounded-t-3xl border-t border-slate-200/80 dark:border-dark-border max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
            >
                {/* Swipeable Multi-Photo Gallery */}
                <div className="relative bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to border-b border-slate-200/80 dark:border-dark-border shrink-0">
                    <div
                        aria-hidden="true"
                        className="absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-9 h-1 rounded-full bg-slate-900/25 dark:bg-white/30"
                    />

                    {images.length > 0 && (
                        <span className="absolute top-4 left-4 z-10 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold tabular-nums">
                            {photoIndex + 1} / {images.length}
                        </span>
                    )}

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close details"
                        className="absolute top-4 right-4 z-10 w-9 h-9 rounded-xl border border-slate-200/80 dark:border-dark-border bg-white/95 dark:bg-dark-card/95 text-slate-700 dark:text-slate-100 flex items-center justify-center shadow-xs"
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>

                    {images.length > 0 ? (
                        <div
                            ref={galleryRef}
                            onScroll={handleGalleryScroll}
                            className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar scroll-smooth"
                        >
                            {images.map((src, idx) => (
                                <div
                                    key={`${idx}-${src.slice(0, 24)}`}
                                    className="w-full shrink-0 snap-center h-64 overflow-hidden bg-white dark:bg-dark-bg"
                                >
                                    <img
                                        src={src}
                                        alt={`${modelTitle} view ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-56 flex items-center justify-center text-primary/60 dark:text-blue-400/60">
                            {isMachine ? (
                                <Icons.Grinder className="w-16 h-16" />
                            ) : (
                                <Icons.Tools className="w-14 h-14" />
                            )}
                        </div>
                    )}

                    {images.length > 1 && (
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/60">
                            {images.map((_, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => jumpToPhoto(idx)}
                                    aria-label={`View photo ${idx + 1}`}
                                    className={`h-1.5 rounded-full transition-all ${
                                        photoIndex === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Details Content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                                {modelTitle}
                            </h2>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-0.5">
                                {subtitleParts}
                            </p>
                        </div>
                        <div className="text-right shrink-0">
                            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white leading-snug">
                                ₹{formatInr(item.unit_price)}
                            </div>
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-400 text-[11px] font-semibold">
                                +{item.gst_rate}% GST
                            </span>
                        </div>
                    </div>

                    {description && (
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {description}
                        </p>
                    )}

                    {isMachine && (
                        <div className="rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border px-4 divide-y divide-slate-200/70 dark:divide-dark-border">
                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                                    <Icons.ElectricMotor className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" />
                                    Motor need
                                </span>
                                <strong className="font-semibold text-slate-900 dark:text-white tabular-nums text-right">
                                    {item.motor_need?.trim() || 'Not specified'}
                                </strong>
                            </div>
                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                                    <Icons.Cow className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" />
                                    Cattle capacity
                                </span>
                                <strong className="font-semibold text-slate-900 dark:text-white tabular-nums text-right">
                                    {item.capacity_cattle?.trim() || '-'}
                                </strong>
                            </div>
                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                                    <Icons.Chicken className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" />
                                    Poultry capacity
                                </span>
                                <strong className="font-semibold text-slate-900 dark:text-white tabular-nums text-right">
                                    {item.capacity_poultry?.trim() || '-'}
                                </strong>
                            </div>
                            {item.grinder_nets_included?.trim() && (
                                <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                    <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                                        <Icons.Grinder className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" />
                                        Grinder nets
                                    </span>
                                    <strong className="font-semibold text-slate-900 dark:text-white text-right">
                                        {item.grinder_nets_included.trim()}
                                    </strong>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Pinned Footer CTA */}
                <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card">
                    {qtyInQuote > 0 ? (
                        <div className="h-11 w-full rounded-xl bg-primary text-white flex items-center overflow-hidden">
                            <button
                                type="button"
                                onClick={() => onAdjustQty(item._id, -1)}
                                aria-label={`Decrease quantity for ${modelTitle}`}
                                className="w-14 h-full flex items-center justify-center text-lg font-bold hover:bg-white/15 active:bg-white/20 transition-colors"
                            >
                                −
                            </button>
                            <span className="flex-1 text-center text-base font-bold tabular-nums">
                                {qtyInQuote}
                            </span>
                            <button
                                type="button"
                                onClick={() => onAdjustQty(item._id, 1)}
                                aria-label={`Increase quantity for ${modelTitle}`}
                                className="w-14 h-full flex items-center justify-center text-lg font-bold hover:bg-white/15 active:bg-white/20 transition-colors"
                            >
                                +
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onAdd(item)}
                            className="h-11 w-full rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
                        >
                            <Icons.Plus className="w-4 h-4" />
                            <span>Add</span>
                        </button>
                    )}
                </div>
            </section>
        </div>
    );
};
