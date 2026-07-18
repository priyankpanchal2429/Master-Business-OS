'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { ChevronLeft, Printer, Minus, Plus, Maximize, Monitor, MessageCircle, Download } from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import { getInventoryItems, updateItem, InventoryItem } from '../inventory/inventory.service';
import {
    getPriceLists,
    getPriceListById,
    createPriceList,
    updatePriceList,
    deletePriceList,
    ISavedPriceList
} from '../../services/priceList.service';

export interface QuotationRowItem {
    rowId: string;
    inventoryItemId?: string;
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
    machineType: string;
    modelNumber: string;
    items: QuotationRowItem[];
}

export const PriceListStudio: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();

    // ── Saved Price Lists Management State ──
    const [savedLists, setSavedLists] = useState<ISavedPriceList[]>([]);
    const [isLoadingLists, setIsLoadingLists] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [listToDelete, setListToDelete] = useState<ISavedPriceList | null>(null);

    // ── View State (Job Card style) ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [activeListId, setActiveListId] = useState<string | null>(null);
    const [printList, setPrintList] = useState<ISavedPriceList | null>(null);
    const [printZoom, setPrintZoom] = useState<number>(1);
    const [isSaving, setIsSaving] = useState(false);

    // ── Inventory Database Cache (for builder autocomplete) ──
    const [dbItems, setDbItems] = useState<InventoryItem[]>([]);
    const [isLoadingDb, setIsLoadingDb] = useState(false);

    // ── Fleet Machines & Models from Machines Page ──
    const [fleetMachines, setFleetMachines] = useState<any[]>([]);
    const [fleetModelsMap, setFleetModelsMap] = useState<Record<string, any[]>>({});

    // ── Builder Form State ──
    const [customerName, setCustomerName] = useState<string>('');
    const [locationName, setLocationName] = useState<string>('');
    const [priceListNo, setPriceListNo] = useState<string>('');
    const [priceListDate, setPriceListDate] = useState<string>('');
    const [sections, setSections] = useState<MachineSection[]>([]);
    const [activeSearchSectionId, setActiveSearchSectionId] = useState<string | null>(null);
    const [itemSearchQuery, setItemSearchQuery] = useState<string>('');

    // ── Load Saved Price Lists & Fleet Machines ──
    const fetchLists = async () => {
        setIsLoadingLists(true);
        try {
            const data = await getPriceLists();
            setSavedLists(data);
        } catch (error: any) {
            console.error('Error fetching price lists:', error);
            showToast('Failed to load saved price lists', 'error');
        } finally {
            setIsLoadingLists(false);
        }
    };

    const fetchFleetData = async () => {
        if (fleetMachines.length > 0 && Object.keys(fleetModelsMap).length > 0) return;
        try {
            const res = await api.get('/machines');
            const machinesData = res.data.data || [];
            setFleetMachines(machinesData);

            const modelsMap: Record<string, any[]> = {};
            await Promise.all(
                machinesData.map(async (m: any) => {
                    try {
                        const modRes = await api.get(`/machines/${m._id}/models`);
                        const mods = modRes.data.data || [];
                        modelsMap[m.name] = mods;
                        modelsMap[m.name.trim()] = mods;
                        modelsMap[m.name.trim().toLowerCase()] = mods;
                        modelsMap[m._id] = mods;
                    } catch (err) {
                        console.error(err);
                    }
                })
            );
            setFleetModelsMap(modelsMap);
        } catch (err) {
            console.error('Error loading machines from Machines page:', err);
        }
    };

    useEffect(() => {
        fetchLists();
    }, []);

    // ── Load Inventory Database when builder opens ──
    const fetchInventory = async () => {
        if (dbItems.length > 0) return;
        setIsLoadingDb(true);
        try {
            const data = await getInventoryItems();
            setDbItems(data);
        } catch (error: any) {
            console.error('Error loading inventory database:', error);
            showToast('Failed to load inventory for autocomplete', 'error');
        } finally {
            setIsLoadingDb(false);
        }
    };

    // ── On-Demand Full Details Loader ──
    const getOrFetchFullList = async (list: ISavedPriceList): Promise<ISavedPriceList> => {
        if (list.sections && Array.isArray(list.sections)) {
            return list;
        }
        if (!list._id) return list;
        try {
            const full = await getPriceListById(list._id);
            setSavedLists(prev => prev.map(item => item._id === list._id ? full : item));
            return full;
        } catch (err) {
            console.error('Error fetching full price list details:', err);
            showToast('Failed to load full price list details', 'error');
            return list;
        }
    };

    // ── Unique Categories (Only show machines added on Machines Page) ──
    const availableCategories = useMemo(() => {
        const set = new Set<string>();
        fleetMachines.forEach(m => {
            if (m.name && m.name.trim()) {
                set.add(m.name.trim());
            }
        });
        return Array.from(set);
    }, [fleetMachines]);

    // ── Models across Machines Page (Only show models added under this specific machine) ──
    const getAvailableModelsForCategory = (category: string) => {
        const set = new Set<string>();
        const catTrimmed = category?.trim() || '';
        const catLower = catTrimmed.toLowerCase();

        const fleetModels = fleetModelsMap[catTrimmed] || fleetModelsMap[catLower] || [];
        fleetModels.forEach(m => {
            if (m.model_number && m.model_number.trim()) {
                set.add(m.model_number.trim());
            }
        });

        return Array.from(set);
    };

    // ── Handle Open Builder for New List ──
    const handleCreateNew = () => {
        fetchFleetData();
        fetchInventory();
        setActiveListId(null);
        setCustomerName('');
        setLocationName('');
        setPriceListNo(`REPL-${Math.floor(100 + Math.random() * 900)}`);
        setPriceListDate(new Date().toISOString().split('T')[0]);
        setSections([
            {
                id: `section-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                machineType: 'Grinder',
                modelNumber: 'REG-1816',
                items: []
            }
        ]);
        setIsFormOpen(true);
    };

    // ── Handle Open Builder for Edit ──
    const handleEdit = async (list: ISavedPriceList) => {
        fetchFleetData();
        fetchInventory();
        const fullList = await getOrFetchFullList(list);
        setActiveListId(fullList._id || null);
        setCustomerName(fullList.customer_name || '');
        setLocationName(fullList.location || '');
        setPriceListNo(fullList.price_list_no || `REPL-${Math.floor(100 + Math.random() * 900)}`);
        setPriceListDate(fullList.date || new Date().toISOString().split('T')[0]);
        setSections(fullList.sections && fullList.sections.length > 0 ? fullList.sections.map((sec, secIdx) => ({
            ...sec,
            id: sec.id || `section-${Date.now()}-${secIdx}-${Math.random().toString(36).substring(2, 9)}`,
            items: (sec.items || []).map((i, itemIdx) => ({
                ...i,
                inventoryItemId: i.inventoryItemId || (i as any).item_id,
                rowId: i.rowId || `row-${Date.now()}-${secIdx}-${itemIdx}-${Math.random().toString(36).substring(2, 9)}`
            }))
        })) : [
            {
                id: `section-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                machineType: 'Grinder',
                modelNumber: '',
                items: []
            }
        ]);
        setIsFormOpen(true);
    };

    // ── Handle Duplicate List ──
    const handleDuplicate = async (list: ISavedPriceList) => {
        fetchFleetData();
        fetchInventory();
        const fullList = await getOrFetchFullList(list);
        setActiveListId(null);
        setCustomerName(fullList.customer_name ? `${fullList.customer_name} (Copy)` : 'Copy');
        setLocationName(fullList.location || '');
        setPriceListNo(`REPL-${Math.floor(100 + Math.random() * 900)}`);
        setPriceListDate(new Date().toISOString().split('T')[0]);
        setSections((fullList.sections || []).map((sec, secIdx) => ({
            ...sec,
            id: `section-${Date.now()}-${secIdx}-${Math.random().toString(36).substring(2, 9)}`,
            items: (sec.items || []).map((i, itemIdx) => ({
                ...i,
                inventoryItemId: i.inventoryItemId || (i as any).item_id,
                rowId: `row-${Date.now()}-${secIdx}-${itemIdx}-${Math.random().toString(36).substring(2, 9)}`,
                isDirty: false
            }))
        })));
        setIsFormOpen(true);
        showToast('Duplicated list into builder. Review and save.', 'info');
    };

    // ── Handle View / Print Preview ──
    const handleViewPrint = async (list: ISavedPriceList) => {
        const fullList = await getOrFetchFullList(list);
        setPrintList(fullList);
    };

    // ── Handle Delete List ──
    const handleDeleteConfirm = async () => {
        if (!listToDelete || !listToDelete._id) return;
        try {
            const deletedId = listToDelete._id;
            await deletePriceList(deletedId);
            showToast('Price list deleted successfully', 'success');
            setListToDelete(null);
            setSavedLists(prev => prev.filter(item => item._id !== deletedId));
        } catch (error: any) {
            console.error('Error deleting price list:', error);
            showToast('Failed to delete price list', 'error');
        }
    };

    // ── Builder Actions (Save & Save+Print) ──
    const buildPayload = (): Partial<ISavedPriceList> => {
        return {
            price_list_no: priceListNo.trim() || `REPL-${Date.now()}`,
            customer_name: customerName.trim(),
            location: locationName.trim(),
            date: priceListDate || new Date().toISOString().split('T')[0],
            sections: sections.map(sec => ({
                id: sec.id,
                machineType: sec.machineType,
                modelNumber: sec.modelNumber,
                items: (sec.items || []).map(item => ({
                    rowId: item.rowId || `row-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                    item_id: item.inventoryItemId || (item as any).item_id || '',
                    name: item.name || '',
                    size: item.size || '',
                    model_number: item.model_number || '',
                    qty: Number(item.qty) || 1,
                    purchasePrice: Number(item.unit_price) || 0,
                    unit_price: Number(item.unit_price) || 0,
                    gst_rate: Number(item.gst_rate) || 18,
                    margin_rate: Number(item.margin_rate) || 20
                }))
            }))
        };
    };

    const handleSaveOnly = async () => {
        if (!customerName.trim()) {
            showToast('Please enter Customer Name', 'warning');
            return;
        }
        setIsSaving(true);
        try {
            const payload = buildPayload();
            let saved: ISavedPriceList;
            if (activeListId) {
                saved = await updatePriceList(activeListId, payload);
                const totalCount = (saved.sections || []).reduce((acc, sec) => acc + (sec.items?.length || 0), 0);
                setSavedLists(prev => prev.map(item => item._id === activeListId ? { ...saved, totalItemsCount: totalCount } : item));
                showToast('Price list updated successfully', 'success');
            } else {
                saved = await createPriceList(payload);
                const totalCount = (saved.sections || []).reduce((acc, sec) => acc + (sec.items?.length || 0), 0);
                setSavedLists(prev => [{ ...saved, totalItemsCount: totalCount }, ...prev]);
                showToast('New price list created successfully', 'success');
            }
            setIsFormOpen(false);
        } catch (error: any) {
            console.error('Error saving price list:', error);
            showToast('Failed to save price list: ' + (error.message || 'Unknown error'), 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveAndPrint = async () => {
        if (!customerName.trim()) {
            showToast('Please enter Customer Name', 'warning');
            return;
        }
        setIsSaving(true);
        try {
            const payload = buildPayload();
            let saved: ISavedPriceList;
            if (activeListId) {
                saved = await updatePriceList(activeListId, payload);
                const totalCount = (saved.sections || []).reduce((acc, sec) => acc + (sec.items?.length || 0), 0);
                setSavedLists(prev => prev.map(item => item._id === activeListId ? { ...saved, totalItemsCount: totalCount } : item));
                showToast('Price list updated and ready for print', 'success');
            } else {
                saved = await createPriceList(payload);
                const totalCount = (saved.sections || []).reduce((acc, sec) => acc + (sec.items?.length || 0), 0);
                setSavedLists(prev => [{ ...saved, totalItemsCount: totalCount }, ...prev]);
                showToast('Price list created and ready for print', 'success');
            }
            setIsFormOpen(false);
            setPrintList(saved);
        } catch (error: any) {
            console.error('Error saving price list:', error);
            showToast('Failed to save price list', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    // ── Builder Section & Item Row Management ──
    const handleAddSection = () => {
        setSections(prev => [
            ...prev,
            {
                id: `section-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                machineType: '',
                modelNumber: '',
                items: []
            }
        ]);
        showToast('Added new machine section', 'success');
    };

    const handleRemoveSection = (sectionId: string) => {
        if (sections.length === 1) {
            showToast('You must keep at least one machine section', 'error');
            return;
        }
        setSections(prev => prev.filter(s => s.id !== sectionId));
        if (activeSearchSectionId === sectionId) setActiveSearchSectionId(null);
        showToast('Removed machine section', 'success');
    };

    const handleSectionChange = (sectionId: string, field: 'machineType' | 'modelNumber', value: string) => {
        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? { ...sec, [field]: value } : sec)
        );
    };

    const handleAddManualItem = (sectionId: string) => {
        const section = sections.find(s => s.id === sectionId);
        const newRow: QuotationRowItem = {
            rowId: `row-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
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

    const handleAddItemFromDb = (sectionId: string, dbItem: InventoryItem) => {
        const section = sections.find(s => s.id === sectionId);
        const newRow: QuotationRowItem = {
            rowId: `row-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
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

    const handleRemoveItem = (sectionId: string, rowId: string) => {
        setSections(prev =>
            prev.map(sec => sec.id === sectionId ? {
                ...sec,
                items: sec.items.filter(item => item.rowId !== rowId)
            } : sec)
        );
    };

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

    // ── Row Financial Metrics (Standard / Base formula without compound option) ──
    const calculateRowMetrics = (item: QuotationRowItem) => {
        const qty = Number(item.qty) || 1;
        const purchasePrice = Number(item.unit_price) || 0;
        const gstRate = Number(item.gst_rate) || 0;
        const marginRate = Number(item.margin_rate) || 0;

        const totalPrice = qty * purchasePrice;
        const marginAmount = totalPrice * (marginRate / 100);
        const gstAmount = totalPrice * (gstRate / 100);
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

    const grandTotals = useMemo(() => {
        let totalQty = 0;
        let totalPurchase = 0;
        let totalGst = 0;
        let totalMargin = 0;
        let totalFinal = 0;

        sections.forEach(sec => {
            const sub = calculateSectionSubtotal(sec.items || []);
            totalQty += sub.totalQty;
            totalPurchase += sub.totalPurchase;
            totalGst += sub.totalGst;
            totalMargin += sub.totalMargin;
            totalFinal += sub.totalFinal;
        });

        return { totalQty, totalPurchase, totalGst, totalMargin, totalFinal };
    }, [sections]);

    const inputCls = 'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all';

    // ── PRINT VIEW RENDERER (WYSIWYG A4 Paginated) ──
    if (printList) {
        // ── A4 Page Layout Constants (at 96 DPI) ──
        const A4 = {
            WIDTH: '210mm',
            HEIGHT: '297mm',
            PADDING: '10mm', // 10mm = 1cm margins
            PRINTABLE_HEIGHT_PX: 1045, // 297mm minus 1cm margins (277mm) mapped to px at ~96dpi
            HEADER_H: 75,              // Company info + customer block
            THEAD_H: 22,               // Table column header row
            BANNER_H: 26,              // Machine section banner row
            ITEM_H: 22,                // Product item data row
            SUBTOTAL_H: 22,            // Section subtotal row
            SUMMARY_H: 70,             // Grand total summary block
            FOOTER_H: 24,              // Page footer (page number + timestamp)
        };

        // ── Compute Grand Totals ──
        let printTotalQty = 0;
        let printTotalPurchase = 0;
        let printTotalGst = 0;
        let printTotalMargin = 0;
        let printTotalFinal = 0;

        (printList.sections || []).forEach(sec => {
            const sub = calculateSectionSubtotal(sec.items || []);
            printTotalQty += sub.totalQty;
            printTotalPurchase += sub.totalPurchase;
            printTotalGst += sub.totalGst;
            printTotalMargin += sub.totalMargin;
            printTotalFinal += sub.totalFinal;
        });

        const printTimestamp = new Date().toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit', hour12: true
        });

        // ── Build Flat Row List from all sections ──
        type PageRow =
            | { type: 'banner'; height: number; secIdx: number; machineType: string; modelNumber: string; itemCount: number }
            | { type: 'item'; height: number; globalIndex: number; item: QuotationRowItem; metrics: { qty: number; purchasePrice: number; totalPrice: number; gstAmount: number; marginAmount: number; finalPrice: number } }
            | { type: 'subtotal'; height: number; sub: { totalQty: number; totalFinal: number } };

        const allRows: PageRow[] = [];
        let globalItemIndex = 0;

        (printList.sections || []).forEach((sec, secIdx) => {
            const sub = calculateSectionSubtotal(sec.items || []);

            allRows.push({
                type: 'banner',
                height: A4.BANNER_H,
                secIdx,
                machineType: sec.machineType || 'General Equipment',
                modelNumber: sec.modelNumber || '',
                itemCount: sec.items?.length || 0,
            });

            (sec.items || []).forEach((item) => {
                globalItemIndex++;
                allRows.push({
                    type: 'item',
                    height: A4.ITEM_H,
                    globalIndex: globalItemIndex,
                    item,
                    metrics: calculateRowMetrics(item),
                });
            });

            allRows.push({
                type: 'subtotal',
                height: A4.SUBTOTAL_H,
                sub: { totalQty: sub.totalQty, totalFinal: sub.totalFinal },
            });
        });

        // ── Paginate: assign rows to pages ──
        interface PageDef {
            rows: PageRow[];
            hasSummary: boolean;
        }

        const pages: PageDef[] = [];
        let currentPageRows: PageRow[] = [];
        const baseBudget = A4.PRINTABLE_HEIGHT_PX - A4.HEADER_H - A4.FOOTER_H;
        let remainingHeight = baseBudget;

        for (const row of allRows) {
            let rowCost = row.height;

            if (currentPageRows.length === 0) {
                rowCost += A4.THEAD_H;
            } else {
                if (row.type === 'banner') {
                    rowCost += A4.THEAD_H;
                }
            }

            if (rowCost > remainingHeight) {
                pages.push({ rows: currentPageRows, hasSummary: false });
                currentPageRows = [];
                remainingHeight = baseBudget;
                rowCost = row.height + A4.THEAD_H;
            }

            currentPageRows.push(row);
            remainingHeight -= rowCost;
        }

        if (remainingHeight >= A4.SUMMARY_H) {
            pages.push({ rows: currentPageRows, hasSummary: true });
        } else {
            pages.push({ rows: currentPageRows, hasSummary: false });
            pages.push({ rows: [], hasSummary: true }); 
        }

        const totalPages = pages.length;

        // ── Render Helpers ──

        /** Company header + customer info — rendered on every page */
        const renderPageHeader = () => (
            <div className="mb-2 shrink-0">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-black text-slate-900 tracking-tight leading-tight">RAJESH ENGINEERING</h1>
                        <p className="text-[9px] font-semibold text-slate-600">Specialized in Poultry and Cattle Feed Machinery</p>
                        <p className="text-[9px] text-slate-500">Near M.K. Patel High School, Opp. Tulsi Fules, Madhi, Surali, Gujarat 394340</p>
                    </div>
                    <div className="text-right">
                        <span className="text-[8px] font-black uppercase text-blue-600 tracking-wider block">PRICE LIST / QUOTATION</span>
                        <span className="text-sm font-black text-slate-900 font-mono block">{printList.price_list_no}</span>
                        <span className="text-[9px] font-semibold text-slate-600 block">Date: {printList.date}</span>
                    </div>
                </div>
                <div className="flex gap-4 mt-2 p-3 bg-slate-50/50 border border-slate-200 rounded-xl">
                    <div className="flex-1">
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Customer Name</span>
                        <span className="text-[11px] font-bold text-slate-900 block">{printList.customer_name}</span>
                    </div>
                    <div className="flex-1 text-right">
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Site Location</span>
                        <span className="text-[11px] font-bold text-slate-900 block">{printList.location || 'N/A'}</span>
                    </div>
                </div>
            </div>
        );

        const renderTableHead = () => null;

        /** Group row items by machine section and render them in separate cleanly-bordered tables */
        const renderPageGroups = (pageRows: PageRow[]) => {
            const groups: { banner: PageRow | null; rows: PageRow[] }[] = [];
            let currentGroup: { banner: PageRow | null; rows: PageRow[] } | null = null;

            pageRows.forEach((row) => {
                if (row.type === 'banner') {
                    if (currentGroup) groups.push(currentGroup);
                    currentGroup = { banner: row, rows: [] };
                } else {
                    if (!currentGroup) {
                        currentGroup = { banner: null, rows: [] };
                    }
                    currentGroup.rows.push(row);
                }
            });
            if (currentGroup) groups.push(currentGroup);

            return groups.map((group, gIdx) => {
                return (
                    <div key={gIdx} className="mb-4 last:mb-0">
                        {group.banner && group.banner.type === 'banner' && (
                            <div className="py-1.5 px-3 bg-[#1E293B] text-white rounded-lg flex items-center justify-between mb-2">
                                <span className="text-[10px] font-bold">
                                    {group.banner.secIdx + 1}. Machine Section: {group.banner.machineType} {group.banner.modelNumber ? `(${group.banner.modelNumber})` : ''}
                                </span>
                                <span className="font-normal text-slate-300 text-[9px]">{group.banner.itemCount} items</span>
                            </div>
                        )}
                        
                        <table className="w-full text-left border border-collapse border-slate-200 table-fixed">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="py-1 px-2 border-b border-slate-200 w-[5%] text-center text-[8px] uppercase tracking-wider text-slate-500 font-bold">No.</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[40%] text-left text-[8px] uppercase tracking-wider text-slate-500 font-bold">Item Description</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[13%] text-left text-[8px] uppercase tracking-wider text-slate-500 font-bold">Size / Specs</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[6%] text-center text-[8px] uppercase tracking-wider text-slate-500 font-bold">Qty</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">Unit Price</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">GST</th>
                                    <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">Final Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {group.rows.map((r, rIdx) => {
                                    if (r.type === 'item') {
                                        const m = r.metrics;
                                        return (
                                            <tr key={`i-${r.globalIndex}-${rIdx}`}>
                                                <td className="py-1 px-2 border-b border-slate-200 text-center font-bold text-slate-800 text-[9px]">{r.globalIndex}</td>
                                                <td className="py-1 px-2 border-b border-slate-200 font-bold text-slate-900 text-[9px]">{r.item.name}</td>
                                                <td className="py-1 px-2 border-b border-slate-200 text-slate-500 text-[9px]">{r.item.size || '-'}</td>
                                                <td className="py-1 px-2 border-b border-slate-200 text-center font-bold text-slate-800 text-[9px]">{m.qty}</td>
                                                <td className="py-1 px-2 border-b border-slate-200 text-right text-[9px] text-slate-600">₹{m.purchasePrice.toFixed(2)}</td>
                                                <td className="py-1 px-2 border-b border-slate-200 text-right text-[9px] text-slate-600">{r.item.gst_rate}% (₹{m.gstAmount.toFixed(2)})</td>
                                                <td className="py-1 px-2 border-b border-slate-200 text-right font-black text-slate-900 text-[9px]">₹{m.finalPrice.toFixed(2)}</td>
                                            </tr>
                                        );
                                    }
                                    if (r.type === 'subtotal') {
                                        return (
                                            <tr key={`s-${rIdx}`} className="bg-slate-50/30">
                                                <td colSpan={3} className="py-1.5 px-2 text-right text-slate-500 font-bold text-[8px] uppercase">Section Subtotal:</td>
                                                <td className="py-1.5 px-2 text-center font-black text-slate-800 text-[9px]">{r.sub.totalQty}</td>
                                                <td colSpan={2} className="py-1.5 px-2 text-right text-slate-500 font-bold text-[8px] uppercase">Total + Margin + GST:</td>
                                                <td className="py-1.5 px-2 text-right text-emerald-700 font-black text-[9px]">₹{r.sub.totalFinal.toFixed(2)}</td>
                                            </tr>
                                        );
                                    }
                                    return null;
                                })}
                            </tbody>
                        </table>
                    </div>
                );
            });
        };

        /** Grand total summary block — appears only on the last page */
        const renderSummary = () => (
            <div className="bg-[#1E293B] text-white p-4 rounded-xl flex items-center justify-between mt-4">
                <div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block mb-1">Grand Quotation Total</span>
                    <span className="text-2xl font-black text-white block">₹{printTotalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex gap-6 text-right pr-2">
                    <div>
                        <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Total Items</span>
                        <span className="font-bold text-white text-xs">{printTotalQty} units</span>
                    </div>
                    <div>
                        <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Base Cost</span>
                        <span className="font-bold text-slate-300 text-xs">₹{printTotalPurchase.toFixed(2)}</span>
                    </div>
                    <div>
                        <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Total GST</span>
                        <span className="font-bold text-slate-300 text-xs">₹{printTotalGst.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        );

        /** Page footer with page number and print timestamp */
        const renderPageFooter = (pageNum: number) => (
            <div className="flex items-center justify-between text-[8px] text-slate-400 pt-2 border-t border-slate-200 mt-auto shrink-0">
                <span>Rajesh Engineering — Confidential Quotation</span>
                <span className="font-bold text-slate-500">Page {pageNum} of {totalPages}</span>
                <span>Printed: {printTimestamp}</span>
            </div>
        );

        return (
            <div className="font-['DM_Sans',sans-serif] bg-slate-200 dark:bg-slate-800 min-h-screen print:bg-white print:min-h-0">
                {/* Override @page margin for WYSIWYG — page div padding IS the margin */}
                <style>{`
                    @media print {
                        @page { size: A4 portrait; margin: 0 !important; }
                        body { background: white !important; }
                    }
                `}</style>

                {/* ── Screen-only Toolbar ── */}
                <div className="max-w-5xl mx-auto py-6 px-4 print:hidden sticky top-0 z-50">
                    <div className="flex flex-wrap items-center justify-between bg-white/90 backdrop-blur-md p-3 rounded-2xl border border-slate-200 shadow-[0_4px_20px_rgba(0,0,0,0.05)] gap-4">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                            <button onClick={() => { setPrintList(null); setPrintZoom(1); }} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition-all text-sm">
                                <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline">Back</span>
                            </button>
                            
                            <div className="w-px h-6 bg-slate-200 mx-1 sm:mx-2"></div>
                            
                            {/* Zoom Controls */}
                            <button onClick={() => setPrintZoom(z => Math.max(0.2, z - 0.1))} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors" title="Zoom Out">
                                <Minus className="w-4 h-4" />
                            </button>
                            <span className="text-xs font-bold text-slate-600 w-12 text-center select-none">{Math.round(printZoom * 100)}%</span>
                            <button onClick={() => setPrintZoom(z => Math.min(2, z + 0.1))} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors" title="Zoom In">
                                <Plus className="w-4 h-4" />
                            </button>
                            
                            <div className="w-px h-6 bg-slate-200 mx-1 sm:mx-2 hidden md:block"></div>
                            
                            <button onClick={() => setPrintZoom(1)} className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors" title="Fit to Page (100%)">
                                <Maximize className="w-3.5 h-3.5" /> Fit Page
                            </button>
                            <button onClick={() => {
                                const a4Px = 794; 
                                const padding = 64; 
                                setPrintZoom(Math.min(2, (window.innerWidth - padding) / a4Px));
                            }} className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors" title="Fit to Width">
                                <Monitor className="w-3.5 h-3.5" /> Fit Width
                            </button>
                        </div>
                        
                        <div className="flex items-center gap-2 sm:gap-3">
                            <button onClick={() => {
                                const text = `Quotation from RAJESH ENGINEERING\nPrice List No: ${printList.price_list_no}\nTotal Amount: ₹${printTotalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                                window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
                            }} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 font-bold transition-all text-sm" title="Share via WhatsApp">
                                <MessageCircle className="w-4 h-4" /> <span className="hidden lg:inline">WhatsApp</span>
                            </button>
                            
                            <button onClick={() => {
                                setTimeout(() => window.print(), 100);
                            }} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition-all text-sm" title="Download PDF">
                                <Download className="w-4 h-4" /> <span className="hidden lg:inline">Save PDF</span>
                            </button>
                            
                            <button onClick={() => {
                                setTimeout(() => window.print(), 100);
                            }} className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-bold shadow-sm transition-all text-sm" title="Print Document">
                                <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Print</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── A4 Pages (stacked vertically) ── */}
                <div className="flex justify-center w-full print:block">
                    <div 
                        className="transition-all duration-200 ease-out print:!w-auto print:!mx-0"
                        style={{ width: `calc(210mm * ${printZoom})` }}
                    >
                        <div 
                            className="flex flex-col gap-8 pb-12 print:gap-0 print:pb-0 origin-top-left transition-transform duration-200 ease-out print:!transform-none"
                            style={{ transform: `scale(${printZoom})`, width: A4.WIDTH }}
                        >
                    {pages.map((page, pageIdx) => (
                        <div
                            key={pageIdx}
                            className="pl-a4-page bg-white shadow-[0_2px_20px_rgba(0,0,0,0.15)] print:shadow-none"
                            style={{
                                width: A4.WIDTH,
                                height: A4.HEIGHT,
                                padding: A4.PADDING,
                                boxSizing: 'border-box' as const,
                            }}
                        >
                            <div className="flex flex-col h-full">
                                {/* Page Header (repeats on every page) */}
                                {renderPageHeader()}

                                {/* Section tables */}
                                {page.rows.length > 0 && renderPageGroups(page.rows)}

                                {/* Flex spacer — pushes summary + footer to page bottom */}
                                <div className="flex-grow" />

                                {/* Summary — only on the last page, anchored to bottom */}
                                {page.hasSummary && renderSummary()}

                                {/* Page Footer */}
                                {renderPageFooter(pageIdx + 1)}
                            </div>
                        </div>
                    ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── BUILDER VIEW RENDERER ──
    if (isFormOpen) {
        const totalSelectedItems = sections.reduce((sum, s) => sum + (s.items?.length || 0), 0);
        const totalSelectedQty = grandTotals.totalQty;

        return (
            <div className="flex flex-col h-full w-full gap-5 font-['DM_Sans',sans-serif]">
                {/* Header matching Job Card Form */}
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 p-2">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setIsFormOpen(false)}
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
                            onClick={() => setIsFormOpen(false)}
                            className="px-5 py-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors font-bold rounded-xl shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSaveOnly}
                            disabled={isSaving || !customerName.trim()}
                            className="bg-slate-800 hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2"
                        >
                            {isSaving ? <><Icons.Loader className="w-4 h-4 animate-spin" /> Saving...</> : <><Icons.Check className="w-4 h-4" /> Save</>}
                        </button>
                        <button
                            onClick={handleSaveAndPrint}
                            disabled={isSaving || !customerName.trim()}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2"
                        >
                            <Icons.Printer className="w-4 h-4" /> Save & Print
                        </button>
                    </div>
                </header>

                {/* Customer Details Strip matching Job Card */}
                <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden shrink-0">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg flex items-center gap-2">
                        <Icons.Users className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Customer & Quotation Details</span>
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
                            <input
                                type="date"
                                value={priceListDate}
                                onChange={e => setPriceListDate(e.target.value)}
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

                                    {/* Machine & Model Selector Drop Boxes */}
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg p-1.5 rounded-xl border border-slate-200 dark:border-dark-border">
                                            <span className="text-xs font-bold text-slate-500 px-2">Machine:</span>
                                            <select
                                                value={availableCategories.includes(section.machineType) ? section.machineType : (section.machineType ? '__custom_machine__' : '')}
                                                onChange={e => handleSectionChange(section.id, 'machineType', e.target.value)}
                                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 w-44 shadow-2xs cursor-pointer"
                                            >
                                                <option value="">Select Machine...</option>
                                                {availableCategories.map((cat, idx) => (
                                                    <option key={idx} value={cat}>{cat}</option>
                                                ))}
                                                { !availableCategories.includes(section.machineType) && section.machineType && section.machineType !== '__custom_machine__' && (
                                                    <option value={section.machineType}>{section.machineType}</option>
                                                )}
                                                <option value="__custom_machine__">+ Other / Custom Machine...</option>
                                            </select>
                                            { (section.machineType === '__custom_machine__' || (!availableCategories.includes(section.machineType) && section.machineType !== '')) && (
                                                <input
                                                    type="text"
                                                    placeholder="Type Custom Machine..."
                                                    value={section.machineType === '__custom_machine__' ? '' : section.machineType}
                                                    onChange={e => handleSectionChange(section.id, 'machineType', e.target.value)}
                                                    autoFocus
                                                    className="bg-white dark:bg-dark-card border border-blue-400 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100 w-36 animate-in fade-in"
                                                />
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg p-1.5 rounded-xl border border-slate-200 dark:border-dark-border">
                                            <span className="text-xs font-bold text-slate-500 px-2">Model No:</span>
                                            <select
                                                value={availableModels.includes(section.modelNumber) ? section.modelNumber : (section.modelNumber ? '__custom_model__' : '')}
                                                onChange={e => handleSectionChange(section.id, 'modelNumber', e.target.value)}
                                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 w-44 shadow-2xs cursor-pointer font-mono"
                                            >
                                                <option value="">Select Model No...</option>
                                                {availableModels.map((m, idx) => (
                                                    <option key={idx} value={m}>{m}</option>
                                                ))}
                                                { !availableModels.includes(section.modelNumber) && section.modelNumber && section.modelNumber !== '__custom_model__' && (
                                                    <option value={section.modelNumber}>{section.modelNumber}</option>
                                                )}
                                                <option value="__custom_model__">+ Other / Custom Model No...</option>
                                            </select>
                                            { (section.modelNumber === '__custom_model__' || (!availableModels.includes(section.modelNumber) && section.modelNumber !== '')) && (
                                                <input
                                                    type="text"
                                                    placeholder="Type Custom Model..."
                                                    value={section.modelNumber === '__custom_model__' ? '' : section.modelNumber}
                                                    onChange={e => handleSectionChange(section.id, 'modelNumber', e.target.value)}
                                                    autoFocus
                                                    className="bg-white dark:bg-dark-card border border-blue-400 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100 w-36 font-mono animate-in fade-in"
                                                />
                                            )}
                                        </div>

                                        {sections.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSection(section.id)}
                                                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors font-bold text-xs"
                                                title="Remove this Machine Section"
                                            >
                                                <Icons.Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Items Table */}
                                {(!section.items || section.items.length === 0) ? (
                                    <div className="py-8 text-center bg-slate-50/50 dark:bg-dark-bg/30 rounded-2xl border border-dashed border-slate-200 dark:border-dark-border/60">
                                        <p className="text-xs font-bold text-slate-400">No items added to this machine section yet.</p>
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
                                                onClick={() => handleAddManualItem(section.id)}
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
                                                    <th className="py-3 px-4 w-[140px] text-right font-bold text-slate-900 dark:text-white">Final Price (₹)</th>
                                                    <th className="py-3 px-3 w-[70px] text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                                {section.items.map((item, idx) => {
                                                    const m = calculateRowMetrics(item);
                                                    const isLinkedToDb = Boolean(item.inventoryItemId);

                                                    return (
                                                        <tr key={item.rowId} className="hover:bg-slate-50/70 dark:hover:bg-dark-hover/50 transition-colors group">
                                                            <td className="py-2.5 px-2 text-center text-slate-400 font-bold">
                                                                {idx + 1}
                                                            </td>

                                                            <td className="py-2.5 px-3">
                                                                <div className="flex items-center gap-1.5">
                                                                    <input
                                                                        type="text"
                                                                        value={item.name}
                                                                        onChange={e => handleItemChange(section.id, item.rowId, 'name', e.target.value)}
                                                                        placeholder="Item Name"
                                                                        className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:bg-white dark:focus:bg-dark-card transition-all"
                                                                    />
                                                                    {isLinkedToDb && (
                                                                        <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" title="Linked to Inventory DB" />
                                                                    )}
                                                                </div>
                                                            </td>

                                                            <td className="py-2.5 px-2">
                                                                <input
                                                                    type="text"
                                                                    value={item.size}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'size', e.target.value)}
                                                                    placeholder="Size"
                                                                    className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs focus:bg-white dark:focus:bg-dark-card transition-all"
                                                                />
                                                            </td>


                                                            <td className="py-2.5 px-2">
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    value={item.qty}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'qty', Number(e.target.value))}
                                                                    onFocus={e => e.target.select()}
                                                                    className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs font-bold text-center focus:bg-white dark:focus:bg-dark-card transition-all"
                                                                />
                                                            </td>

                                                            <td className="py-2.5 px-2">
                                                                <input
                                                                    type="number"
                                                                    step="0.01"
                                                                    value={item.unit_price}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'unit_price', Number(e.target.value))}
                                                                    onFocus={e => e.target.select()}
                                                                    className="w-full bg-slate-100 dark:bg-dark-bg border border-transparent focus:border-blue-400 rounded-lg px-2 py-1.5 text-xs font-bold text-right focus:bg-white dark:focus:bg-dark-card transition-all"
                                                                />
                                                            </td>

                                                            <td className="py-2.5 px-2 text-right font-bold text-slate-800 dark:text-slate-200">
                                                                ₹{m.totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>

                                                            <td className="py-2.5 px-2">
                                                                <select
                                                                    value={item.gst_rate}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'gst_rate', Number(e.target.value))}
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
                                                                ₹{m.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>

                                                            <td className="py-2.5 px-2">
                                                                <input
                                                                    type="number"
                                                                    step="0.1"
                                                                    value={item.margin_rate}
                                                                    onChange={e => handleItemChange(section.id, item.rowId, 'margin_rate', Number(e.target.value))}
                                                                    onFocus={e => e.target.select()}
                                                                    className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-transparent focus:border-emerald-400 rounded-lg px-2 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 text-center transition-all"
                                                                />
                                                            </td>

                                                            <td className="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                                                                +₹{m.marginAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>

                                                            <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white text-sm">
                                                                ₹{m.finalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>

                                                            <td className="py-2.5 px-3 text-center">
                                                                <div className="flex items-center justify-center gap-1">
                                                                    {isLinkedToDb && item.isDirty && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSaveRowToDb(section.id, item)}
                                                                            disabled={item.isSaving}
                                                                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg font-bold text-[10px]"
                                                                            title="Save updated specs & price back to Inventory DB"
                                                                        >
                                                                            {item.isSaving ? '...' : <Icons.Save className="w-3.5 h-3.5" />}
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRemoveItem(section.id, item.rowId)}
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
                                                    <td colSpan={3} className="py-3 px-4 text-right text-slate-500 uppercase tracking-wider text-[11px]">
                                                        Subtotal for {section.machineType || 'Section'}:
                                                    </td>
                                                    <td className="py-3 px-2 text-center text-slate-900 dark:text-white font-black">
                                                        {subtotal.totalQty}
                                                    </td>
                                                    <td className="py-3 px-2 text-right text-slate-700 dark:text-slate-300">
                                                        ₹{subtotal.totalPurchase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-2"></td>
                                                    <td></td>
                                                    <td className="py-3 px-2 text-right text-xs text-slate-500">
                                                        ₹{subtotal.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td></td>
                                                    <td className="py-3 px-2 text-right text-xs text-emerald-600 dark:text-emerald-400">
                                                        ₹{subtotal.totalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-3 px-4 text-right text-base font-black text-emerald-600 dark:text-emerald-400">
                                                        ₹{subtotal.totalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td></td>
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
                                        {(section.items || []).length} item(s) in this machine block
                                    </div>
                                </div>

                                {/* Autocomplete Search Dropdown modal/box */}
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
                        );
                    })}

                    {/* Add Another Machine Section Button */}
                    <div className="flex justify-center pt-2">
                        <button
                            onClick={handleAddSection}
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
                                    Combined values across all {sections.length} machine section(s) for Customer: <span className="text-white font-bold">{customerName || 'Open Price List'}</span>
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
                    </div>
                </div>
            </div>
        );
    }

    // ── LANDING PAGE (TABLE / LIST VIEW matching Job Card style) ──
    return (
        <div className="font-['DM_Sans',sans-serif] h-full flex flex-col">
            {/* Header Area exactly matching Job Card */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 px-2">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/utility-hub')}
                        className="w-10 h-10 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
                        title="Back to Utility Hub"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                        Price Lists
                    </h1>
                </div>
                {/* Controls */}
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search price lists..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all w-64 placeholder:text-slate-400 shadow-sm"
                        />
                    </div>
                    <Button
                        onClick={handleCreateNew}
                        icon={<Icons.Plus className="w-4 h-4" />}
                    >
                        New Price List
                    </Button>
                </div>
            </div>

            {/* Main Content Area matching Job Card */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-card shadow-2xs flex flex-col h-auto overflow-hidden">
                {isLoadingLists ? (
                    <div className="w-full">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white dark:bg-dark-card text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-dark-border">
                                <tr>
                                    <th className="px-5 py-3.5 font-semibold text-left w-[13%]">Price List No.</th>
                                    <th className="px-5 py-3.5 font-semibold w-[24%]">Customer Name</th>
                                    <th className="px-5 py-3.5 font-semibold w-[16%]">Location</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[11%]">Date</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[11%]">Total Items</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[12%]">Last Updated</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[165px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {[1, 2, 3, 4, 5].map((idx) => (
                                    <tr key={idx} className="animate-pulse">
                                        <td className="px-5 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20"></div></td>
                                        <td className="px-5 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-40"></div></td>
                                        <td className="px-5 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-24"></div></td>
                                        <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20 mx-auto"></div></td>
                                        <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-16 mx-auto"></div></td>
                                        <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20 mx-auto"></div></td>
                                        <td className="px-4 py-4"><div className="h-6 bg-slate-100 dark:bg-dark-hover rounded w-28 mx-auto"></div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : savedLists.length === 0 ? (
                    <div className="p-16 text-center">
                        <div className="w-16 h-16 bg-slate-50 dark:bg-dark-bg rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-200 dark:border-dark-border shadow-sm">
                            <Icons.List className="w-8 h-8 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">No Price Lists Found</h3>
                        <p className="text-slate-500 dark:text-dark-muted text-sm mb-6 max-w-sm mx-auto">
                            You haven't saved any price lists yet. Click the button above to create your first quotation or price list.
                        </p>
                        <button
                            onClick={handleCreateNew}
                            className="bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 px-4 py-2 rounded-lg font-bold text-sm transition-colors border border-slate-200 dark:border-dark-border shadow-sm"
                        >
                            Create First Price List
                        </button>
                    </div>
                ) : (
                    <div className="w-full">
                        <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                            <thead className="bg-white dark:bg-dark-card text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-dark-border">
                                <tr>
                                    <th className="px-5 py-3.5 font-semibold text-left w-[13%]">Price List No.</th>
                                    <th className="px-5 py-3.5 font-semibold w-[24%]">Customer Name</th>
                                    <th className="px-5 py-3.5 font-semibold w-[16%]">Location</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[11%]">Date</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[11%]">Total Items</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[12%]">Last Updated</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[165px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {savedLists.filter(s => {
                                    if (!searchQuery.trim()) return true;
                                    const search = searchQuery.toLowerCase().trim();
                                    return (
                                        s.price_list_no?.toLowerCase().includes(search) ||
                                        s.customer_name?.toLowerCase().includes(search) ||
                                        s.location?.toLowerCase().includes(search)
                                    );
                                }).map(list => {
                                    const totalItemsCount = list.totalItemsCount !== undefined ? list.totalItemsCount : (list.sections || []).reduce((acc, sec) => acc + (sec.items?.length || 0), 0);
                                    const formattedUpdated = list.updatedAt ? new Date(list.updatedAt).toLocaleDateString('en-IN', {
                                        day: '2-digit', month: 'short', year: 'numeric'
                                    }) : (list.date || '-');

                                    return (
                                        <tr key={list._id} className="border-b border-slate-100 dark:border-dark-card hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors group">
                                            <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-dark-text text-[13px] font-mono">
                                                {list.price_list_no}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="font-semibold text-slate-900 dark:text-dark-text text-[14px] group-hover:text-blue-600 transition-colors">
                                                    {list.customer_name}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5 font-medium text-slate-600 dark:text-slate-300 text-[13px]">
                                                {list.location || '-'}
                                            </td>
                                            <td className="px-4 py-3.5 text-[13px] font-medium text-center text-slate-600 dark:text-dark-muted">
                                                {list.date}
                                            </td>
                                            <td className="px-4 py-3.5 text-[13px] font-bold text-center text-blue-600 dark:text-blue-400">
                                                {totalItemsCount} items
                                            </td>
                                            <td className="px-4 py-3.5 text-[12px] font-medium text-center text-slate-500 dark:text-dark-muted">
                                                {formattedUpdated}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <div className="flex flex-col gap-1 w-full max-w-[155px] mx-auto">
                                                    <button
                                                        onClick={() => handleViewPrint(list)}
                                                        className="w-full px-3 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11.5px] flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-2xs"
                                                        title="View / Print Preview"
                                                    >
                                                        <Icons.Printer className="w-3 h-3 shrink-0 text-slate-400" /> View / Print
                                                    </button>
                                                    <div className="flex items-center gap-1 w-full">
                                                        <button
                                                            onClick={() => handleEdit(list)}
                                                            className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap transition-all shadow-2xs"
                                                            title="Edit Price List"
                                                        >
                                                            <Icons.Edit className="w-3 h-3 shrink-0 text-slate-400" /> Edit
                                                        </button>
                                                        <button
                                                            onClick={() => handleDuplicate(list)}
                                                            className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap transition-all shadow-2xs"
                                                            title="Duplicate Price List"
                                                        >
                                                            <Icons.Copy className="w-3 h-3 shrink-0 text-slate-400" /> Copy
                                                        </button>
                                                        <button
                                                            onClick={() => setListToDelete(list)}
                                                            className="px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 dark:text-dark-text flex items-center justify-center transition-all shadow-2xs shrink-0"
                                                            title="Delete Price List"
                                                        >
                                                            <Icons.Trash className="w-3 h-3 shrink-0" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Delete Confirmation Dialog */}
            <ConfirmDialog
                isOpen={!!listToDelete}
                title="Delete Price List?"
                message={`Are you sure you want to delete "${listToDelete?.price_list_no} (${listToDelete?.customer_name})"? This action cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={handleDeleteConfirm}
                onCancel={() => setListToDelete(null)}
            />
        </div>
    );
};
