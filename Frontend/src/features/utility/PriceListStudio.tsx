'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { useDataCache } from '../../contexts/DataCacheContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import {
    getInventoryItems,
    updateItem,
    invalidateAllInventorySnapshots,
    InventoryItem
} from '../inventory/inventory.service';
import {
    getPriceLists,
    getPriceListById,
    createPriceList,
    updatePriceList,
    deletePriceList,
    ISavedPriceList,
} from '../../services/priceList.service';
import {
    QuotationRowItem,
    MachineSection,
    calculateSectionSubtotal,
} from './types/priceList.types';
import { PriceListPrintViewer } from './components/pricelist/PriceListPrintViewer';
import { PriceListBuilderForm } from './components/pricelist/PriceListBuilderForm';

export type { QuotationRowItem, MachineSection };

export const PriceListStudio: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const { invalidate } = useDataCache();

    // ── Saved Price Lists Management State ──
    const [savedLists, setSavedLists] = useState<ISavedPriceList[]>([]);
    const [isLoadingLists, setIsLoadingLists] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [listToDelete, setListToDelete] = useState<ISavedPriceList | null>(null);

    // ── View State ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [activeListId, setActiveListId] = useState<string | null>(null);
    const [printList, setPrintList] = useState<ISavedPriceList | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // ── Inventory Database Cache ──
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

    // ── Load Saved Price Lists ──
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

    const getOrFetchFullList = async (list: ISavedPriceList): Promise<ISavedPriceList> => {
        if (list.sections && Array.isArray(list.sections)) {
            return list;
        }
        if (!list._id) return list;
        try {
            const full = await getPriceListById(list._id);
            setSavedLists(prev => prev.map(item => (item._id === list._id ? full : item)));
            return full;
        } catch (err) {
            console.error('Error fetching full price list details:', err);
            showToast('Failed to load full price list details', 'error');
            return list;
        }
    };

    const availableCategories = useMemo(() => {
        const set = new Set<string>();
        fleetMachines.forEach(m => {
            if (m.name && m.name.trim()) {
                set.add(m.name.trim());
            }
        });
        return Array.from(set);
    }, [fleetMachines]);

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
                items: [],
            },
        ]);
        setIsFormOpen(true);
    };

    const handleEdit = async (list: ISavedPriceList) => {
        fetchFleetData();
        fetchInventory();
        const fullList = await getOrFetchFullList(list);
        setActiveListId(fullList._id || null);
        setCustomerName(fullList.customer_name || '');
        setLocationName(fullList.location || '');
        setPriceListNo(fullList.price_list_no || `REPL-${Math.floor(100 + Math.random() * 900)}`);
        setPriceListDate(fullList.date || new Date().toISOString().split('T')[0]);
        setSections(
            fullList.sections && fullList.sections.length > 0
                ? fullList.sections.map((sec, secIdx) => ({
                      ...sec,
                      id:
                          sec.id ||
                          `section-${Date.now()}-${secIdx}-${Math.random().toString(36).substring(2, 9)}`,
                      items: (sec.items || []).map((i, itemIdx) => ({
                          ...i,
                          inventoryItemId: i.inventoryItemId || (i as any).item_id,
                          rowId:
                              i.rowId ||
                              `row-${Date.now()}-${secIdx}-${itemIdx}-${Math.random().toString(36).substring(2, 9)}`,
                      })),
                  }))
                : [
                      {
                          id: `section-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                          machineType: 'Grinder',
                          modelNumber: '',
                          items: [],
                      },
                  ]
        );
        setIsFormOpen(true);
    };

    const handleDuplicate = async (list: ISavedPriceList) => {
        fetchFleetData();
        fetchInventory();
        const fullList = await getOrFetchFullList(list);
        setActiveListId(null);
        setCustomerName(fullList.customer_name ? `${fullList.customer_name} (Copy)` : 'Copy');
        setLocationName(fullList.location || '');
        setPriceListNo(`REPL-${Math.floor(100 + Math.random() * 900)}`);
        setPriceListDate(new Date().toISOString().split('T')[0]);
        setSections(
            (fullList.sections || []).map((sec, secIdx) => ({
                ...sec,
                id: `section-${Date.now()}-${secIdx}-${Math.random().toString(36).substring(2, 9)}`,
                items: (sec.items || []).map((i, itemIdx) => ({
                    ...i,
                    inventoryItemId: i.inventoryItemId || (i as any).item_id,
                    rowId: `row-${Date.now()}-${secIdx}-${itemIdx}-${Math.random().toString(36).substring(2, 9)}`,
                    isDirty: false,
                })),
            }))
        );
        setIsFormOpen(true);
    };

    const handleViewPrint = async (list: ISavedPriceList) => {
        const fullList = await getOrFetchFullList(list);
        setPrintList(fullList);
    };

    const handleDeleteConfirm = async () => {
        if (!listToDelete?._id) return;
        try {
            await deletePriceList(listToDelete._id);
            setSavedLists(prev => prev.filter(l => l._id !== listToDelete._id));
            showToast('Price list deleted successfully', 'success');
            setListToDelete(null);
        } catch (error: any) {
            console.error('Error deleting price list:', error);
            showToast('Failed to delete price list: ' + (error.message || 'Unknown error'), 'error');
        }
    };

    const buildPayload = (): Partial<ISavedPriceList> => {
        return {
            customer_name: customerName.trim(),
            location: locationName.trim(),
            price_list_no: priceListNo.trim(),
            date: priceListDate,
            sections: sections.map(sec => ({
                id: sec.id,
                machineType: sec.machineType,
                modelNumber: sec.modelNumber,
                items: sec.items.map(i => ({
                    rowId: i.rowId,
                    inventoryItemId: i.inventoryItemId,
                    name: i.name,
                    size: i.size,
                    model_number: i.model_number,
                    qty: Number(i.qty) || 1,
                    unit_price: Number(i.unit_price) || 0,
                    gst_rate: Number(i.gst_rate) || 0,
                    margin_rate: Number(i.margin_rate) || 0,
                })),
            })),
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
                const totalCount = (saved.sections || []).reduce(
                    (acc, sec) => acc + (sec.items?.length || 0),
                    0
                );
                setSavedLists(prev =>
                    prev.map(item =>
                        item._id === activeListId ? { ...saved, totalItemsCount: totalCount } : item
                    )
                );
                showToast('Price list updated successfully', 'success');
            } else {
                saved = await createPriceList(payload);
                const totalCount = (saved.sections || []).reduce(
                    (acc, sec) => acc + (sec.items?.length || 0),
                    0
                );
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
                const totalCount = (saved.sections || []).reduce(
                    (acc, sec) => acc + (sec.items?.length || 0),
                    0
                );
                setSavedLists(prev =>
                    prev.map(item =>
                        item._id === activeListId ? { ...saved, totalItemsCount: totalCount } : item
                    )
                );
            } else {
                saved = await createPriceList(payload);
                const totalCount = (saved.sections || []).reduce(
                    (acc, sec) => acc + (sec.items?.length || 0),
                    0
                );
                setSavedLists(prev => [{ ...saved, totalItemsCount: totalCount }, ...prev]);
            }
            setIsFormOpen(false);
            setPrintList(saved);
        } catch (error: any) {
            console.error('Error saving & printing price list:', error);
            showToast('Failed to save price list: ' + (error.message || 'Unknown error'), 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddSection = () => {
        const newSec: MachineSection = {
            id: `section-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            machineType: availableCategories[0] || 'Equipment',
            modelNumber: '',
            items: [],
        };
        setSections(prev => [...prev, newSec]);
    };

    const handleRemoveSection = (sectionId: string) => {
        setSections(prev => prev.filter(s => s.id !== sectionId));
    };

    const handleSectionChange = (
        sectionId: string,
        field: 'machineType' | 'modelNumber',
        value: string
    ) => {
        setSections(prev =>
            prev.map(s => {
                if (s.id !== sectionId) return s;
                if (field === 'machineType') {
                    return {
                        ...s,
                        machineType: value,
                        modelNumber: '',
                    };
                }
                return { ...s, [field]: value };
            })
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
            isDirty: false,
        };

        setSections(prev =>
            prev.map(sec => (sec.id === sectionId ? { ...sec, items: [...sec.items, newRow] } : sec))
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
            isDirty: false,
        };

        setSections(prev =>
            prev.map(sec => (sec.id === sectionId ? { ...sec, items: [...sec.items, newRow] } : sec))
        );
        showToast(`Added "${dbItem.name}"`, 'success');
    };

    const handleRemoveItem = (sectionId: string, rowId: string) => {
        setSections(prev =>
            prev.map(sec =>
                sec.id === sectionId
                    ? {
                          ...sec,
                          items: sec.items.filter(item => item.rowId !== rowId),
                      }
                    : sec
            )
        );
    };

    const handleItemChange = (
        sectionId: string,
        rowId: string,
        field: keyof QuotationRowItem,
        value: any
    ) => {
        setSections(prev =>
            prev.map(sec =>
                sec.id === sectionId
                    ? {
                          ...sec,
                          items: sec.items.map(item =>
                              item.rowId === rowId
                                  ? {
                                        ...item,
                                        [field]: value,
                                        isDirty: true,
                                    }
                                  : item
                          ),
                      }
                    : sec
            )
        );
    };

    const handleSaveRowToDb = async (sectionId: string, item: QuotationRowItem) => {
        if (!item.inventoryItemId) return;
        setSections(prev =>
            prev.map(sec =>
                sec.id === sectionId
                    ? {
                          ...sec,
                          items: sec.items.map(i => (i.rowId === item.rowId ? { ...i, isSaving: true } : i)),
                      }
                    : sec
            )
        );

        try {
            const updated = await updateItem(item.inventoryItemId, {
                size: item.size,
                model_number: item.model_number,
                unit_price: item.unit_price,
                gst_rate: item.gst_rate,
                margin_rate: item.margin_rate,
            });

            setDbItems(prev =>
                prev.map(db => (String(db._id) === String(item.inventoryItemId) ? updated : db))
            );
            invalidate('inventory');
            invalidateAllInventorySnapshots();

            setSections(prev =>
                prev.map(sec =>
                    sec.id === sectionId
                        ? {
                              ...sec,
                              items: sec.items.map(i =>
                                  i.rowId === item.rowId ? { ...i, isDirty: false, isSaving: false } : i
                              ),
                          }
                        : sec
                )
            );
            showToast(`Saved specs & price for "${item.name}" to Inventory DB`, 'success');
        } catch (error: any) {
            console.error('Error saving row to DB:', error);
            setSections(prev =>
                prev.map(sec =>
                    sec.id === sectionId
                        ? {
                              ...sec,
                              items: sec.items.map(i =>
                                  i.rowId === item.rowId ? { ...i, isSaving: false } : i
                              ),
                          }
                        : sec
                )
            );
            showToast('Failed to save to DB: ' + (error.message || 'Unknown error'), 'error');
        }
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

    // ── PRINT VIEW ──
    if (printList) {
        return <PriceListPrintViewer printList={printList} onClose={() => setPrintList(null)} />;
    }

    // ── BUILDER VIEW ──
    if (isFormOpen) {
        return (
            <PriceListBuilderForm
                activeListId={activeListId}
                customerName={customerName}
                setCustomerName={setCustomerName}
                locationName={locationName}
                setLocationName={setLocationName}
                priceListNo={priceListNo}
                setPriceListNo={setPriceListNo}
                priceListDate={priceListDate}
                setPriceListDate={setPriceListDate}
                sections={sections}
                availableCategories={availableCategories}
                getAvailableModelsForCategory={getAvailableModelsForCategory}
                dbItems={dbItems}
                isLoadingDb={isLoadingDb}
                isSaving={isSaving}
                grandTotals={grandTotals}
                onCancel={() => setIsFormOpen(false)}
                onSaveOnly={handleSaveOnly}
                onSaveAndPrint={handleSaveAndPrint}
                onSaveRowToDb={handleSaveRowToDb}
                onAddItemFromDb={handleAddItemFromDb}
                onAddManualItem={handleAddManualItem}
                onRemoveItem={handleRemoveItem}
                onItemChange={handleItemChange}
                onSectionChange={handleSectionChange}
                onAddSection={handleAddSection}
                onRemoveSection={handleRemoveSection}
            />
        );
    }

    // ── LANDING / GALLERY VIEW ──
    return (
        <div className="font-['DM_Sans',sans-serif] h-full flex flex-col">
            {/* Header Area */}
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
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search price lists..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all w-64 placeholder:text-slate-400 shadow-sm"
                        />
                    </div>
                    <Button onClick={handleCreateNew} icon={<Icons.Plus className="w-4 h-4" />}>
                        New Price List
                    </Button>
                </div>
            </div>

            {/* Main Content Area */}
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
                                {[1, 2, 3, 4, 5].map(idx => (
                                    <tr key={idx} className="animate-pulse">
                                        <td className="px-5 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20" />
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-40" />
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-24" />
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20 mx-auto" />
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-16 mx-auto" />
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20 mx-auto" />
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="h-6 bg-slate-100 dark:bg-dark-hover rounded w-28 mx-auto" />
                                        </td>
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
                        <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">
                            No Price Lists Found
                        </h3>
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
                                {savedLists
                                    .filter(s => {
                                        if (!searchQuery.trim()) return true;
                                        const search = searchQuery.toLowerCase().trim();
                                        return (
                                            s.price_list_no?.toLowerCase().includes(search) ||
                                            s.customer_name?.toLowerCase().includes(search) ||
                                            s.location?.toLowerCase().includes(search)
                                        );
                                    })
                                    .map(list => {
                                        const totalItemsCount =
                                            list.totalItemsCount !== undefined
                                                ? list.totalItemsCount
                                                : (list.sections || []).reduce(
                                                      (acc, sec) => acc + (sec.items?.length || 0),
                                                      0
                                                  );
                                        const formattedUpdated = list.updatedAt
                                            ? new Date(list.updatedAt).toLocaleDateString('en-IN', {
                                                  day: '2-digit',
                                                  month: 'short',
                                                  year: 'numeric',
                                              })
                                            : list.date || '-';

                                        return (
                                            <tr
                                                key={list._id}
                                                className="border-b border-slate-100 dark:border-dark-card hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors group"
                                            >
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
                                                            <Icons.Printer className="w-3 h-3 shrink-0 text-slate-400" />{' '}
                                                            View / Print
                                                        </button>
                                                        <div className="flex items-center gap-1 w-full">
                                                            <button
                                                                onClick={() => handleEdit(list)}
                                                                className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap transition-all shadow-2xs"
                                                                title="Edit Price List"
                                                            >
                                                                <Icons.Edit className="w-3 h-3 shrink-0 text-slate-400" />{' '}
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => handleDuplicate(list)}
                                                                className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap transition-all shadow-2xs"
                                                                title="Duplicate Price List"
                                                            >
                                                                <Icons.Copy className="w-3 h-3 shrink-0 text-slate-400" />{' '}
                                                                Copy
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
