import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import {
    DEFAULT_QUOTATION_NOTE,
    filterNonDuplicateDescription,
    formatInr,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationLineItem,
    resolveInitialPhoneCategory,
    sortMachineCategoriesForPicker,
} from './quotation.types';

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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

                        return (
                            <div
                                key={item._id}
                                className={`bg-white dark:bg-dark-card rounded-3xl p-3 sm:p-3.5 border flex flex-col justify-between gap-3 shadow-[0_8px_28px_rgba(15,23,42,0.07)] dark:shadow-none transition-all ${
                                    qtyInQuote > 0
                                        ? 'border-blue-500 ring-2 ring-blue-500/20'
                                        : 'border-slate-200/80 dark:border-dark-border'
                                }`}
                            >
                                <div className="space-y-3">
                                    {/* Top: White Image Box with Category • Model Pill cleanly above/beside */}
                                    <div className="relative rounded-2xl bg-white border border-slate-100 h-56 pt-9 px-3 pb-2 flex items-center justify-center overflow-hidden">
                                        {item.image_url ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onZoomImage({
                                                        url: item.image_url!,
                                                        title: item.model_number
                                                            ? `${item.name} (${item.model_number})`
                                                            : item.name,
                                                    })
                                                }
                                                className="w-full h-full flex items-center justify-center bg-white"
                                                title="Tap to zoom photo"
                                            >
                                                <img
                                                    src={item.image_url}
                                                    alt={item.name}
                                                    className="max-h-full max-w-full object-contain bg-white"
                                                />
                                            </button>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-slate-300 bg-white">
                                                {item.item_type === 'machine' ? (
                                                    <Icons.Grinder className="w-14 h-14" />
                                                ) : (
                                                    <Icons.Tools className="w-12 h-12" />
                                                )}
                                                <span className="text-[10px] font-bold uppercase tracking-wider mt-1">
                                                    No Photo
                                                </span>
                                            </div>
                                        )}

                                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
                                            <span className="px-2.5 py-0.5 rounded-full bg-blue-100/95 text-blue-700 text-[11px] font-bold shadow-2xs">
                                                {item.machine_category || 'General'}
                                                {item.model_number ? ` • ${item.model_number}` : ''}
                                            </span>
                                            {isCompatible && (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold shadow-2xs">
                                                    Match
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Title & Big Price Same Row */}
                                    <div className="px-0.5 space-y-2.5">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug min-w-0">
                                                {item.name}
                                            </h3>
                                            <div className="flex items-baseline gap-1.5 shrink-0">
                                                <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                                                    ₹{formatInr(item.unit_price)}
                                                </span>
                                                <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                                    +{item.gst_rate}% GST
                                                </span>
                                            </div>
                                        </div>

                                        {/* 3-Column Specs Strip with Vertical Dividers */}
                                        {item.item_type === 'machine' && (
                                            <div className="grid grid-cols-[0.85fr_1.95fr_0.65fr] divide-x divide-slate-200 dark:divide-dark-border py-1.5">
                                                {/* Col 1: Motor */}
                                                <div className="pr-1.5 flex flex-col justify-between gap-1 min-w-0">
                                                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted">
                                                        <Icons.ElectricMotor className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                                        <span className="truncate">Motor</span>
                                                    </div>
                                                    <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight break-words">
                                                        {item.motor_need?.trim() || '-'}
                                                    </p>
                                                </div>

                                                {/* Col 2: Capacity (Cow + Chicken) */}
                                                <div className="px-1.5 flex flex-col justify-between gap-1 min-w-0">
                                                    <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted">
                                                        <Icons.Grinder className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                                        <span>Capacity</span>
                                                    </div>
                                                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white">
                                                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                                            <Icons.Cow className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                                                            <span>
                                                                {item.capacity_cattle?.trim() || '-'}
                                                            </span>
                                                        </span>
                                                        <span className="h-3 w-px bg-slate-200 dark:bg-dark-border shrink-0" />
                                                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                                            <Icons.Chicken className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                                                            <span>
                                                                {item.capacity_poultry?.trim() || '-'}
                                                            </span>
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Col 3: Net */}
                                                <div className="pl-1.5 flex flex-col justify-between items-end gap-1 min-w-0">
                                                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-dark-muted">
                                                        <Icons.Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                                        <span>Net</span>
                                                    </div>
                                                    <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight text-right whitespace-nowrap">
                                                        {item.grinder_nets_included?.trim() || '-'}
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Note Pill Strip (for Machines) */}
                                        {item.item_type === 'machine' && (
                                            <div className="rounded-xl bg-blue-50/75 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 px-3 py-2 flex items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                                <Icons.Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                                <span className="leading-snug">
                                                    Note: {DEFAULT_QUOTATION_NOTE}
                                                </span>
                                            </div>
                                        )}

                                        {filterNonDuplicateDescription(item.description) && (
                                            <p className="text-xs text-slate-500 dark:text-dark-muted whitespace-pre-line leading-snug">
                                                {filterNonDuplicateDescription(item.description)}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Bottom Full-Width Blue Action Button */}
                                {qtyInQuote > 0 ? (
                                    <div className="w-full h-11 rounded-xl bg-blue-600 text-white flex items-center justify-between px-2 shadow-sm">
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, -1)}
                                            className="w-10 h-9 rounded-lg hover:bg-blue-700 flex items-center justify-center font-black text-lg"
                                        >
                                            -
                                        </button>
                                        <span className="text-sm font-extrabold">
                                            Added ({qtyInQuote})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, 1)}
                                            className="w-10 h-9 rounded-lg hover:bg-blue-700 flex items-center justify-center font-black text-lg"
                                        >
                                            +
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onAddFromCatalog(item)}
                                        className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                                    >
                                        <Icons.Plus className="w-4 h-4" />
                                        <span>Add to Quote</span>
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
