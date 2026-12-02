import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import {
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationLineItem,
    resolveInitialPhoneCategory,
    sortMachineCategoriesForPicker,
} from './quotation.types';
import { QuotationCatalogCard } from './QuotationCatalogCard';

interface QuotationMobilePickerProps {
    mode: 'machines' | 'accessories';
    machines: QuotationCatalogItem[];
    accessories: QuotationCatalogItem[];
    selectedItems: QuotationLineItem[];
    onAddFromCatalog: (item: QuotationCatalogItem) => void;
    onAdjustItemQty: (catalogItemId: string, delta: number) => void;
    onAddCustomLine: (type: QuotationCatalogItemType) => void;
    onGoToCatalog: () => void;
    onZoomImage: (img: { url: string; title: string }) => void;
}

export const QuotationMobilePicker: React.FC<QuotationMobilePickerProps> = ({
    mode,
    machines,
    accessories,
    selectedItems,
    onAddFromCatalog,
    onAdjustItemQty,
    onAddCustomLine,
    onGoToCatalog,
    onZoomImage,
}) => {
    const categories = useMemo(() => sortMachineCategoriesForPicker(machines), [machines]);
    const [selectedCategory, setSelectedCategory] = useState<string>(() =>
        resolveInitialPhoneCategory(categories)
    );
    const initializedCategoryRef = useRef(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Auto-select "Grinder" category once catalog loads for the first time
    useEffect(() => {
        if (!initializedCategoryRef.current && categories.length > 0) {
            setSelectedCategory(resolveInitialPhoneCategory(categories));
            initializedCategoryRef.current = true;
        }
    }, [categories]);

    const selectedMachineCategories = useMemo(() => {
        const set = new Set<string>();
        selectedItems
            .filter(i => i.item_type === 'machine')
            .forEach(i => {
                if (i.machine_category?.trim()) {
                    set.add(i.machine_category.trim().toLowerCase());
                }
            });
        return set;
    }, [selectedItems]);

    const selectedQtyMap = useMemo(() => {
        const map = new Map<string, number>();
        selectedItems.forEach(item => {
            if (item.catalog_item_id) {
                map.set(item.catalog_item_id, (map.get(item.catalog_item_id) || 0) + (Number(item.qty) || 1));
            }
        });
        return map;
    }, [selectedItems]);

    const visibleItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const source = mode === 'machines' ? machines : accessories;

        const filtered = source.filter(item => {
            if (mode === 'machines' && selectedCategory !== 'ALL') {
                const cat = (item.machine_category || '').trim().toLowerCase();
                if (cat !== selectedCategory.trim().toLowerCase()) return false;
            }
            if (!q) return true;
            return (
                item.name.toLowerCase().includes(q) ||
                item.model_number.toLowerCase().includes(q) ||
                item.machine_category.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });

        if (mode === 'accessories' && selectedMachineCategories.size > 0) {
            return [...filtered].sort((a, b) => {
                const aCat = (a.machine_category || '').trim().toLowerCase();
                const bCat = (b.machine_category || '').trim().toLowerCase();
                const aMatch =
                    selectedMachineCategories.has(aCat) || aCat === 'universal' || aCat === 'general'
                        ? 0
                        : 1;
                const bMatch =
                    selectedMachineCategories.has(bCat) || bCat === 'universal' || bCat === 'general'
                        ? 0
                        : 1;
                return aMatch - bMatch;
            });
        }

        return filtered;
    }, [accessories, machines, mode, searchQuery, selectedCategory, selectedMachineCategories]);

    if (machines.length === 0 && accessories.length === 0) {
        return (
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-700 dark:text-dark-text">
                    Your Quotation Catalog is empty
                </p>
                <p className="text-xs text-slate-500 dark:text-dark-muted">
                    Add your Grinder and other Machines in Catalog first for instant phone quoting.
                </p>
                <Button size="sm" onClick={onGoToCatalog}>
                    Open Catalog
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* Grinder-first Category Filter Pills for Machines */}
            {mode === 'machines' && categories.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all shrink-0 ${
                                selectedCategory === cat
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                    : 'bg-white dark:bg-dark-card text-slate-700 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setSelectedCategory('ALL')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all shrink-0 ${
                            selectedCategory === 'ALL'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                                : 'bg-white dark:bg-dark-card text-slate-700 dark:text-slate-300 border-slate-200 dark:border-dark-border'
                        }`}
                    >
                        All ({machines.length})
                    </button>
                </div>
            )}

            {/* Search & Custom Row */}
            <div className="flex items-center gap-2">
                <div className="relative flex-1">
                    <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder={
                            mode === 'machines'
                                ? 'Search machine or model...'
                                : 'Search accessories...'
                        }
                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => onAddCustomLine(mode === 'machines' ? 'machine' : 'accessory')}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0 flex items-center gap-1"
                >
                    <Icons.Plus className="w-3.5 h-3.5" /> Custom
                </button>
            </div>

            {/* Visual Cards */}
            {visibleItems.length === 0 ? (
                <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-8 text-center text-xs font-semibold text-slate-500 dark:text-dark-muted">
                    No {mode} found matching this filter.
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-start sm:gap-4">
                    {visibleItems.map(item => {
                        const qtyInQuote = selectedQtyMap.get(item._id) || 0;
                        const isCompatible =
                            mode === 'accessories' &&
                            selectedMachineCategories.size > 0 &&
                            (selectedMachineCategories.has(
                                (item.machine_category || '').trim().toLowerCase()
                            ) ||
                                ['universal', 'general'].includes(
                                    (item.machine_category || '').trim().toLowerCase()
                                ));
                        const zoomTitle = item.model_number?.trim()
                            ? `${item.name} - ${item.model_number.trim()}`
                            : item.name;

                        return (
                            <QuotationCatalogCard
                                key={item._id}
                                item={item}
                                isSelected={qtyInQuote > 0}
                                onZoomImage={onZoomImage}
                                extraTopLeftBadges={
                                    isCompatible ? (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] sm:text-[10px] font-extrabold">
                                            Match
                                        </span>
                                    ) : undefined
                                }
                                topRightActions={
                                    <>
                                        {qtyInQuote > 0 && (
                                            <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] sm:text-[10px] font-extrabold inline-flex items-center gap-0.5 sm:gap-1">
                                                <Icons.Check className="w-2.5 h-2.5" />
                                                In Quote
                                            </span>
                                        )}
                                        {item.image_url && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onZoomImage({
                                                        url: item.image_url!,
                                                        title: zoomTitle,
                                                    })
                                                }
                                                title="Tap to zoom photo"
                                                aria-label={`Zoom ${item.name} photo`}
                                                className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/90 hover:bg-white dark:bg-dark-card/90 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-200 border border-slate-200/80 dark:border-dark-border flex items-center justify-center transition-all shadow-2xs"
                                            >
                                                <Icons.Maximize className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                            </button>
                                        )}
                                    </>
                                }
                                bottomRightAction={
                                    qtyInQuote > 0 ? (
                                        <div className="h-8 sm:h-10 px-0.5 sm:px-1 rounded-xl bg-blue-600 text-white inline-flex items-center gap-0.5 shadow-sm shadow-blue-600/20">
                                            <button
                                                type="button"
                                                onClick={() => onAdjustItemQty(item._id, -1)}
                                                aria-label={`Decrease quantity for ${item.name}`}
                                                className="w-6 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-blue-700 flex items-center justify-center font-extrabold text-sm sm:text-base"
                                            >
                                                −
                                            </button>
                                            <span className="min-w-[16px] sm:min-w-[20px] text-center text-[11px] sm:text-xs font-extrabold">
                                                {qtyInQuote}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => onAdjustItemQty(item._id, 1)}
                                                aria-label={`Increase quantity for ${item.name}`}
                                                className="w-6 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-blue-700 flex items-center justify-center font-extrabold text-sm sm:text-base"
                                            >
                                                +
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => onAddFromCatalog(item)}
                                            aria-label={`Add ${item.name} to Quote`}
                                            className="h-8 sm:h-10 px-2.5 sm:px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] sm:text-[13px] font-bold inline-flex items-center gap-1 sm:gap-1.5 shadow-sm shadow-blue-600/20 active:scale-[0.98] transition-all"
                                        >
                                            <Icons.Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                            <span>Add</span>
                                        </button>
                                    )
                                }
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};
