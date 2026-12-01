import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import {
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                        const capacitySummary = [
                            item.capacity_cattle?.trim()
                                ? `Cattle: ${item.capacity_cattle.trim()}`
                                : '',
                            item.capacity_poultry?.trim()
                                ? `Poultry: ${item.capacity_poultry.trim()}`
                                : '',
                        ]
                            .filter(Boolean)
                            .join(' / ');

                        return (
                            <div
                                key={item._id}
                                className={`bg-white dark:bg-dark-card rounded-2xl p-2.5 border flex flex-col justify-between gap-2 shadow-[0_4px_18px_rgba(15,23,42,0.06)] dark:shadow-none transition-all ${
                                    qtyInQuote > 0
                                        ? 'border-blue-500 ring-2 ring-blue-500/20'
                                        : 'border-slate-200/80 dark:border-dark-border'
                                }`}
                            >
                                {/* Top: Maximized White Image Frame */}
                                <div className="space-y-2">
                                    <div className="rounded-xl bg-white border border-slate-100 h-44 p-0.5 flex items-center justify-center overflow-hidden">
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
                                                    className="w-full h-full object-contain bg-white"
                                                />
                                            </button>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-slate-300 bg-white">
                                                {item.item_type === 'machine' ? (
                                                    <Icons.Grinder className="w-12 h-12" />
                                                ) : (
                                                    <Icons.Tools className="w-10 h-10" />
                                                )}
                                                <span className="text-[10px] font-bold uppercase tracking-wider mt-1">
                                                    No Photo
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Category / Model Pill + Bold Title + Price */}
                                    <div className="px-0.5 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-1">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 text-[10px] font-bold">
                                                {item.machine_category || 'General'}
                                                {item.model_number ? ` • ${item.model_number}` : ''}
                                            </span>
                                            {isCompatible && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                                    Match
                                                </span>
                                            )}
                                        </div>

                                        <div>
                                            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                                                {item.name}
                                            </h3>
                                            <div className="flex items-baseline gap-1.5 mt-0.5">
                                                <span className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                                    ₹{formatInr(item.unit_price)}
                                                </span>
                                                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                                    + {item.gst_rate}% GST
                                                </span>
                                            </div>
                                        </div>

                                        {/* Compact 3-Column Specs Strip with Icons */}
                                        {item.item_type === 'machine' && (
                                            <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-100 dark:border-dark-border">
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 dark:text-dark-muted">
                                                        <Icons.Zap className="w-3 h-3 text-blue-500 shrink-0" />
                                                        <span className="truncate">Motor</span>
                                                    </div>
                                                    <p className="text-[11px] font-bold text-slate-900 dark:text-white break-words leading-tight">
                                                        {item.motor_need?.trim() || '-'}
                                                    </p>
                                                </div>

                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 dark:text-dark-muted">
                                                        <Icons.Grinder className="w-3 h-3 text-blue-500 shrink-0" />
                                                        <span className="truncate">Capacity</span>
                                                    </div>
                                                    <p className="text-[11px] font-bold text-slate-900 dark:text-white break-words leading-tight">
                                                        {capacitySummary || '-'}
                                                    </p>
                                                </div>

                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 dark:text-dark-muted">
                                                        <Icons.Grid className="w-3 h-3 text-blue-500 shrink-0" />
                                                        <span className="truncate">Grinder Net</span>
                                                    </div>
                                                    <div className="flex items-center gap-1 text-[11px] font-bold text-slate-900 dark:text-white leading-tight">
                                                        <span
                                                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                                item.grinder_nets_included?.trim()
                                                                    ? 'bg-emerald-500'
                                                                    : 'bg-slate-300 dark:bg-slate-600'
                                                            }`}
                                                        />
                                                        <span className="truncate">
                                                            {item.grinder_nets_included?.trim() ||
                                                                '-'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {item.description && (
                                            <p className="text-[11px] text-slate-500 dark:text-dark-muted whitespace-pre-line leading-snug line-clamp-2 pt-0.5">
                                                {item.description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Compact Full-Width Blue Action Button */}
                                {qtyInQuote > 0 ? (
                                    <div className="w-full h-9 rounded-xl bg-blue-600 text-white flex items-center justify-between px-1.5 shadow-sm">
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, -1)}
                                            className="w-9 h-7 rounded-lg hover:bg-blue-700 flex items-center justify-center font-black text-base"
                                        >
                                            -
                                        </button>
                                        <span className="text-xs font-extrabold">
                                            Added ({qtyInQuote})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => onAdjustItemQty(item._id, 1)}
                                            className="w-9 h-7 rounded-lg hover:bg-blue-700 flex items-center justify-center font-black text-base"
                                        >
                                            +
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onAddFromCatalog(item)}
                                        className="w-full h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition-all"
                                    >
                                        <Icons.Plus className="w-3.5 h-3.5" />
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
