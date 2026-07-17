'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { getInventoryItems, updateItem, InventoryItem } from '../inventory/inventory.service';

export interface QuotationRowItem {
    rowId: string;
    inventoryItemId?: string; // Present if loaded from inventory DB
    name: string;
    size: string;
    model_number: string;
    qty: number;
    unit_price: number;
    gst_rate: number;
    margin_rate: number;
    isDirty?: boolean;
    isSaving?: boolean;
}

export interface MachineSection {
    id: string;
    machineType: string;   // e.g. "Grinder", "Ribbon Mixer"
    modelNumber: string;   // e.g. "REG-1816", "RM-500"
    items: QuotationRowItem[];
}

export const PriceListStudio: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();

    // Inventory Database Cache (for search & auto-filling)
    const [dbItems, setDbItems] = useState<InventoryItem[]>([]);
    const [isLoadingDb, setIsLoadingDb] = useState(true);

    // Quotation Header State
    const [customerName, setCustomerName] = useState<string>('');
    const [quotationNumber, setQuotationNumber] = useState<string>(`QT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    const [quotationDate, setQuotationDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [calcFormula, setCalcFormula] = useState<'base' | 'compound'>('base');

    // Multi-Machine Sections State
    const [sections, setSections] = useState<MachineSection[]>([
        {
            id: 'section-1',
            machineType: 'Grinder',
            modelNumber: 'REG-1816',
            items: []
        }
    ]);

    // Active Search dropdown state per section
    const [activeSearchSectionId, setActiveSearchSectionId] = useState<string | null>(null);
    const [itemSearchQuery, setItemSearchQuery] = useState<string>('');

    // Load inventory DB
    const fetchInventory = async () => {
        setIsLoadingDb(true);
        try {
            const data = await getInventoryItems();
            setDbItems(data);
        } catch (error: any) {
            console.error('Error loading inventory database:', error);
            showToast('Failed to load inventory for search autocomplete', 'error');
        } finally {
            setIsLoadingDb(false);
        }
    };

    useEffect(() => {
        fetchInventory();
    }, []);

    // Unique Categories across all inventory items
    const availableCategories = useMemo(() => {
        const set = new Set<string>();
        dbItems.forEach(item => {
            if (item.category && item.category.trim()) {
                set.add(item.category.trim());
            }
        });
        return Array.from(set).sort();
    }, [dbItems]);

    // Unique Headings (in_use) across inventory items
    const getAvailableModelsForCategory = (category: string) => {
        const set = new Set<string>();
        dbItems.forEach(item => {
            if (!category || category === 'ALL' || item.category?.trim().toLowerCase() === category.trim().toLowerCase()) {
                if (item.in_use && item.in_use.trim()) {
                    item.in_use.split(',').forEach(tag => {
                        const trimmed = tag.trim();
                        if (trimmed) set.add(trimmed);
                    });
                }
            }
        });
        return Array.from(set).sort();
    };

    // Add New Machine Section
    const handleAddSection = () => {
        const newId = `section-${Date.now()}`;
        setSections(prev => [
            ...prev,
            {
                id: newId,
                machineType: '',
                modelNumber: '',
                items: []
            }
        ]);
        showToast('Added new machine section', 'success');
    };

    // Remove Machine Section
    const handleRemoveSection = (sectionId: string) => {
        if (sections.length === 1) {
            showToast('You must keep at least one machine section', 'error');
            return;
        }
        setSections(prev => prev.filter(s => s.id !== sectionId));
        if (activeSearchSectionId === sectionId) setActiveSearchSectionId(null);
        showToast('Removed machine section', 'success');
    };

    // Update Section Header (Machine Type or Model Number)
    const handleSectionChange = (sectionId: string, field: 'machineType' | 'modelNumber', value: string) => {
        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? { ...sec, [field]: value } : sec)
        );
    };

    // Add Manual Blank Item Row to Section
    const handleAddManualItem = (sectionId: string) => {
        const section = sections.find(s => s.id === sectionId);
        const newRow: QuotationRowItem = {
            rowId: `row-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            name: '',
            size: '',
            model_number: section ? section.modelNumber : '',
            qty: 1,
            unit_price: 0,
            gst_rate: 18,
            margin_rate: 20,
            isDirty: false
        };

        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? { ...sec, items: [...sec.items, newRow] } : sec)
        );
    };

    // Add Item from Inventory DB to Section
    const handleAddItemFromDb = (sectionId: string, dbItem: InventoryItem) => {
        const section = sections.find(s => s.id === sectionId);
        const newRow: QuotationRowItem = {
            rowId: `row-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            inventoryItemId: dbItem._id || dbItem.id,
            name: dbItem.name || '',
            size: dbItem.size || '',
            model_number: dbItem.model_number || dbItem.sku || (section ? section.modelNumber : ''),
            qty: dbItem.current_stock && dbItem.current_stock > 0 ? dbItem.current_stock : 1,
            unit_price: dbItem.unit_price || 0,
            gst_rate: dbItem.gst_rate ?? 18,
            margin_rate: dbItem.margin_rate ?? 20,
            isDirty: false
        };

        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? { ...sec, items: [...sec.items, newRow] } : sec)
        );
        setActiveSearchSectionId(null);
        setItemSearchQuery('');
        showToast(`Added "${dbItem.name}"`, 'success');
    };

    // Remove Item Row
    const handleRemoveItem = (sectionId: string, rowId: string) => {
        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? {
                ...sec,
                items: sec.items.filter(item => item.rowId !== rowId)
            } : sec)
        );
    };

    // Handle Item Field Change
    const handleItemChange = (sectionId: string, rowId: string, field: keyof QuotationRowItem, value: any) => {
        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? {
                ...sec,
                items: sec.items.map(item => item.rowId === rowId ? {
                    ...item,
                    [field]: value,
                    isDirty: true
                } : item)
            } : sec)
        );
    };

    // Save Row Changes Back to Inventory DB (if item originated from DB)
    const handleSaveRowToDb = async (sectionId: string, item: QuotationRowItem) => {
        if (!item.inventoryItemId) return;

        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? {
                ...sec,
                items: sec.items.map(i => i.rowId === item.rowId ? { ...i, isSaving: true } : i)
            } : sec)
        );

        try {
            await updateItem(item.inventoryItemId, {
                size: item.size,
                model_number: item.model_number,
                unit_price: item.unit_price,
                gst_rate: item.gst_rate,
                margin_rate: item.margin_rate
            });

            setSections(prev =>
                prev.map(sec => sec.id === sectionId ? {
                    ...sec,
                    items: sec.items.map(i => i.rowId === item.rowId ? { ...i, isDirty: false, isSaving: false } : i)
                } : sec)
            );
            showToast(`Saved specs & price for "${item.name}" to Inventory DB`, 'success');
        } catch (error: any) {
            console.error('Error saving row to DB:', error);
            setSections(prev =>
                prev.map(sec => sec.id === sectionId ? {
                    ...sec,
                    items: sec.items.map(i => i.rowId === item.rowId ? { ...i, isSaving: false } : i)
                } : sec)
            );
            showToast('Failed to save to DB: ' + (error.message || 'Unknown error'), 'error');
        }
    };

    // Calculate row financial metrics
    const calculateRowMetrics = (item: QuotationRowItem) => {
        const qty = Number(item.qty) || 1;
        const purchasePrice = Number(item.unit_price) || 0;
        const gstRate = Number(item.gst_rate) || 0;
        const marginRate = Number(item.margin_rate) || 0;

        const totalPrice = qty * purchasePrice;
        const marginAmount = totalPrice * (marginRate / 100);

        let gstAmount = 0;
        if (calcFormula === 'base') {
            gstAmount = totalPrice * (gstRate / 100);
        } else {
            gstAmount = (totalPrice + marginAmount) * (gstRate / 100);
        }

        const finalPrice = totalPrice + marginAmount + gstAmount;

        return {
            qty,
            purchasePrice,
            totalPrice,
            gstAmount,
            marginAmount,
            finalPrice
        };
    };

    // Calculate Section Subtotals
    const calculateSectionSubtotal = (items: QuotationRowItem[]) => {
        let totalQty = 0;
        let totalPurchase = 0;
        let totalGst = 0;
        let totalMargin = 0;
        let totalFinal = 0;

        items.forEach(item => {
            const m = calculateRowMetrics(item);
            totalQty += m.qty;
            totalPurchase += m.totalPrice;
            totalGst += m.gstAmount;
            totalMargin += m.marginAmount;
            totalFinal += m.finalPrice;
        });

        return { totalQty, totalPurchase, totalGst, totalMargin, totalFinal };
    };

    // Grand Totals across all sections
    const grandTotals = useMemo(() => {
        let totalQty = 0;
        let totalPurchase = 0;
        let totalGst = 0;
        let totalMargin = 0;
        let totalFinal = 0;

        sections.forEach(sec => {
            const sub = calculateSectionSubtotal(sec.items);
            totalQty += sub.totalQty;
            totalPurchase += sub.totalPurchase;
            totalGst += sub.totalGst;
            totalMargin += sub.totalMargin;
            totalFinal += sub.totalFinal;
        });

        return { totalQty, totalPurchase, totalGst, totalMargin, totalFinal };
    }, [sections, calcFormula]);

    // Print Quotation Sheet
    const handlePrintQuotation = () => {
        if (!customerName.trim()) {
            showToast('Please enter Customer Name before printing quotation', 'warning');
        }
        window.print();
    };

    // Export Quotation to CSV
    const handleExportCSV = () => {
        const headers = ['Machine Section', 'Model Number', 'No.', 'Item Name', 'Size', 'Item Model No', 'QTY', 'Purchase Price (INR)', 'Total Price (INR)', 'GST (%)', 'GST Amount (INR)', 'Margin (%)', 'Margin Amount (INR)', 'Final Selling Price (INR)'];
        const rows: any[] = [];

        sections.forEach(sec => {
            sec.items.forEach((item, idx) => {
                const m = calculateRowMetrics(item);
                rows.push([
                    `"${(sec.machineType || 'General').replace(/"/g, '""')}"`,
                    `"${(sec.modelNumber || '').replace(/"/g, '""')}"`,
                    idx + 1,
                    `"${(item.name || '').replace(/"/g, '""')}"`,
                    `"${(item.size || '').replace(/"/g, '""')}"`,
                    `"${(item.model_number || '').replace(/"/g, '""')}"`,
                    m.qty,
                    m.purchasePrice.toFixed(2),
                    m.totalPrice.toFixed(2),
                    item.gst_rate,
                    m.gstAmount.toFixed(2),
                    item.margin_rate,
                    m.marginAmount.toFixed(2),
                    m.finalPrice.toFixed(2)
                ]);
            });
        });

        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `Quotation_${(customerName || 'Customer').replace(/[^a-zA-Z0-9]/g, '_')}_${quotationDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="min-h-screen bg-slate-50/50 dark:bg-dark-bg text-slate-800 dark:text-dark-text p-4 md:p-8 space-y-6">
            {/* Top Navigation & Action Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-200/80 dark:border-dark-border shadow-sm print:hidden">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/utility-hub')}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold transition-all shadow-sm"
                        title="Back to Utility Hub"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" /> Back
                    </button>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
                                Quotation & Price List Builder
                            </span>
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                            Multi-Machine Quotation Studio
                        </h1>
                        <p className="text-sm font-medium text-slate-500 dark:text-dark-muted mt-0.5">
                            Enter Customer Name, add multiple Machine Models, and manually customize or import items per machine
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 self-start md:self-auto flex-wrap">
                    <button
                        onClick={handleExportCSV}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition-all"
                    >
                        <Icons.Download className="w-4 h-4" /> Export CSV
                    </button>
                    <button
                        onClick={handlePrintQuotation}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-lg shadow-blue-500/20 transition-all"
                    >
                        <Icons.Printer className="w-4 h-4" /> Print Quotation Sheet
                    </button>
                </div>
            </div>

            {/* Print Header ONLY visible when printing (`window.print()`) */}
            <div className="hidden print:block mb-6 border-b-2 border-slate-900 pb-4">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-black text-black tracking-tight">RAJESH ENGINEERING</h1>
                        <p className="text-sm font-semibold text-slate-700 mt-1">Authorized Industrial Manufacturer & Spares Supplier</p>
                        <p className="text-xs font-medium text-slate-600">Email: contact@rajeshengineering.com | GSTIN: 24AAACR1234F1Z1</p>
                    </div>
                    <div className="text-right">
                        <h2 className="text-xl font-bold uppercase tracking-wider text-slate-900">COMMERCIAL QUOTATION</h2>
                        <p className="text-xs font-semibold text-slate-700 mt-0.5">Ref No: <span className="font-bold">{quotationNumber}</span></p>
                        <p className="text-xs font-semibold text-slate-700">Date: <span className="font-bold">{quotationDate}</span></p>
                    </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-300 flex justify-between items-center bg-slate-100 p-3 rounded">
                    <div>
                        <span className="text-xs font-bold uppercase text-slate-500 block">Customer / Consignee:</span>
                        <span className="text-lg font-black text-slate-900">{customerName || 'General Quotation / Open Customer'}</span>
                    </div>
                    <div className="text-right">
                        <span className="text-xs font-bold uppercase text-slate-500 block">Total Machines:</span>
                        <span className="text-base font-bold text-slate-900">{sections.length} Section(s)</span>
                    </div>
                </div>
            </div>

            {/* Quotation Details Header Box (Interactive) */}
            <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-200/80 dark:border-dark-border shadow-sm space-y-4 print:hidden">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {/* Customer Name Input */}
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-dark-muted mb-1.5">
                            Customer Name / Company *
                        </label>
                        <div className="relative">
                            <Icons.Users className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="e.g. M/s ABC Industries Pvt Ltd"
                                value={customerName}
                                onChange={e => setCustomerName(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2.5 text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 shadow-inner"
                            />
                        </div>
                    </div>

                    {/* Quotation Number */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-dark-muted mb-1.5">
                            Quotation Ref No.
                        </label>
                        <input
                            type="text"
                            value={quotationNumber}
                            onChange={e => setQuotationNumber(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500"
                        />
                    </div>

                    {/* Quotation Date */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-dark-muted mb-1.5">
                            Date
                        </label>
                        <input
                            type="date"
                            value={quotationDate}
                            onChange={e => setQuotationDate(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500"
                        />
                    </div>
                </div>

                {/* Margin Formula Setting */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-dark-border/60">
                    <span className="text-xs font-bold text-slate-500 dark:text-dark-muted">
                        ⚙️ Tax & Profit Margin Formula:
                    </span>
                    <div className="flex bg-slate-100 dark:bg-dark-bg p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                        <button
                            type="button"
                            onClick={() => setCalcFormula('base')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                calcFormula === 'base'
                                    ? 'bg-white dark:bg-dark-card text-blue-600 dark:text-blue-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            Base Margin
                        </button>
                        <button
                            type="button"
                            onClick={() => setCalcFormula('compound')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                calcFormula === 'compound'
                                    ? 'bg-white dark:bg-dark-card text-blue-600 dark:text-blue-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            Compound (GST on Margin)
                        </button>
                    </div>
                </div>
            </div>

            {/* Machine Sections List */}
            <div className="space-y-8">
                {sections.map((section, secIndex) => {
                    const availableModels = getAvailableModelsForCategory(section.machineType);
                    const subtotal = calculateSectionSubtotal(section.items);

                    return (
                        <div
                            key={section.id}
                            className="bg-white dark:bg-dark-card rounded-3xl border-2 border-slate-200/90 dark:border-dark-border shadow-md overflow-hidden transition-all"
                        >
                            {/* Section Header: Select Machine & Model No */}
                            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-center gap-3 flex-wrap flex-1">
                                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-black flex items-center justify-center text-sm shadow">
                                        #{secIndex + 1}
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                                        {/* Select Machine Input/Dropdown */}
                                        <div className="flex-1 max-w-xs">
                                            <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                                Select / Enter Machine Type *
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    list={`machine-types-${section.id}`}
                                                    value={section.machineType}
                                                    onChange={e => handleSectionChange(section.id, 'machineType', e.target.value)}
                                                    placeholder="e.g. Grinder, Ribbon Mixer..."
                                                    className="w-full bg-slate-800/80 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
                                                />
                                                <datalist id={`machine-types-${section.id}`}>
                                                    {availableCategories.map(cat => (
                                                        <option key={cat} value={cat} />
                                                    ))}
                                                    <option value="Grinder" />
                                                    <option value="Ribbon Mixer" />
                                                    <option value="Pulverizer" />
                                                    <option value="Juicer Machine" />
                                                </datalist>
                                            </div>
                                        </div>

                                        {/* Select Machine Model No */}
                                        <div className="flex-1 max-w-xs">
                                            <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                                                Select / Enter Machine Model No *
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    list={`machine-models-${section.id}`}
                                                    value={section.modelNumber}
                                                    onChange={e => handleSectionChange(section.id, 'modelNumber', e.target.value)}
                                                    placeholder="e.g. REG-1816, RM-500..."
                                                    className="w-full bg-slate-800/80 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
                                                />
                                                <datalist id={`machine-models-${section.id}`}>
                                                    {availableModels.map(mod => (
                                                        <option key={mod} value={mod} />
                                                    ))}
                                                </datalist>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Remove Section Button */}
                                <div className="flex items-center gap-2 self-end md:self-auto print:hidden">
                                    <button
                                        onClick={() => handleRemoveSection(section.id)}
                                        className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-300 hover:text-white transition-colors text-xs font-bold flex items-center gap-1.5 px-3"
                                        title="Remove this entire machine section"
                                    >
                                        <Icons.Trash className="w-4 h-4" /> Remove Section
                                    </button>
                                </div>
                            </div>

                            {/* Section Items Table */}
                            <div className="p-4 md:p-6 space-y-4">
                                {section.items.length === 0 ? (
                                    <div className="py-12 border-2 border-dashed border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center justify-center text-center">
                                        <Icons.Plus className="w-10 h-10 text-slate-300 dark:text-dark-muted mb-2 animate-bounce" />
                                        <h4 className="text-base font-bold text-slate-800 dark:text-white">
                                            No Items Added Under "{section.machineType || 'This Machine'}" Yet
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 max-w-sm">
                                            Click the buttons below to pick existing spare items from your inventory database or add manual custom rows!
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 dark:bg-dark-bg border-b border-slate-200 dark:border-dark-border text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                                                    <th className="py-3 px-3 w-10 text-center">No.</th>
                                                    <th className="py-3 px-4 min-w-[220px]">Item Name / Description</th>
                                                    <th className="py-3 px-3 w-28">Size</th>
                                                    <th className="py-3 px-3 w-32">Model No</th>
                                                    <th className="py-3 px-2 w-20 text-center">QTY</th>
                                                    <th className="py-3 px-3 w-32 text-right">Purchase Price</th>
                                                    <th className="py-3 px-3 w-32 text-right">Total Price</th>
                                                    <th className="py-3 px-2 w-20 text-center">GST (%)</th>
                                                    <th className="py-3 px-2 w-20 text-center">Margin (%)</th>
                                                    <th className="py-3 px-4 w-36 text-right font-black text-slate-800 dark:text-white">Final Price</th>
                                                    <th className="py-3 px-3 w-24 text-center print:hidden">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/60 text-sm font-medium">
                                                {section.items.map((item, idx) => {
                                                    const m = calculateRowMetrics(item);
                                                    return (
                                                        <tr
                                                            key={item.rowId}
                                                            className={`hover:bg-slate-50 dark:hover:bg-dark-hover/40 transition-colors ${
                                                                item.isDirty ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                                                            }`}
                                                        >
                                                            <td className="py-2.5 px-3 text-center font-bold text-slate-400">
                                                                {idx + 1}
                                                            </td>

                                                            {/* Item Name (Editable) */}
                                                            <td className="py-2.5 px-4">
                                                                <input
                                                                    type="text"
                                                                    value={item.name}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'name', e.target.value)}
                                                                    placeholder="Enter item name..."
                                                                    className="w-full bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-dark-hover dark:focus:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1 text-sm font-bold text-slate-900 dark:text-white transition-all placeholder-slate-300"
                                                                />
                                                                {item.inventoryItemId && (
                                                                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold px-2 block">
                                                                        Linked to Inventory DB
                                                                    </span>
                                                                )}
                                                            </td>

                                                            {/* Size (Editable) */}
                                                            <td className="py-2.5 px-3">
                                                                <input
                                                                    type="text"
                                                                    value={item.size}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'size', e.target.value)}
                                                                    placeholder="—"
                                                                    className="w-full bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-dark-hover dark:focus:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-all text-center placeholder-slate-300"
                                                                />
                                                            </td>

                                                            {/* Model No (Editable) */}
                                                            <td className="py-2.5 px-3">
                                                                <input
                                                                    type="text"
                                                                    value={item.model_number}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'model_number', e.target.value)}
                                                                    placeholder="—"
                                                                    className="w-full bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-dark-hover dark:focus:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 transition-all text-center placeholder-slate-300"
                                                                />
                                                            </td>

                                                            {/* QTY */}
                                                            <td className="py-2.5 px-2">
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    step="1"
                                                                    value={item.qty}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'qty', Math.max(1, parseInt(e.target.value) || 1))}
                                                                    className="w-14 bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border focus:border-blue-500 rounded-lg px-1.5 py-1 text-xs font-bold text-center text-slate-900 dark:text-white mx-auto block"
                                                                />
                                                            </td>

                                                            {/* Purchase Price */}
                                                            <td className="py-2.5 px-3 text-right">
                                                                <div className="flex items-center justify-end gap-1">
                                                                    <span className="text-xs text-slate-400">₹</span>
                                                                    <input
                                                                        type="number"
                                                                        step="any"
                                                                        min="0"
                                                                        value={item.unit_price}
                                                                        onChange={e => handleItemChange(section.id, item.rowId, 'unit_price', parseFloat(e.target.value) || 0)}
                                                                        className="w-20 bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-dark-hover dark:focus:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-1.5 py-1 text-xs font-bold text-right text-slate-800 dark:text-slate-200 transition-all"
                                                                    />
                                                                </div>
                                                            </td>

                                                            {/* Total Price */}
                                                            <td className="py-2.5 px-3 text-right font-bold text-slate-700 dark:text-slate-300">
                                                                ₹{m.totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>

                                                            {/* GST (%) */}
                                                            <td className="py-2.5 px-2 text-center">
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.gst_rate}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'gst_rate', parseFloat(e.target.value) || 0)}
                                                                    className="w-12 bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-1 py-1 text-xs font-bold text-center mx-auto block"
                                                                />
                                                                <div className="text-[10px] text-slate-400 mt-0.5 font-semibold">
                                                                    ₹{m.gstAmount.toFixed(1)}
                                                                </div>
                                                            </td>

                                                            {/* Margin (%) */}
                                                            <td className="py-2.5 px-2 text-center">
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.margin_rate}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'margin_rate', parseFloat(e.target.value) || 0)}
                                                                    className="w-12 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-lg px-1 py-1 text-xs font-bold text-center mx-auto block"
                                                                />
                                                                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5 font-semibold">
                                                                    +₹{m.marginAmount.toFixed(1)}
                                                                </div>
                                                            </td>

                                                            {/* Final Price */}
                                                            <td className="py-2.5 px-4 text-right">
                                                                <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                                                                    ₹{m.finalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                </span>
                                                            </td>

                                                            {/* Actions */}
                                                            <td className="py-2.5 px-3 text-center print:hidden">
                                                                <div className="flex items-center justify-center gap-1.5">
                                                                    {item.inventoryItemId && (
                                                                        <button
                                                                            onClick={() => handleSaveRowToDb(section.id, item)}
                                                                            disabled={!item.isDirty || item.isSaving}
                                                                            title="Save updated specs/price to Inventory DB"
                                                                            className={`p-1.5 rounded-lg transition-all ${
                                                                                item.isDirty
                                                                                    ? 'bg-blue-600 text-white hover:bg-blue-700 shadow'
                                                                                    : 'bg-slate-100 dark:bg-dark-hover text-slate-300 cursor-not-allowed'
                                                                            }`}
                                                                        >
                                                                            <Icons.Check className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleRemoveItem(section.id, item.rowId)}
                                                                        className="p-1.5 rounded-lg bg-red-100 hover:bg-red-500 text-red-600 hover:text-white transition-colors"
                                                                        title="Remove this item row"
                                                                    >
                                                                        <Icons.Trash className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            {/* Section Subtotal Footer */}
                                            <tfoot>
                                                <tr className="bg-slate-100/80 dark:bg-dark-bg/60 border-t border-slate-300 dark:border-dark-border font-bold text-slate-800 dark:text-slate-200">
                                                    <td colSpan={4} className="py-3 px-4 text-right uppercase tracking-wider text-xs text-slate-600 dark:text-slate-300">
                                                        Subtotal ({section.machineType || 'Machine'} — {section.modelNumber || 'Model'}):
                                                    </td>
                                                    <td className="py-3 px-2 text-center text-sm font-black text-blue-600 dark:text-blue-400">
                                                        {subtotal.totalQty}
                                                    </td>
                                                    <td className="py-3 px-3 text-right text-xs text-slate-400">
                                                        —
                                                    </td>
                                                    <td className="py-3 px-3 text-right text-sm">
                                                        ₹{subtotal.totalPurchase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-2 text-center text-xs text-slate-500">
                                                        ₹{subtotal.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-2 text-center text-xs text-emerald-600 dark:text-emerald-400">
                                                        ₹{subtotal.totalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-4 text-right text-base font-black text-emerald-600 dark:text-emerald-400">
                                                        ₹{subtotal.totalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-3 print:hidden"></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                )}

                                {/* Add Items Controls under this Section */}
                                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-dark-border/60 print:hidden">
                                    <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
                                        <button
                                            onClick={() => {
                                                setActiveSearchSectionId(activeSearchSectionId === section.id ? null : section.id);
                                                setItemSearchQuery('');
                                            }}
                                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-bold text-sm transition-all shadow-sm"
                                        >
                                            <Icons.Search className="w-4 h-4" />
                                            + Add Item from Inventory DB
                                        </button>

                                        <button
                                            onClick={() => handleAddManualItem(section.id)}
                                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm transition-all"
                                        >
                                            <Icons.Plus className="w-4 h-4" />
                                            + Add Custom / Manual Row
                                        </button>
                                    </div>

                                    <div className="text-xs font-semibold text-slate-400">
                                        {section.items.length} item(s) in this machine block
                                    </div>
                                </div>

                                {/* Autocomplete Search Dropdown modal/box if open for this section */}
                                {activeSearchSectionId === section.id && (
                                    <div className="mt-3 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-blue-300 dark:border-blue-800 shadow-xl space-y-3 print:hidden animate-in fade-in zoom-in-95">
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
                                                <div className="p-4 text-center text-xs font-bold text-slate-400">Loading DB items...</div>
                                            ) : dbItems.filter(i => {
                                                if (!itemSearchQuery.trim()) return true;
                                                const q = itemSearchQuery.toLowerCase().trim();
                                                return i.name?.toLowerCase().includes(q) || i.sku?.toLowerCase().includes(q) || i.size?.toLowerCase().includes(q);
                                            }).slice(0, 30).map(dbItem => (
                                                <div
                                                    key={dbItem._id || dbItem.id}
                                                    onClick={() => handleAddItemFromDb(section.id, dbItem)}
                                                    className="p-3 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer flex items-center justify-between transition-colors group"
                                                >
                                                    <div>
                                                        <div className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                                                            {dbItem.name}
                                                        </div>
                                                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-dark-muted mt-0.5">
                                                            <span className="font-mono bg-slate-100 dark:bg-dark-bg px-1.5 py-0.5 rounded">{dbItem.sku}</span>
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
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}

                {/* Add Another Machine Section Button */}
                <div className="flex justify-center pt-2 print:hidden">
                    <button
                        onClick={handleAddSection}
                        className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-base shadow-xl shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                        <Icons.Plus className="w-5 h-5 stroke-[3]" />
                        + Add Another Machine Section (e.g. Ribbon Mixer / Spare Group)
                    </button>
                </div>

                {/* Grand Quotation Summary Box */}
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 md:p-8 rounded-3xl shadow-xl border border-slate-700/80 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700 pb-4">
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-wider text-white">
                                Grand Quotation Summary
                            </h3>
                            <p className="text-xs font-medium text-slate-400 mt-0.5">
                                Combined commercial values across all {sections.length} machine section(s) for Customer: <span className="text-white font-bold">{customerName || 'Open Quotation'}</span>
                            </p>
                        </div>
                        <div className="text-right">
                            <span className="text-xs uppercase font-bold text-slate-400 block">Total Items Quantity</span>
                            <span className="text-2xl font-black text-blue-400">{grandTotals.totalQty} units</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center sm:text-left pt-2">
                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-slate-400">Total Purchase Cost</span>
                            <span className="text-lg sm:text-xl font-black text-white mt-1 block">
                                ₹{grandTotals.totalPurchase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>

                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-slate-400">Total GST Tax</span>
                            <span className="text-lg sm:text-xl font-black text-slate-300 mt-1 block">
                                ₹{grandTotals.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>

                        <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                            <span className="block text-[11px] uppercase font-bold text-emerald-400">Total Profit Margin</span>
                            <span className="text-lg sm:text-xl font-black text-emerald-400 mt-1 block">
                                +₹{grandTotals.totalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>

                        <div className="bg-blue-600/30 p-4 rounded-2xl border-2 border-blue-500 flex flex-col justify-center">
                            <span className="block text-xs uppercase font-black text-blue-300 tracking-wider">Final Selling Grand Total</span>
                            <span className="text-xl sm:text-2xl font-black text-white mt-1 block">
                                ₹{grandTotals.totalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    {/* Terms & Signoff (Print Only) */}
                    <div className="hidden print:grid grid-cols-2 gap-8 pt-8 mt-6 border-t border-slate-700 text-xs">
                        <div>
                            <h4 className="font-bold uppercase tracking-wider text-slate-300 mb-1">Commercial Terms & Conditions:</h4>
                            <ul className="list-disc pl-4 text-slate-400 space-y-1">
                                <li>Quotation validity: 15 days from issue date.</li>
                                <li>GST taxes applicable as detailed above (`{calcFormula === 'base' ? 'Base formula' : 'Compound formula'}`).</li>
                                <li>Delivery schedule: Within 3-4 weeks from formal purchase order.</li>
                                <li>Payment terms: 50% advance along with PO, balance against dispatch.</li>
                            </ul>
                        </div>
                        <div className="text-right flex flex-col justify-end">
                            <p className="font-bold uppercase tracking-wider text-white">For RAJESH ENGINEERING</p>
                            <div className="h-16"></div>
                            <p className="font-bold border-t border-slate-600 pt-1 inline-block self-end text-slate-300">Authorized Signatory</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
