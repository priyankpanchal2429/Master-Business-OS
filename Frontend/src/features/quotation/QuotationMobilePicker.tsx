import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import {
    buildMachineSpecsLines,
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {visibleItems.map(item => {
                        const qtyInQuote = selectedQtyMap.get(item._id) || 0;
                        const specLines =
                            item.item_type === 'machine' ? buildMachineSpecsLines(item) : [];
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
                                className={`bg-white dark:bg-dark-card rounded-2xl border overflow-hidden flex flex-col justify-between shadow-xs transition-all ${
                                    qtyInQuote > 0
                                        ? 'border-blue-500 ring-2 ring-blue-500/20'
                                        : 'border-slate-200 dark:border-dark-border'
                                }`}
                            >
                                {/* 1. Machine / Accessory Image on Pure White Background */}
                                <div className="relative bg-white border-b border-slate-100 h-44 flex items-center justify-center p-2">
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
                                                <Icons.Grinder className="w-12 h-12" />
                                            ) : (
                                                <Icons.Tools className="w-10 h-10" />
                                            )}
                                            <span className="text-[10px] font-bold uppercase tracking-wider mt-1">
                                                No Photo
                                            </span>
                                        </div>
                                    )}

                                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-900/85 text-white">
                                            {item.machine_category || 'General'}
                                        </span>
                                        {isCompatible && (
                                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                                                Match
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* 2. Name, Model & Machine Details + 3. Bigger Price at the Bottom */}
                                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                    <div className="space-y-1.5">
                                        <div>
                                            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                                                {item.name}
                                            </h3>
                                            {item.model_number && (
                                                <p className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted mt-0.5">
                                                    Model: {item.model_number}
                                                </p>
                                            )}
                                        </div>

                                        {specLines.length > 0 && (
                                            <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/50 px-2.5 py-2 space-y-0.5">
                                                {specLines.map((line, i) => (
                                                    <p
                                                        key={i}
                                                        className="text-xs font-semibold text-blue-800 dark:text-blue-300 leading-snug"
                                                    >
                                                        {line}
                                                    </p>
                                                ))}
                                            </div>
                                        )}

                                        {item.description && (
                                            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                                                {item.description}
                                            </p>
                                        )}
                                    </div>

                                    {/* Bottom Bigger Bold Price + Select Action */}
                                    <div className="pt-3 border-t border-slate-100 dark:border-dark-border flex items-end justify-between gap-2">
                                        <div>
                                            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                                                ₹{formatInr(item.unit_price)}
                                            </div>
                                            <span className="inline-block text-[11px] font-extrabold text-blue-600 dark:text-blue-400 mt-1">
                                                + {item.gst_rate}% GST
                                            </span>
                                        </div>

                                        {qtyInQuote > 0 ? (
                                            <div className="inline-flex items-center rounded-xl border border-blue-600 bg-blue-50 dark:bg-blue-950/40 overflow-hidden shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => onAdjustItemQty(item._id, -1)}
                                                    className="w-9 h-9 flex items-center justify-center text-blue-700 dark:text-blue-300 font-black text-base"
                                                >
                                                    -
                                                </button>
                                                <span className="px-2.5 text-sm font-black text-blue-900 dark:text-white">
                                                    {qtyInQuote}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => onAdjustItemQty(item._id, 1)}
                                                    className="w-9 h-9 flex items-center justify-center bg-blue-600 text-white font-black text-base"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => onAddFromCatalog(item)}
                                                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold shadow-xs active:scale-95 transition-transform shrink-0 flex items-center gap-1"
                                            >
                                                <Icons.Plus className="w-4 h-4" />
                                                <span>Select</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
