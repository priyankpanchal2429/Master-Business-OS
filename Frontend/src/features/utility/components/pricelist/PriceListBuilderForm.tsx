import React, { useState } from 'react';
import { Icons } from '../../../../components/Icons';
import { InventoryItem } from '../../../inventory/inventory.service';
import { IndianDateInput } from '../../../../components/ui/IndianDateInput';
import {
    QuotationRowItem,
    MachineSection,
    SectionSubtotal,
    calculateRowMetrics,
    calculateSectionSubtotal,
} from '../../types/priceList.types';

interface PriceListBuilderFormProps {
    activeListId: string | null;
    customerName: string;
    setCustomerName: (v: string) => void;
    locationName: string;
    setLocationName: (v: string) => void;
    priceListNo: string;
    setPriceListNo: (v: string) => void;
    priceListDate: string;
    setPriceListDate: (v: string) => void;
    sections: MachineSection[];
    availableCategories: string[];
    getAvailableModelsForCategory: (cat: string) => string[];
    dbItems: InventoryItem[];
    isLoadingDb: boolean;
    isSaving: boolean;
    grandTotals: SectionSubtotal;
    onCancel: () => void;
    onSaveOnly: () => void;
    onSaveAndPrint: () => void;
    onSaveRowToDb: (sectionId: string, item: QuotationRowItem) => Promise<void>;
    onAddItemFromDb: (sectionId: string, dbItem: InventoryItem) => void;
    onAddManualItem: (sectionId: string) => void;
    onRemoveItem: (sectionId: string, rowId: string) => void;
    onItemChange: (sectionId: string, rowId: string, field: keyof QuotationRowItem, value: any) => void;
    onSectionChange: (sectionId: string, field: 'machineType' | 'modelNumber', value: string) => void;
    onAddSection: () => void;
    onRemoveSection: (sectionId: string) => void;
}

const inputCls =
    'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all';

export const PriceListBuilderForm: React.FC<PriceListBuilderFormProps> = ({
    activeListId,
    customerName,
    setCustomerName,
    locationName,
    setLocationName,
    priceListNo,
    setPriceListNo,
    priceListDate,
    setPriceListDate,
    sections,
    availableCategories,
    getAvailableModelsForCategory,
    dbItems,
    isLoadingDb,
    isSaving,
    grandTotals,
    onCancel,
    onSaveOnly,
    onSaveAndPrint,
    onSaveRowToDb,
    onAddItemFromDb,
    onAddManualItem,
    onRemoveItem,
    onItemChange,
    onSectionChange,
    onAddSection,
    onRemoveSection,
}) => {
    const [activeSearchSectionId, setActiveSearchSectionId] = useState<string | null>(null);
    const [itemSearchQuery, setItemSearchQuery] = useState<string>('');

    const totalSelectedItems = sections.reduce((sum, s) => sum + (s.items?.length || 0), 0);
    const totalSelectedQty = grandTotals.totalQty;

    return (
        <div className="flex flex-col h-full w-full gap-5 font-['DM_Sans',sans-serif]">
            {/* Header */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 p-2">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onCancel}
                        className="w-10 h-10 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
                        title="Back to Price Lists"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                            {activeListId ? 'Edit' : 'New'} Price List
                        </h1>
                        <p className="text-slate-500 dark:text-dark-muted font-medium mt-1">
                            {customerName || 'Untitled Price List'}
                            {totalSelectedItems > 0 && (
                                <span className="ml-3 text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                                    {totalSelectedItems} items ({totalSelectedQty} qty)
                                </span>
                            )}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={onCancel}
                        className="px-5 py-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors font-bold rounded-xl shadow-sm"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onSaveOnly}
                        disabled={isSaving || !customerName.trim()}
                        className="bg-slate-800 hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2"
                    >
                        {isSaving ? (
                            <>
                                <Icons.Loader className="w-4 h-4 animate-spin" /> Saving...
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-4 h-4" /> Save
                            </>
                        )}
                    </button>
                    <button
                        onClick={onSaveAndPrint}
                        disabled={isSaving || !customerName.trim()}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2"
                    >
                        <Icons.Printer className="w-4 h-4" /> Save & Print
                    </button>
                </div>
            </header>

            {/* Customer Details Strip */}
            <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden shrink-0">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg flex items-center gap-2">
                    <Icons.Users className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                        Customer & Quotation Details
                    </span>
                </div>
                <div className="px-6 pb-6 pt-4 grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                            Customer Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={customerName}
                            onChange={e => setCustomerName(e.target.value)}
                            className={inputCls}
                            placeholder="Company or client name"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                            Location / Site
                        </label>
                        <input
                            type="text"
                            value={locationName}
                            onChange={e => setLocationName(e.target.value)}
                            className={inputCls}
                            placeholder="City or site location"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                            Price List No.
                        </label>
                        <input
                            type="text"
                            value={priceListNo}
                            onChange={e => setPriceListNo(e.target.value)}
                            className={inputCls}
                            placeholder="e.g. REPL-101"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                            Date
                        </label>
                        <IndianDateInput
                            value={priceListDate}
                            onChange={e => setPriceListDate(e.target.value)}
                            containerClassName="w-full"
                            className={inputCls}
                        />
                    </div>
                </div>
            </div>

            {/* Machine Sections & Product List */}
            <div className="space-y-8">
                {sections.map((section, secIndex) => {
                    const availableModels = getAvailableModelsForCategory(section.machineType);
                    const subtotal = calculateSectionSubtotal(section.items || []);

                    return (
                        <div
                            key={section.id}
                            className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-3xl p-6 shadow-sm space-y-4 transition-all"
                        >
                            {/* Section Header Strip */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-dark-border/60 pb-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 font-black text-sm">
                                        #{secIndex + 1}
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-slate-900 dark:text-dark-text tracking-tight">
                                            Machine Specification Section
                                        </h3>
                                        <p className="text-xs font-semibold text-slate-400">
                                            Group machinery model and dedicated spare parts/items
                                        </p>
                                    </div>
                                </div>

                                {/* Machine & Model Selector */}
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg p-1.5 rounded-xl border border-slate-200 dark:border-dark-border">
                                        <span className="text-xs font-bold text-slate-500 px-2">Machine:</span>
                                        <select
                                            value={
                                                availableCategories.includes(section.machineType)
                                                    ? section.machineType
                                                    : section.machineType
                                                      ? '__custom_machine__'
                                                      : ''
                                            }
                                            onChange={e =>
                                                onSectionChange(section.id, 'machineType', e.target.value)
                                            }
                                            className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 w-44 shadow-2xs cursor-pointer"
                                        >
                                            <option value="">Select Machine...</option>
                                            {availableCategories.map((cat, idx) => (
                                                <option key={idx} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                            {!availableCategories.includes(section.machineType) &&
                                                section.machineType &&
                                                section.machineType !== '__custom_machine__' && (
                                                    <option value={section.machineType}>
                                                        {section.machineType}
                                                    </option>
                                                )}
                                            <option value="__custom_machine__">+ Other / Custom Machine...</option>
                                        </select>
                                        {(section.machineType === '__custom_machine__' ||
                                            (!availableCategories.includes(section.machineType) &&
                                                section.machineType !== '')) && (
                                            <input
                                                type="text"
                                                placeholder="Type Custom Machine..."
                                                value={
                                                    section.machineType === '__custom_machine__'
                                                        ? ''
                                                        : section.machineType
                                                }
                                                onChange={e =>
                                                    onSectionChange(section.id, 'machineType', e.target.value)
                                                }
                                                autoFocus
                                                className="bg-white dark:bg-dark-card border border-blue-400 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100 w-36 animate-in fade-in"
                                            />
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg p-1.5 rounded-xl border border-slate-200 dark:border-dark-border">
                                        <span className="text-xs font-bold text-slate-500 px-2">Model No:</span>
                                        <select
                                            value={
                                                availableModels.includes(section.modelNumber)
                                                    ? section.modelNumber
                                                    : section.modelNumber
                                                      ? '__custom_model__'
                                                      : ''
                                            }
                                            onChange={e =>
                                                onSectionChange(section.id, 'modelNumber', e.target.value)
                                            }
                                            className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 w-44 shadow-2xs cursor-pointer font-mono"
                                        >
                                            <option value="">Select Model No...</option>
                                            {availableModels.map((m, idx) => (
                                                <option key={idx} value={m}>
                                                    {m}
                                                </option>
                                            ))}
                                            {!availableModels.includes(section.modelNumber) &&
                                                section.modelNumber &&
                                                section.modelNumber !== '__custom_model__' && (
                                                    <option value={section.modelNumber}>
                                                        {section.modelNumber}
                                                    </option>
                                                )}
                                            <option value="__custom_model__">+ Other / Custom Model No...</option>
                                        </select>
                                        {(section.modelNumber === '__custom_model__' ||
                                            (!availableModels.includes(section.modelNumber) &&
                                                section.modelNumber !== '')) && (
                                            <input
                                                type="text"
                                                placeholder="Type Custom Model..."
                                                value={
                                                    section.modelNumber === '__custom_model__'
                                                        ? ''
                                                        : section.modelNumber
                                                }
                                                onChange={e =>
                                                    onSectionChange(section.id, 'modelNumber', e.target.value)
                                                }
                                                autoFocus
                                                className="bg-white dark:bg-dark-card border border-blue-400 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100 w-36 font-mono animate-in fade-in"
                                            />
                                        )}
                                    </div>

                                    {sections.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => onRemoveSection(section.id)}
                                            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors font-bold text-xs"
                                            title="Remove this Machine Section"
                                        >
                                            <Icons.Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Items Table */}
                            {!section.items || section.items.length === 0 ? (
                                <div className="py-8 text-center bg-slate-50/50 dark:bg-dark-bg/30 rounded-2xl border border-dashed border-slate-200 dark:border-dark-border/60">
                                    <p className="text-xs font-bold text-slate-400">
                                        No items added to this machine section yet.
                                    </p>
                                    <div className="flex items-center justify-center gap-3 mt-3">
                                        <button
                                            onClick={() => {
                                                setActiveSearchSectionId(section.id);
                                                setItemSearchQuery('');
                                            }}
                                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                                        >
                                            + Search & Add from Inventory DB
                                        </button>
                                        <span className="text-slate-300">•</span>
                                        <button
                                            onClick={() => onAddManualItem(section.id)}
                                            className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline flex items-center gap-1"
                                        >
                                            + Add Custom Item
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse min-w-[1000px]">
                                        <thead>
                                            <tr className="border-b border-slate-200 dark:border-dark-border/80 text-[11px] font-black uppercase tracking-wider text-slate-400">
                                                <th className="py-3 px-2 w-[50px] text-center">No.</th>
                                                <th className="py-3 px-3 min-w-[200px]">Item Name</th>
                                                <th className="py-3 px-2 w-[120px]">Size</th>
                                                <th className="py-3 px-2 w-[80px] text-center">QTY</th>
                                                <th className="py-3 px-2 w-[130px] text-right">Purchase Price</th>
                                                <th className="py-3 px-2 w-[130px] text-right">Total Base</th>
                                                <th className="py-3 px-2 w-[100px] text-center">GST %</th>
                                                <th className="py-3 px-2 w-[110px] text-right">GST (₹)</th>
                                                <th className="py-3 px-2 w-[100px] text-center">Margin %</th>
                                                <th className="py-3 px-2 w-[110px] text-right">Margin (₹)</th>
                                                <th className="py-3 px-4 w-[140px] text-right font-bold text-slate-900 dark:text-white">
                                                    Final Price (₹)
                                                </th>
                                                <th className="py-3 px-3 w-[70px] text-center">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            {section.items.map((item, idx) => {
                                                const m = calculateRowMetrics(item);
                                                const isLinkedToDb = Boolean(item.inventoryItemId);

                                                return (
                                                    <tr
                                                        key={item.rowId}
                                                        className="hover:bg-slate-50/70 dark:hover:bg-dark-hover/50 transition-colors group"
                                                    >
                                                        <td className="py-2.5 px-2 text-center text-slate-400 font-bold">
                                                            {idx + 1}
                                                        </td>

                                                        <td className="py-2.5 px-3">
                                                            <div className="flex items-center gap-1.5">
                                                                <input
                                                                    type="text"
                                                                    value={item.name}
                                                                    onChange={e =>
                                                                        onItemChange(
                                                                            section.id,
                                                                            item.rowId,
                                                                            'name',
                                                                            e.target.value
                                                                        )
                                                                    }
                                                                    placeholder="Item Name"
                                                                    className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:bg-white dark:focus:bg-dark-card transition-all"
                                                                />
                                                                {isLinkedToDb && (
                                                                    <span
                                                                        className="w-2 h-2 rounded-full bg-blue-500 shrink-0"
                                                                        title="Linked to Inventory DB"
                                                                    />
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="py-2.5 px-2">
                                                            <input
                                                                type="text"
                                                                value={item.size}
                                                                onChange={e =>
                                                                    onItemChange(
                                                                        section.id,
                                                                        item.rowId,
                                                                        'size',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                placeholder="Size"
                                                                className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs focus:bg-white dark:focus:bg-dark-card transition-all"
                                                            />
                                                        </td>

                                                        <td className="py-2.5 px-2">
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={item.qty}
                                                                onChange={e =>
                                                                    onItemChange(
                                                                        section.id,
                                                                        item.rowId,
                                                                        'qty',
                                                                        Number(e.target.value)
                                                                    )
                                                                }
                                                                onFocus={e => e.target.select()}
                                                                className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs font-bold text-center focus:bg-white dark:focus:bg-dark-card transition-all"
                                                            />
                                                        </td>

                                                        <td className="py-2.5 px-2">
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={item.unit_price}
                                                                onChange={e =>
                                                                    onItemChange(
                                                                        section.id,
                                                                        item.rowId,
                                                                        'unit_price',
                                                                        Number(e.target.value)
                                                                    )
                                                                }
                                                                onFocus={e => e.target.select()}
                                                                className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs font-bold text-right focus:bg-white dark:focus:bg-dark-card transition-all"
                                                            />
                                                        </td>

                                                        <td className="py-2.5 px-2 text-right font-bold text-slate-800 dark:text-slate-200">
                                                            ₹
                                                            {m.totalPrice.toLocaleString('en-IN', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2,
                                                            })}
                                                        </td>

                                                        <td className="py-2.5 px-2">
                                                            <select
                                                                value={item.gst_rate}
                                                                onChange={e =>
                                                                    onItemChange(
                                                                        section.id,
                                                                        item.rowId,
                                                                        'gst_rate',
                                                                        Number(e.target.value)
                                                                    )
                                                                }
                                                                className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-1.5 py-1.5 text-xs font-bold text-center focus:bg-white dark:focus:bg-dark-card transition-all"
                                                            >
                                                                <option value={0}>0%</option>
                                                                <option value={5}>5%</option>
                                                                <option value={12}>12%</option>
                                                                <option value={18}>18%</option>
                                                                <option value={28}>28%</option>
                                                            </select>
                                                        </td>

                                                        <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400 text-xs font-medium">
                                                            ₹
                                                            {m.gstAmount.toLocaleString('en-IN', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2,
                                                            })}
                                                        </td>

                                                        <td className="py-2.5 px-2">
                                                            <input
                                                                type="number"
                                                                step="0.1"
                                                                value={item.margin_rate}
                                                                onChange={e =>
                                                                    onItemChange(
                                                                        section.id,
                                                                        item.rowId,
                                                                        'margin_rate',
                                                                        Number(e.target.value)
                                                                    )
                                                                }
                                                                onFocus={e => e.target.select()}
                                                                className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-transparent focus:border-emerald-400 rounded-lg px-2 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 text-center transition-all"
                                                            />
                                                        </td>

                                                        <td className="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                                                            +₹
                                                            {m.marginAmount.toLocaleString('en-IN', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2,
                                                            })}
                                                        </td>

                                                        <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white text-sm">
                                                            ₹
                                                            {m.finalPrice.toLocaleString('en-IN', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2,
                                                            })}
                                                        </td>

                                                        <td className="py-2.5 px-3 text-center">
                                                            <div className="flex items-center justify-center gap-1">
                                                                {isLinkedToDb && item.isDirty && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            onSaveRowToDb(section.id, item)
                                                                        }
                                                                        disabled={item.isSaving}
                                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg font-bold text-[10px]"
                                                                        title="Save updated specs & price back to Inventory DB"
                                                                    >
                                                                        {item.isSaving ? (
                                                                            '...'
                                                                        ) : (
                                                                            <Icons.Save className="w-3.5 h-3.5" />
                                                                        )}
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        onRemoveItem(section.id, item.rowId)
                                                                    }
                                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors"
                                                                    title="Remove Item"
                                                                >
                                                                    <Icons.Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot className="bg-slate-50 dark:bg-dark-bg/60 border-t border-slate-200 dark:border-dark-border/80 text-xs font-bold">
                                            <tr>
                                                <td
                                                    colSpan={3}
                                                    className="py-3 px-4 text-right text-slate-500 uppercase tracking-wider text-[11px]"
                                                >
                                                    Subtotal for {section.machineType || 'Section'}:
                                                </td>
                                                <td className="py-3 px-2 text-center text-slate-900 dark:text-white font-black">
                                                    {subtotal.totalQty}
                                                </td>
                                                <td className="py-3 px-2 text-right text-slate-700 dark:text-slate-300">
                                                    ₹
                                                    {subtotal.totalPurchase.toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                                <td className="py-3 px-2" />
                                                <td />
                                                <td className="py-3 px-2 text-right text-xs text-slate-500">
                                                    ₹
                                                    {subtotal.totalGst.toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                                <td />
                                                <td className="py-3 px-2 text-right text-xs text-emerald-600 dark:text-emerald-400">
                                                    ₹
                                                    {subtotal.totalMargin.toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                                <td className="py-3 px-4 text-right text-base font-black text-emerald-600 dark:text-emerald-400">
                                                    ₹
                                                    {subtotal.totalFinal.toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                                <td />
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}

                            {/* Add Items Controls */}
                            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-dark-border/60">
                                <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
                                    <button
                                        onClick={() => {
                                            setActiveSearchSectionId(
                                                activeSearchSectionId === section.id ? null : section.id
                                            );
                                            setItemSearchQuery('');
                                        }}
                                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-bold text-sm transition-all shadow-sm"
                                    >
                                        <Icons.Search className="w-4 h-4" />
                                        + Add Item from Inventory DB
                                    </button>

                                    <button
                                        onClick={() => onAddManualItem(section.id)}
                                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm transition-all"
                                    >
                                        <Icons.Plus className="w-4 h-4" />
                                        + Add Custom / Manual Row
                                    </button>
                                </div>

                                <div className="text-xs font-semibold text-slate-400">
                                    {(section.items || []).length} item(s) in this machine block
                                </div>
                            </div>

                            {/* Autocomplete Search Dropdown */}
                            {activeSearchSectionId === section.id && (
                                <div className="mt-3 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-blue-300 dark:border-blue-800 shadow-xl space-y-3 animate-in fade-in zoom-in-95">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                                            <Icons.Search className="w-3.5 h-3.5" /> Search Inventory Database to Add:
                                        </span>
                                        <button
                                            onClick={() => setActiveSearchSectionId(null)}
                                            className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                                        >
                                            ✕ Close Search
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        autoFocus
                                        placeholder="Type item name, SKU, or size to search..."
                                        value={itemSearchQuery}
                                        onChange={e => setItemSearchQuery(e.target.value)}
                                        className="w-full bg-white dark:bg-dark-card border border-slate-300 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 shadow-sm"
                                    />
                                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-dark-border/60 bg-white dark:bg-dark-card rounded-xl border border-slate-200 dark:border-dark-border">
                                        {isLoadingDb ? (
                                            <div className="p-4 text-center text-xs font-bold text-slate-400">
                                                Loading DB items...
                                            </div>
                                        ) : (
                                            dbItems
                                                .filter(i => {
                                                    if (!itemSearchQuery.trim()) return true;
                                                    const q = itemSearchQuery.toLowerCase().trim();
                                                    return (
                                                        i.name?.toLowerCase().includes(q) ||
                                                        i.sku?.toLowerCase().includes(q) ||
                                                        i.size?.toLowerCase().includes(q)
                                                    );
                                                })
                                                .slice(0, 30)
                                                .map(dbItem => (
                                                    <div
                                                        key={dbItem._id || dbItem.id}
                                                        onClick={() => onAddItemFromDb(section.id, dbItem)}
                                                        className="p-3 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer flex items-center justify-between transition-colors group"
                                                    >
                                                        <div>
                                                            <div className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                                                                {dbItem.name}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-dark-muted mt-0.5">
                                                                <span className="font-mono bg-slate-100 dark:bg-dark-bg px-1.5 py-0.5 rounded">
                                                                    {dbItem.sku}
                                                                </span>
                                                                {dbItem.size && <span>• Size: {dbItem.size}</span>}
                                                                <span>• {dbItem.category || 'General'}</span>
                                                            </div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="text-sm font-black text-slate-900 dark:text-white">
                                                                ₹{(dbItem.unit_price || 0).toFixed(2)}
                                                            </div>
                                                            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 group-hover:underline">
                                                                + Select & Add
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* Add Another Machine Section Button */}
                <div className="flex justify-center pt-2">
                    <button
                        onClick={onAddSection}
                        className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-base shadow-xl shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                        <Icons.Plus className="w-5 h-5 stroke-[3]" />
                        + Add Another Machine Section
                    </button>
                </div>

                {/* Grand Summary Box */}
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 md:p-8 rounded-3xl shadow-xl border border-slate-700/80 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700 pb-4">
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-wider text-white">
                                Grand Price List Summary
                            </h3>
                            <p className="text-xs font-medium text-slate-400 mt-0.5">
                                Combined values across all {sections.length} machine section(s) for Customer:{' '}
                                <span className="text-white font-bold">
                                    {customerName || 'Open Price List'}
                                </span>
                            </p>
                        </div>
                        <div className="text-right">
                            <span className="text-xs uppercase font-bold text-slate-400 block">
                                Total Items Quantity
                            </span>
                            <span className="text-2xl font-black text-blue-400">
                                {grandTotals.totalQty} units
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center sm:text-left pt-2">
                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-slate-400">
                                Total Purchase Cost
                            </span>
                            <span className="text-lg sm:text-xl font-black text-white mt-1 block">
                                ₹
                                {grandTotals.totalPurchase.toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                        </div>

                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-slate-400">
                                Total GST Tax
                            </span>
                            <span className="text-lg sm:text-xl font-black text-slate-300 mt-1 block">
                                ₹
                                {grandTotals.totalGst.toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                        </div>

                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-emerald-400">
                                Total Profit Margin
                            </span>
                            <span className="text-lg sm:text-xl font-black text-emerald-400 mt-1 block">
                                +₹
                                {grandTotals.totalMargin.toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                        </div>

                        <div className="bg-blue-600/30 p-4 rounded-2xl border-2 border-blue-500 flex flex-col justify-center">
                            <span className="block text-xs uppercase font-black text-blue-300 tracking-wider">
                                Final Selling Grand Total
                            </span>
                            <span className="text-xl sm:text-2xl font-black text-white mt-1 block">
                                ₹
                                {grandTotals.totalFinal.toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
