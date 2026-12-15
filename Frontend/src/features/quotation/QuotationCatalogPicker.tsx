import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { Button } from '../../components/ui/Button';
import {
    formatInr,
    QuotationCatalogItem,
    QuotationCatalogItemType,
    QuotationLineItem,
    sortMachineCategoriesForPicker,
} from './quotation.types';

interface QuotationCatalogPickerProps {
    pickerTab: 'machines' | 'accessories';
    setPickerTab: React.Dispatch<React.SetStateAction<'machines' | 'accessories'>>;
    pickerSearch: string;
    setPickerSearch: React.Dispatch<React.SetStateAction<string>>;
    machines: QuotationCatalogItem[];
    accessories: QuotationCatalogItem[];
    selectedMachineCategories: Set<string>;
    selectedItems: QuotationLineItem[];
    hasAnyCatalog: boolean;
    onAddFromCatalog: (item: QuotationCatalogItem) => void;
    onAddCustomLine: (type: QuotationCatalogItemType) => void;
    onGoToCatalog: () => void;
    onZoomImage: (img: { url: string; title: string }) => void;
}

const buildExplicitSpecSummary = (item: QuotationCatalogItem): string => {
    const parts: string[] = [];
    if (item.motor_need?.trim()) parts.push(`Motor: ${item.motor_need.trim()}`);
    if (item.capacity_cattle?.trim()) parts.push(`Cattle: ${item.capacity_cattle.trim()}`);
    if (item.capacity_poultry?.trim()) parts.push(`Poultry: ${item.capacity_poultry.trim()}`);
    return parts.join(' · ');
};

/**
 * Sticky left-hand Quotation Catalog Picker with segmented type tabs,
 * category group filter pills, explicit Cattle/Poultry spec summaries, and live "In Quote ×N" state.
 */
export const QuotationCatalogPicker: React.FC<QuotationCatalogPickerProps> = ({
    pickerTab,
    setPickerTab,
    pickerSearch,
    setPickerSearch,
    machines,
    accessories,
    selectedMachineCategories,
    selectedItems,
    hasAnyCatalog,
    onAddFromCatalog,
    onAddCustomLine,
    onGoToCatalog,
    onZoomImage,
}) => {
    const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

    const quoteQtyByCatalogId = useMemo(() => {
        const map = new Map<string, number>();
        for (const line of selectedItems) {
            if (!line.catalog_item_id) continue;
            map.set(
                line.catalog_item_id,
                (map.get(line.catalog_item_id) || 0) + (Number(line.qty) || 1)
            );
        }
        return map;
    }, [selectedItems]);

    const activeSource = pickerTab === 'machines' ? machines : accessories;

    const categoryPills = useMemo(
        () => sortMachineCategoriesForPicker(activeSource),
        [activeSource]
    );

    const effectiveCategory =
        selectedCategory === 'ALL' ||
        categoryPills.some(c => c.toLowerCase() === selectedCategory.toLowerCase())
            ? selectedCategory
            : 'ALL';

    const visibleItems = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        const filtered = activeSource.filter(item => {
            if (
                effectiveCategory !== 'ALL' &&
                (item.machine_category || 'General').trim().toLowerCase() !==
                    effectiveCategory.toLowerCase()
            ) {
                return false;
            }
            if (!q) return true;
            return (
                item.name.toLowerCase().includes(q) ||
                item.model_number.toLowerCase().includes(q) ||
                item.machine_category.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });

        if (pickerTab === 'machines' || selectedMachineCategories.size === 0) {
            return filtered;
        }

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
    }, [activeSource, effectiveCategory, pickerSearch, pickerTab, selectedMachineCategories]);

    return (
        <section className="lg:col-span-5 lg:sticky lg:top-4 bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-4 space-y-3 shadow-2xs flex flex-col lg:max-h-[calc(100vh-108px)]">
            <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-0.5 gap-0.5">
                    <button
                        type="button"
                        onClick={() => {
                            setPickerTab('machines');
                            setSelectedCategory('ALL');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            pickerTab === 'machines'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        Machines ({machines.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setPickerTab('accessories');
                            setSelectedCategory('ALL');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            pickerTab === 'accessories'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        Accessories ({accessories.length})
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() =>
                        onAddCustomLine(pickerTab === 'machines' ? 'machine' : 'accessory')
                    }
                    className="text-xs font-bold text-primary dark:text-blue-400 hover:underline flex items-center gap-1 shrink-0"
                >
                    <Icons.Plus className="w-3.5 h-3.5" />
                    <span>Custom Line</span>
                </button>
            </div>

            <div className="relative shrink-0">
                <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                    type="text"
                    value={pickerSearch}
                    onChange={e => setPickerSearch(e.target.value)}
                    placeholder={`Search ${pickerTab}, models, or specs...`}
                    className="w-full h-9 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-dark-text placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
            </div>

            {categoryPills.length > 1 && (
                <div className="flex flex-wrap gap-1.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setSelectedCategory('ALL')}
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            effectiveCategory === 'ALL'
                                ? 'border-primary bg-primary text-white'
                                : 'border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        All
                    </button>
                    {categoryPills.map(cat => {
                        const active = effectiveCategory.toLowerCase() === cat.toLowerCase();
                        return (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                                    active
                                        ? 'border-primary bg-primary text-white'
                                        : 'border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {cat}
                            </button>
                        );
                    })}
                </div>
            )}

            {!hasAnyCatalog ? (
                <div className="p-6 text-center rounded-xl bg-slate-50 dark:bg-dark-bg border border-dashed border-slate-200 dark:border-dark-border space-y-2">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        Your Quotation Catalog is empty
                    </p>
                    <Button size="sm" variant="outline" onClick={onGoToCatalog}>
                        Add Machines &amp; Accessories
                    </Button>
                </div>
            ) : (
                <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
                    {visibleItems.map(item => {
                        const inQuoteQty = quoteQtyByCatalogId.get(item._id) || 0;
                        const isSelected = inQuoteQty > 0;
                        const isCompatible =
                            pickerTab === 'accessories' &&
                            selectedMachineCategories.size > 0 &&
                            (selectedMachineCategories.has(
                                (item.machine_category || '').trim().toLowerCase()
                            ) ||
                                ['universal', 'general'].includes(
                                    (item.machine_category || '').trim().toLowerCase()
                                ));
                        const explicitSpecs =
                            item.item_type === 'machine' ? buildExplicitSpecSummary(item) : '';

                        return (
                            <div
                                key={item._id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onAddFromCatalog(item)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        onAddFromCatalog(item);
                                    }
                                }}
                                className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 active:scale-[0.99] cursor-pointer ${
                                    isSelected
                                        ? 'border-primary bg-blue-50/40 dark:border-blue-500 dark:bg-blue-500/10'
                                        : 'border-slate-200 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg hover:border-primary/60 dark:hover:border-blue-500/70'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {item.image_url ? (
                                        <button
                                            type="button"
                                            onClick={e => {
                                                e.stopPropagation();
                                                onZoomImage({
                                                    url: item.image_url!,
                                                    title: item.model_number
                                                        ? `${item.name} (${item.model_number})`
                                                        : item.name,
                                                });
                                            }}
                                            className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-dark-border bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to p-1 shrink-0 hover:ring-2 hover:ring-primary/40"
                                            title="Tap to preview photo"
                                        >
                                            <img
                                                src={item.image_url}
                                                alt={item.name}
                                                className="w-full h-full object-contain"
                                            />
                                        </button>
                                    ) : (
                                        <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card flex items-center justify-center text-slate-300 dark:text-slate-600 shrink-0">
                                            {item.item_type === 'machine' ? (
                                                <Icons.Grinder className="w-5 h-5" />
                                            ) : (
                                                <Icons.Tools className="w-5 h-5" />
                                            )}
                                        </div>
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                                {item.name}
                                            </span>
                                            {item.model_number && (
                                                <span className="font-mono text-[10.5px] font-semibold text-slate-600 dark:text-dark-muted bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-1.5 py-0.5 shrink-0">
                                                    {item.model_number}
                                                </span>
                                            )}
                                            {isCompatible && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                    Compatible
                                                </span>
                                            )}
                                        </div>
                                        {explicitSpecs ? (
                                            <p className="text-[11px] font-medium text-slate-600 dark:text-dark-muted line-clamp-1 mt-0.5">
                                                {explicitSpecs}
                                            </p>
                                        ) : (
                                            item.description && (
                                                <p className="text-[11px] text-slate-500 dark:text-dark-muted line-clamp-1 mt-0.5">
                                                    {item.description}
                                                </p>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                                        ₹{formatInr(item.unit_price)}
                                    </span>
                                    {isSelected ? (
                                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-primary text-white tabular-nums">
                                            In Quote ×{inQuoteQty}
                                        </span>
                                    ) : (
                                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-700 dark:text-slate-200">
                                            + Add
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {visibleItems.length === 0 && (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-dark-muted">
                            No {pickerTab} match "{pickerSearch || effectiveCategory}".
                        </div>
                    )}
                </div>
            )}
        </section>
    );
};
