import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../../components/Icons';
import { Button } from '../../../components/ui/Button';
import {
    filterNonDuplicateDescription,
    formatInr,
    getCatalogItemImages,
    groupQuotationCatalogByCategory,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationLineItem,
    resolveInitialPhoneCategory,
    sortMachineCategoriesForPicker,
    splitCapacityMetric,
    splitMotorSpec,
} from '../quotation.types';
import { ReQuoteMobileDetailSheet } from './ReQuoteMobileDetailSheet';

interface ReQuoteMobileDeckProps {
    machines: QuotationCatalogItem[];
    accessories: QuotationCatalogItem[];
    selectedItems: QuotationLineItem[];
    loadingCatalog: boolean;
    onAddFromCatalog: (item: QuotationCatalogItem) => void;
    onAdjustItemQty: (catalogItemId: string, delta: number) => void;
    onOpenCustomModal: (itemType: QuotationCatalogItemType) => void;
    onGoToCatalog: () => void;
}

interface SwipeDeckProps {
    items: QuotationCatalogItem[];
    title?: string;
    fillViewportHeight?: boolean;
    qtyByCatalogId: Map<string, number>;
    onOpenDetail: (item: QuotationCatalogItem) => void;
    onAddFromCatalog: (item: QuotationCatalogItem) => void;
    onAdjustItemQty: (catalogItemId: string, delta: number) => void;
}

const CategorySwipeDeck: React.FC<SwipeDeckProps> = ({
    items,
    title,
    fillViewportHeight = false,
    qtyByCatalogId,
    onOpenDetail,
    onAddFromCatalog,
    onAdjustItemQty,
}) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    useEffect(() => {
        setActiveIndex(0);
        if (trackRef.current) {
            trackRef.current.scrollTo({ left: 0 });
        }
    }, [items.length, title]);

    const scrollToCard = (idx: number) => {
        const track = trackRef.current;
        if (!track) return;
        const clamped = Math.max(0, Math.min(items.length - 1, idx));
        const target = track.children[clamped] as HTMLElement | undefined;
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
        setActiveIndex(clamped);
    };

    const handleScroll = () => {
        const track = trackRef.current;
        if (!track || track.clientWidth <= 0) return;
        const step = track.clientWidth * 0.82;
        const nextIdx = Math.round(track.scrollLeft / step);
        if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < items.length) {
            setActiveIndex(nextIdx);
        }
    };

    return (
        <div
            className={
                fillViewportHeight
                    ? 'flex-1 min-h-0 flex flex-col'
                    : 'flex flex-col space-y-2'
            }
        >
            {/* Deck Section Title & Navigation Controls */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-3 pb-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    {title || 'Machines'}
                </h2>
                <div className="flex items-center gap-2 shrink-0">
                    {items.length > 1 && (
                        <>
                            <button
                                type="button"
                                disabled={activeIndex === 0}
                                onClick={() => scrollToCard(activeIndex - 1)}
                                aria-label="Previous product"
                                className="w-8 h-8 rounded-[10px] border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card text-slate-800 dark:text-slate-100 flex items-center justify-center disabled:opacity-35 transition-opacity"
                            >
                                <Icons.ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="px-2 py-1 rounded-lg border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                {Math.min(activeIndex + 1, items.length)} / {items.length}
                            </span>
                            <button
                                type="button"
                                disabled={activeIndex >= items.length - 1}
                                onClick={() => scrollToCard(activeIndex + 1)}
                                aria-label="Next product"
                                className="w-8 h-8 rounded-[10px] border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card text-slate-800 dark:text-slate-100 flex items-center justify-center disabled:opacity-35 transition-opacity"
                            >
                                <Icons.ChevronRight className="w-4 h-4" />
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Horizontal Swipe Carousel (82% width cards with next-card peek) */}
            <div
                ref={trackRef}
                onScroll={handleScroll}
                className={
                    fillViewportHeight
                        ? 'flex-1 min-h-0 flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pl-6 pr-9 py-1 hide-scrollbar scroll-smooth'
                        : 'flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pl-6 pr-9 py-1 hide-scrollbar scroll-smooth'
                }
            >
                {items.map(item => {
                    const qtyInQuote = qtyByCatalogId.get(item._id) || 0;
                    const images = getCatalogItemImages(item);
                    const modelTitle = (item.model_number || '').trim() || item.name;
                    const showDistinctModel =
                        Boolean((item.model_number || '').trim()) &&
                        item.model_number.trim().toLowerCase() !== item.name.trim().toLowerCase();
                    const subtitle =
                        (showDistinctModel ? item.name : filterNonDuplicateDescription(item.description)) ||
                        item.machine_category ||
                        'Equipment';

                    const motorSpec = splitMotorSpec(item.motor_need);
                    const cattleCap = splitCapacityMetric(item.capacity_cattle);
                    const poultryCap = splitCapacityMetric(item.capacity_poultry);
                    const isMachine = item.item_type === 'machine';

                    return (
                        <article
                            key={item._id}
                            className={`w-[82%] max-w-[340px] shrink-0 snap-center bg-white dark:bg-dark-card rounded-[20px] overflow-hidden flex flex-col transition-colors shadow-[0_2px_8px_rgba(15,23,42,0.04),0_12px_24px_rgba(15,23,42,0.05)] ${
                                qtyInQuote > 0
                                    ? 'border-[1.5px] border-primary dark:border-blue-500'
                                    : 'border border-slate-200/80 dark:border-dark-border'
                            } ${fillViewportHeight ? 'h-full' : ''}`}
                        >
                            {/* Tappable Image + Body opens Product Detail Sheet */}
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => onOpenDetail(item)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        onOpenDetail(item);
                                    }
                                }}
                                aria-label={`Inspect details for ${modelTitle}`}
                                className="flex-1 min-h-0 flex flex-col cursor-pointer text-left"
                            >
                                {/* Full-bleed Photo Container */}
                                <div
                                    className={`relative w-full overflow-hidden border-b border-slate-200/70 dark:border-dark-border bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to flex items-center justify-center ${
                                        fillViewportHeight ? 'flex-1 min-h-[140px]' : 'h-48 shrink-0'
                                    }`}
                                >
                                    <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-dark-card/95 border border-slate-200/80 dark:border-dark-border text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                        {item.machine_category || 'General'}
                                    </span>

                                    {images.length > 1 && (
                                        <span className="absolute top-3 right-3 z-10 px-2 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold tabular-nums">
                                            1/{images.length}
                                        </span>
                                    )}

                                    {qtyInQuote > 0 && (
                                        <span className="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                                            <Icons.Check className="w-3 h-3" />
                                            <span>{qtyInQuote}</span>
                                        </span>
                                    )}

                                    {images[0] ? (
                                        <img
                                            src={images[0]}
                                            alt={modelTitle}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex items-center justify-center text-primary/45 dark:text-blue-400/50">
                                            {isMachine ? (
                                                <Icons.Grinder className="w-16 h-16" />
                                            ) : (
                                                <Icons.Tools className="w-14 h-14" />
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Card Body */}
                                <div className="shrink-0 px-4 pt-3 pb-3 space-y-2.5">
                                    <div className="space-y-1">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white leading-tight truncate">
                                                {modelTitle}
                                            </h3>
                                            <span className="text-[17px] font-bold text-slate-900 dark:text-white tabular-nums shrink-0 leading-tight">
                                                ₹{formatInr(item.unit_price)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted truncate">
                                                {subtitle}
                                            </p>
                                            <span className="shrink-0 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-400 text-[11px] font-semibold">
                                                +{item.gst_rate}% GST
                                            </span>
                                        </div>
                                    </div>

                                    {isMachine ? (
                                        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border px-2.5 py-2">
                                            <div className="min-w-0">
                                                <dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                                    <Icons.ElectricMotor className="w-3.5 h-3.5 text-primary dark:text-blue-400 shrink-0" />
                                                    <span>Motor</span>
                                                </dt>
                                                <dd className="text-xs font-bold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                                                    {motorSpec.primary}
                                                    {motorSpec.secondary && (
                                                        <small className="block text-[11px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                                            {motorSpec.secondary}
                                                        </small>
                                                    )}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                                    <Icons.Cow className="w-3.5 h-3.5 text-primary dark:text-blue-400 shrink-0" />
                                                    <span>Cattle</span>
                                                </dt>
                                                <dd className="text-xs font-bold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                                                    {cattleCap.numberPart}
                                                    {cattleCap.unitPart && (
                                                        <small className="block text-[11px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                                            {cattleCap.unitPart}
                                                        </small>
                                                    )}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted mb-1">
                                                    <Icons.Chicken className="w-3.5 h-3.5 text-primary dark:text-blue-400 shrink-0" />
                                                    <span>Poultry</span>
                                                </dt>
                                                <dd className="text-xs font-bold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                                                    {poultryCap.numberPart}
                                                    {poultryCap.unitPart && (
                                                        <small className="block text-[11px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                                            {poultryCap.unitPart}
                                                        </small>
                                                    )}
                                                </dd>
                                            </div>
                                        </dl>
                                    ) : (
                                        <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                                            {filterNonDuplicateDescription(item.description) ||
                                                `Category: ${item.machine_category || 'Universal'}`}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Action Button Row (+ Add -> number-only stepper) */}
                            <div className="shrink-0 px-4 pb-3.5">
                                {qtyInQuote > 0 ? (
                                    <div className="h-[42px] w-full rounded-xl bg-primary text-white flex items-center overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, -1)}
                                            aria-label={`Remove one ${modelTitle}`}
                                            className="w-13 h-full flex items-center justify-center text-xl font-semibold hover:bg-white/15 active:bg-white/20 transition-colors"
                                        >
                                            −
                                        </button>
                                        <span className="flex-1 text-center text-base font-bold tabular-nums leading-none">
                                            {qtyInQuote}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, 1)}
                                            aria-label={`Add one more ${modelTitle}`}
                                            className="w-13 h-full flex items-center justify-center text-xl font-semibold hover:bg-white/15 active:bg-white/20 transition-colors"
                                        >
                                            +
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onAddFromCatalog(item)}
                                        aria-label={`Add ${modelTitle} to quote`}
                                        className="h-[42px] w-full rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                                    >
                                        <Icons.Plus className="w-4 h-4" />
                                        <span>Add</span>
                                    </button>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>

            {/* Progress Dots */}
            {items.length > 1 && (
                <div className="shrink-0 flex items-center justify-center gap-2 px-4 pt-1.5 pb-2">
                    {items.map((item, idx) => {
                        const inQuote = (qtyByCatalogId.get(item._id) || 0) > 0;
                        const isActive = idx === activeIndex;
                        return (
                            <button
                                key={item._id}
                                type="button"
                                onClick={() => scrollToCard(idx)}
                                aria-label={`Show ${item.model_number || item.name}`}
                                className={`h-2 rounded-full transition-all ${
                                    isActive
                                        ? 'w-5 bg-primary dark:bg-blue-500'
                                        : inQuote
                                        ? 'w-2 bg-emerald-500'
                                        : 'w-2 bg-slate-400/40 dark:bg-slate-600'
                                }`}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

/**
 * Swipeable 1-card catalog builder deck for RE Quote mobile (/re-quote).
 * Follows strict 4px/8px vertical spacing rhythm so card photo, Motor/Cattle/Poultry specs,
 * and action controls remain visible without clipping.
 */
export const ReQuoteMobileDeck: React.FC<ReQuoteMobileDeckProps> = ({
    machines,
    accessories,
    selectedItems,
    loadingCatalog,
    onAddFromCatalog,
    onAdjustItemQty,
    onOpenCustomModal,
    onGoToCatalog,
}) => {
    const [itemType, setItemType] = useState<'machines' | 'accessories'>('machines');
    const [searchQuery, setSearchQuery] = useState('');
    const [detailItem, setDetailItem] = useState<QuotationCatalogItem | null>(null);

    const categories = useMemo(() => sortMachineCategoriesForPicker(machines), [machines]);
    const [selectedCategory, setSelectedCategory] = useState<string>(() =>
        resolveInitialPhoneCategory(categories)
    );
    const initializedCategoryRef = useRef(false);

    useEffect(() => {
        if (!initializedCategoryRef.current && categories.length > 0) {
            setSelectedCategory(resolveInitialPhoneCategory(categories));
            initializedCategoryRef.current = true;
        }
    }, [categories]);

    const qtyByCatalogId = useMemo(() => {
        const map = new Map<string, number>();
        for (const line of selectedItems) {
            if (!line.catalog_item_id) continue;
            map.set(line.catalog_item_id, (map.get(line.catalog_item_id) || 0) + (Number(line.qty) || 1));
        }
        return map;
    }, [selectedItems]);

    const visibleItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const source = itemType === 'machines' ? machines : accessories;
        return source.filter(item => {
            if (itemType === 'machines' && selectedCategory !== 'ALL' && !q) {
                const cat = (item.machine_category || '').trim().toLowerCase();
                if (cat !== selectedCategory.trim().toLowerCase()) return false;
            }
            if (!q) return true;
            return (
                item.name.toLowerCase().includes(q) ||
                item.model_number.toLowerCase().includes(q) ||
                item.machine_category.toLowerCase().includes(q) ||
                (item.motor_need || '').toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });
    }, [accessories, itemType, machines, searchQuery, selectedCategory]);

    const groupedAllMachines = useMemo(() => {
        if (itemType !== 'machines' || selectedCategory !== 'ALL' || searchQuery.trim()) {
            return [];
        }
        return groupQuotationCatalogByCategory(visibleItems);
    }, [itemType, searchQuery, selectedCategory, visibleItems]);

    if (loadingCatalog) {
        return (
            <div className="flex-1 flex items-center justify-center p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-dark-muted">
                    <Icons.Loader className="w-4 h-4 animate-spin text-primary" />
                    <span>Loading equipment catalog...</span>
                </div>
            </div>
        );
    }

    if (machines.length === 0 && accessories.length === 0) {
        return (
            <div className="p-4">
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-8 text-center space-y-3">
                    <p className="text-sm font-bold text-slate-800 dark:text-white">
                        Your Quotation Catalog is empty
                    </p>
                    <p className="text-xs text-slate-500 dark:text-dark-muted">
                        Add your machines and accessories in Catalog first for instant quoting.
                    </p>
                    <Button size="sm" onClick={onGoToCatalog}>
                        Open Catalog
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 min-h-0 flex flex-col">
            {/* Segmented Toggle: Machines | Accessories */}
            <div className="shrink-0 mx-4 mt-2 p-1 rounded-xl bg-slate-200/75 dark:bg-dark-card border border-slate-200/70 dark:border-dark-border grid grid-cols-2 gap-1">
                <button
                    type="button"
                    onClick={() => setItemType('machines')}
                    className={`h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                        itemType === 'machines'
                            ? 'bg-white dark:bg-dark-bg text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Icons.Grinder
                        className={`w-4 h-4 ${itemType === 'machines' ? 'text-primary dark:text-blue-400' : ''}`}
                    />
                    <span>Machines</span>
                </button>
                <button
                    type="button"
                    onClick={() => setItemType('accessories')}
                    className={`h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                        itemType === 'accessories'
                            ? 'bg-white dark:bg-dark-bg text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Icons.Tools
                        className={`w-4 h-4 ${itemType === 'accessories' ? 'text-primary dark:text-blue-400' : ''}`}
                    />
                    <span>Accessories</span>
                </button>
            </div>

            {/* Category Filter Chips (when Machines has multiple categories) */}
            {itemType === 'machines' && categories.length > 1 && (
                <div className="shrink-0 flex items-center gap-2 px-4 pt-2 overflow-x-auto hide-scrollbar">
                    {categories.map(cat => {
                        const active = selectedCategory === cat;
                        return (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${
                                    active
                                        ? 'bg-primary border-primary text-white'
                                        : 'bg-white dark:bg-dark-card border-slate-200/80 dark:border-dark-border text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                {cat}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => setSelectedCategory('ALL')}
                        className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${
                            selectedCategory === 'ALL'
                                ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900'
                                : 'bg-white dark:bg-dark-card border-slate-200/80 dark:border-dark-border text-slate-600 dark:text-slate-300'
                        }`}
                    >
                        All ({machines.length})
                    </button>
                </div>
            )}

            {/* Search & + Custom Row */}
            <div className="shrink-0 flex items-center gap-2 px-4 pt-2">
                <label className="flex-1 min-w-0 h-9 px-3 rounded-[10px] bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border flex items-center gap-2">
                    <Icons.Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder={
                            itemType === 'machines' ? 'Search model or HP' : 'Search accessories'
                        }
                        className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none"
                    />
                </label>
                <button
                    type="button"
                    onClick={() =>
                        onOpenCustomModal(itemType === 'machines' ? 'machine' : 'accessory')
                    }
                    className="shrink-0 h-9 px-3 rounded-[10px] bg-white dark:bg-dark-card border border-slate-200/90 dark:border-dark-border text-xs font-semibold text-primary dark:text-blue-400 inline-flex items-center gap-1"
                >
                    <Icons.Plus className="w-4 h-4" />
                    <span>Custom</span>
                </button>
            </div>

            {/* Active Deck(s) */}
            {visibleItems.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="w-full max-w-sm bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-6 text-center space-y-2">
                        <p className="text-sm font-bold text-slate-800 dark:text-white">
                            No {itemType} match "{searchQuery || selectedCategory}"
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                if (categories.length > 0) {
                                    setSelectedCategory(resolveInitialPhoneCategory(categories));
                                }
                            }}
                            className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
                        >
                            Reset filter
                        </button>
                    </div>
                </div>
            ) : groupedAllMachines.length > 0 ? (
                <div className="flex-1 min-h-0 overflow-y-auto pb-4 space-y-3">
                    {groupedAllMachines.map((group, idx) => (
                        <CategorySwipeDeck
                            key={group.category}
                            title={`${idx + 1}. ${group.category}`}
                            items={group.items}
                            qtyByCatalogId={qtyByCatalogId}
                            onOpenDetail={setDetailItem}
                            onAddFromCatalog={onAddFromCatalog}
                            onAdjustItemQty={onAdjustItemQty}
                        />
                    ))}
                </div>
            ) : (
                <CategorySwipeDeck
                    fillViewportHeight
                    title={
                        searchQuery.trim()
                            ? `Results (${visibleItems.length})`
                            : itemType === 'accessories'
                            ? 'Accessories'
                            : selectedCategory
                    }
                    items={visibleItems}
                    qtyByCatalogId={qtyByCatalogId}
                    onOpenDetail={setDetailItem}
                    onAddFromCatalog={onAddFromCatalog}
                    onAdjustItemQty={onAdjustItemQty}
                />
            )}

            {/* Tap-for-Details Multi-Photo Swipe Sheet */}
            <ReQuoteMobileDetailSheet
                item={detailItem}
                qtyInQuote={detailItem ? qtyByCatalogId.get(detailItem._id) || 0 : 0}
                onClose={() => setDetailItem(null)}
                onAdd={onAddFromCatalog}
                onAdjustQty={onAdjustItemQty}
            />
        </div>
    );
};
