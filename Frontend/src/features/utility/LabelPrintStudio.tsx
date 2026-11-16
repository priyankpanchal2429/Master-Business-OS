'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { getInventoryItems, InventoryItem } from '../inventory/inventory.service';
import { getVendors, Vendor } from '../vendors/vendor.service';
import { IStickerBatch } from '../../services/stickerBatch.service';
import { useToast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import {
    StudioTab,
    StudioRow,
    GlobalSettings,
    LayoutPreset,
    PrintOrientation,
} from './types/labelPrint.types';
import { PartSearchSelect } from './components/labelprint/PartSearchSelect';
import { SaveOrderModal, SequenceGeneratorModal } from './components/labelprint/LabelPrintModals';
import { LabelPrintPreview } from './components/labelprint/LabelPrintPreview';
import { formatIndianDate } from '../../utils/dateUtils';
import { IndianDateInput } from '../../components/ui/IndianDateInput';

export type { StudioTab, StudioRow };

interface LabelPrintStudioProps {
    onClose?: () => void;
    isEmbedded?: boolean;
    initialBatch?: IStickerBatch | null;
    onSaveBatch?: (batchData: Partial<IStickerBatch>) => Promise<void>;
}

export const LabelPrintStudio: React.FC<LabelPrintStudioProps> = ({
    onClose,
    isEmbedded = false,
    initialBatch = null,
    onSaveBatch,
}) => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<StudioTab>('part-label');

    // Master Database Lookups
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [machines, setMachines] = useState<any[]>([]);
    const [, setLoadingMasterData] = useState(false);
    const [rowSelections, setRowSelections] = useState<
        Record<number, { machineId: string; model: string; modelsList: any[] }>
    >({});

    // Modals
    const [showSequenceModal, setShowSequenceModal] = useState(false);
    const [showSaveModal, setShowSaveModal] = useState(false);
    const [saveBatchName, setSaveBatchName] = useState('');
    const [savingBatch, setSavingBatch] = useState(false);

    // Sequence Generator State
    const [seqTotalBoxes, setSeqTotalBoxes] = useState<number>(5);
    const [seqConsignee, setSeqConsignee] = useState<string>('');
    const [seqPoRef, setSeqPoRef] = useState<string>('');
    const [seqNetWt, setSeqNetWt] = useState<string>('');
    const [seqGrossWt, setSeqGrossWt] = useState<string>('');

    // Global Settings
    const [globalSettings, setGlobalSettings] = useState<GlobalSettings>({
        companyName: localStorage.getItem('settings_org_name') || 'RAJESH ENGINEERING',
        companyAddress: localStorage.getItem('settings_org_address') || '',
        companyPhone: localStorage.getItem('settings_org_phone') || '+91 9925663965',
        mfgDate: new Date().toISOString().split('T')[0],
        showDate: true,
    });

    // Batch Rows per tab
    const [partRows, setPartRows] = useState<StudioRow[]>([
        {
            id: 1,
            customerName: '',
            location: '',
            plantName: '',
            partName: '',
            modelNumber: '',
            qty: 1,
            fontScale: 1.0,
        },
    ]);
    const [boxRows, setBoxRows] = useState<StudioRow[]>([
        {
            id: 1,
            shipTo1: '',
            shipTo2: '',
            boxNumber: 'Box 1 of 1',
            netWeight: '',
            grossWeight: '',
            boxPartQty: '',
            qty: 1,
            fontScale: 1.0,
        },
    ]);

    // Print Settings
    const [orientation, setOrientation] = useState<PrintOrientation>('portrait');
    const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>('1x1');
    const [zoom, setZoom] = useState(60);
    const [globalFontScale, setGlobalFontScale] = useState(1.0);

    const previewRef = useRef<HTMLDivElement>(null);

    // Load master data on mount
    useEffect(() => {
        const fetchMaster = async () => {
            setLoadingMasterData(true);
            try {
                const [items, vList, machinesRes] = await Promise.all([
                    getInventoryItems().catch(() => []),
                    getVendors().catch(() => []),
                    api.get('/machines').then(res => res.data?.data || []).catch(() => []),
                ]);
                setInventoryItems(items);
                setVendors(vList);
                setMachines(machinesRes);
            } catch (err) {
                console.error('Failed to load master database items', err);
            } finally {
                setLoadingMasterData(false);
            }
        };
        fetchMaster();
    }, []);

    // Load initialBatch when editing or cloning
    useEffect(() => {
        if (initialBatch) {
            if (initialBatch.stickerType === 'part-label' || initialBatch.stickerType === 'packing-box') {
                setActiveTab(initialBatch.stickerType);
            }
            if (initialBatch.globalSettings) {
                setGlobalSettings(prev => ({ ...prev, ...initialBatch.globalSettings }));
            }
            if (initialBatch.layoutPreset) {
                setLayoutPreset(initialBatch.layoutPreset as LayoutPreset);
            }
            if (initialBatch.rows && initialBatch.rows.length > 0) {
                if (initialBatch.stickerType === 'part-label') setPartRows(initialBatch.rows as any);
                else if (initialBatch.stickerType === 'packing-box') setBoxRows(initialBatch.rows as any);
            }
        }
    }, [initialBatch]);

    const handleSaveBatch = async () => {
        if (!onSaveBatch) return;
        const name =
            saveBatchName.trim() ||
            `${activeTab.toUpperCase()} Order - ${formatIndianDate(new Date())}`;
        setSavingBatch(true);
        try {
            await onSaveBatch({
                batchName: name,
                stickerType: activeTab,
                customerOrConsignee:
                    activeTab === 'part-label'
                        ? partRows[0]?.customerName || ''
                        : boxRows[0]?.shipTo1 || '',
                layoutPreset,
                globalSettings,
                rows: activeTab === 'part-label' ? partRows : boxRows,
            });
            setShowSaveModal(false);
            setSaveBatchName('');
        } catch (err) {
            console.error('Failed to save order/batch', err);
        } finally {
            setSavingBatch(false);
        }
    };

    // Active rows selector
    const currentRows = useMemo(() => {
        if (activeTab === 'part-label') return partRows;
        return boxRows;
    }, [activeTab, partRows, boxRows]);

    const setCurrentRows = useCallback(
        (updater: (prev: StudioRow[]) => StudioRow[]) => {
            if (activeTab === 'part-label') setPartRows(updater);
            else setBoxRows(updater);
        },
        [activeTab]
    );

    const recalcBoxNumbers = (rows: StudioRow[]): StudioRow[] =>
        rows.map((r, idx) => ({ ...r, boxNumber: `Box ${idx + 1} of ${rows.length}` }));

    const addRow = useCallback(() => {
        setCurrentRows(prev => {
            const lastRow = prev[prev.length - 1] || { id: Date.now(), qty: 1, fontScale: 1.0 };
            const next = [
                ...prev,
                {
                    ...lastRow,
                    id: Date.now(),
                    partName: activeTab === 'part-label' ? '' : lastRow.partName,
                    modelNumber: activeTab === 'part-label' ? '' : lastRow.modelNumber,
                    qty: 1,
                    fontScale: lastRow.fontScale || 1.0,
                },
            ];
            return activeTab === 'packing-box' ? recalcBoxNumbers(next) : next;
        });
    }, [activeTab, setCurrentRows]);

    const updateRow = (id: number, field: keyof StudioRow, value: any) => {
        setCurrentRows(prev => prev.map(r => (r.id === id ? { ...r, [field]: value } : r)));
    };

    const deleteRow = (id: number) => {
        if (currentRows.length > 1) {
            setCurrentRows(prev => {
                const filtered = prev.filter(r => r.id !== id);
                return activeTab === 'packing-box' ? recalcBoxNumbers(filtered) : filtered;
            });
        }
    };

    const duplicateRow = useCallback(
        (row: StudioRow) => {
            setCurrentRows(prev => {
                const next = [...prev, { ...row, id: Date.now() }];
                return activeTab === 'packing-box' ? recalcBoxNumbers(next) : next;
            });
        },
        [activeTab, setCurrentRows]
    );

    const handleGlobalScaleChange = useCallback(
        (val: string) => {
            const newVal = parseFloat(val);
            setGlobalFontScale(newVal);
            setCurrentRows(prev => prev.map(r => ({ ...r, fontScale: newVal })));
        },
        [setCurrentRows]
    );

    const handleGenerateSequence = () => {
        const total = Math.max(1, seqTotalBoxes || 1);
        const newRows: StudioRow[] = [];
        for (let i = 1; i <= total; i++) {
            newRows.push({
                id: Date.now() + i,
                shipTo1: seqConsignee,
                boxNumber: `Box ${i} of ${total}`,
                netWeight: seqNetWt,
                grossWeight: seqGrossWt,
                boxPartItems: [],
                qty: 1,
                fontScale: 1.0,
            });
        }
        setBoxRows(newRows);
        setShowSequenceModal(false);
    };

    const populateFromInventory = (rowId: number, itemId: string) => {
        const item = inventoryItems.find(i => i.id === itemId || i._id === itemId);
        if (!item) return;

        if (activeTab === 'part-label') {
            setCurrentRows(prev =>
                prev.map(r =>
                    r.id === rowId
                        ? {
                              ...r,
                              partName: item.name || '',
                              modelNumber: item.sku || item.hsn_code || '',
                          }
                        : r
                )
            );
        } else if (activeTab === 'packing-box') {
            const imageUrl = (item as any).imageUrl || (item as any).image_url || '';
            setCurrentRows(prev =>
                prev.map(r =>
                    r.id === rowId
                        ? {
                              ...r,
                              boxPartItems: [
                                  ...(r.boxPartItems || []),
                                  { name: item.name || '', qty: '', imageUrl },
                              ],
                              boxPartImageUrl: r.boxPartImageUrl || imageUrl,
                          }
                        : r
                )
            );
        }
    };

    const addPartItem = (rowId: number) => {
        setCurrentRows(prev =>
            prev.map(r =>
                r.id === rowId
                    ? {
                          ...r,
                          boxPartItems: [...(r.boxPartItems || []), { name: '', qty: '' }],
                      }
                    : r
            )
        );
    };

    const updatePartItem = (
        rowId: number,
        idx: number,
        field: 'name' | 'qty',
        value: string
    ) => {
        let imageUrlToSet = '';
        if (field === 'name') {
            const item = inventoryItems.find(
                i => (i.name || '').toLowerCase() === value.toLowerCase()
            );
            if (item) {
                imageUrlToSet = (item as any).imageUrl || (item as any).image_url || '';
            }
        }

        setCurrentRows(prev =>
            prev.map(r => {
                if (r.id !== rowId) return r;
                const updatedItems = (r.boxPartItems || []).map((p, i) => {
                    if (i !== idx) return p;
                    if (field === 'name') {
                        return { ...p, name: value, imageUrl: imageUrlToSet || p.imageUrl };
                    }
                    return { ...p, [field]: value };
                });
                return {
                    ...r,
                    boxPartItems: updatedItems,
                    boxPartImageUrl:
                        field === 'name' && !r.boxPartImageUrl && imageUrlToSet
                            ? imageUrlToSet
                            : r.boxPartImageUrl,
                };
            })
        );
    };

    const removePartItem = (rowId: number, idx: number) => {
        setCurrentRows(prev =>
            prev.map(r =>
                r.id === rowId
                    ? {
                          ...r,
                          boxPartItems: (r.boxPartItems || []).filter((_, i) => i !== idx),
                      }
                    : r
            )
        );
    };

    const handleMachineChange = async (rowId: number, machineId: string) => {
        setRowSelections(prev => ({
            ...prev,
            [rowId]: {
                machineId,
                model: '',
                modelsList: [],
            },
        }));

        const machine = machines.find(m => String(m._id || m.id) === machineId);
        if (machine) {
            if (activeTab === 'packing-box') {
                updateRow(rowId, 'boxMachineName', machine.name);
                updateRow(rowId, 'boxModelNumber', '');
            } else {
                updateRow(rowId, 'partName', machine.name);
            }
        }

        if (machineId) {
            try {
                const res = await api.get(`/machines/${machineId}/models`);
                const models = res.data?.data || [];
                setRowSelections(prev => ({
                    ...prev,
                    [rowId]: {
                        ...(prev[rowId] || {}),
                        modelsList: models,
                    },
                }));
            } catch (err) {
                console.error('Error fetching machine models:', err);
            }
        }
    };

    const handleModelChange = (rowId: number, modelName: string) => {
        setRowSelections(prev => ({
            ...prev,
            [rowId]: {
                ...(prev[rowId] || {}),
                model: modelName,
            },
        }));

        const selection = rowSelections[rowId];
        const machine = machines.find(m => String(m._id || m.id) === selection?.machineId);
        if (machine && modelName) {
            if (activeTab === 'packing-box') {
                updateRow(rowId, 'boxModelNumber', modelName);
            } else {
                updateRow(rowId, 'partName', `${machine.name} - ${modelName}`);
            }
        }
    };

    const getFilteredInventoryItems = (rowId: number) => {
        const selection = rowSelections[rowId];
        if (!selection || !selection.machineId) {
            return inventoryItems;
        }

        const selectedMachine = machines.find(m => String(m._id || m.id) === selection.machineId);
        if (!selectedMachine) return inventoryItems;

        return inventoryItems.filter(item => {
            const categoryMatch =
                (item.category || '').trim().toLowerCase() ===
                (selectedMachine.name || '').trim().toLowerCase();
            if (!categoryMatch) return false;

            if (selection.model) {
                const modelName = selection.model.trim().toLowerCase();
                const modelMatch = (item.model_number || '').trim().toLowerCase() === modelName;
                const tags = (item.in_use || '').split(',').map(t => t.trim().toLowerCase());
                const tagMatch = tags.includes(modelName);
                return modelMatch || tagMatch;
            }

            return true;
        });
    };

    const [isClearQueueConfirmOpen, setIsClearQueueConfirmOpen] = useState(false);

    const clearCurrentQueue = () => {
        setIsClearQueueConfirmOpen(true);
    };

    const handleClearQueueConfirm = () => {
        if (activeTab === 'part-label') {
            setPartRows([
                {
                    id: Date.now(),
                    customerName: '',
                    location: '',
                    plantName: '',
                    partName: '',
                    modelNumber: '',
                    qty: 1,
                    fontScale: 1.0,
                },
            ]);
        } else if (activeTab === 'packing-box') {
            setBoxRows([
                {
                    id: Date.now(),
                    shipTo1: '',
                    shipTo2: '',
                    boxNumber: 'Box 1 of 1',
                    netWeight: '',
                    grossWeight: '',
                    boxPartItems: [],
                    qty: 1,
                    fontScale: 1.0,
                },
            ]);
        }
        setIsClearQueueConfirmOpen(false);
    };

    const getStorageKey = () => `sticker_studio_preset_${activeTab}`;

    const handleSavePreset = () => {
        try {
            const presetStr = JSON.stringify(currentRows);
            localStorage.setItem(getStorageKey(), presetStr);
            showToast(`Preset saved for ${activeTab.toUpperCase()}`, 'success');
        } catch (error) {
            console.error('Failed to save preset', error);
            showToast('Failed to save preset.', 'error');
        }
    };

    const handleLoadPreset = () => {
        try {
            const presetStr = localStorage.getItem(getStorageKey());
            if (!presetStr) {
                showToast(`No saved preset found for ${activeTab.toUpperCase()}`, 'error');
                return;
            }
            const parsed = JSON.parse(presetStr);
            if (Array.isArray(parsed) && parsed.length > 0) {
                setCurrentRows(() => parsed);
                showToast(`Preset loaded!`, 'success');
            } else {
                showToast('Failed to load preset data.', 'error');
            }
        } catch (error) {
            console.error('Failed to load preset', error);
            showToast('Failed to load preset.', 'error');
        }
    };

    // Mouse Wheel Zoom
    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                e.stopPropagation();

                const delta = e.deltaY > 0 ? -5 : 5;
                setZoom(prev => {
                    const next = prev + delta;
                    return Math.min(200, Math.max(10, next));
                });
            }
        };

        const el = previewRef.current;
        if (el) {
            el.addEventListener('wheel', handleWheel, { passive: false });
        }

        return () => {
            if (el) {
                el.removeEventListener('wheel', handleWheel);
            }
        };
    }, []);

    const paginatedLabels = useMemo(() => {
        const all = currentRows.flatMap(row => Array(row.qty).fill(row));
        let perPage = 1;
        if (layoutPreset === '1x2') perPage = 2;
        if (layoutPreset === '2x2') perPage = 4;

        const pages: StudioRow[][] = [];
        for (let i = 0; i < all.length; i += perPage) {
            pages.push(all.slice(i, i + perPage));
        }
        if (pages.length === 0) return [[]];
        return pages;
    }, [currentRows, layoutPreset]);

    const totalStickers = currentRows.reduce((acc, row) => acc + (row.qty || 1), 0);

    return (
        <div
            className={
                isEmbedded
                    ? 'w-full flex flex-col'
                    : 'fixed inset-0 z-[100] flex items-center justify-center p-4'
            }
        >
            {!isEmbedded && (
                <div
                    className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                    onClick={onClose}
                />
            )}

            {/* Save Order Modal */}
            <SaveOrderModal
                isOpen={showSaveModal}
                onClose={() => setShowSaveModal(false)}
                saveBatchName={saveBatchName}
                setSaveBatchName={setSaveBatchName}
                onConfirm={handleSaveBatch}
                savingBatch={savingBatch}
            />

            {/* Sequence Generator Modal */}
            <SequenceGeneratorModal
                isOpen={showSequenceModal}
                onClose={() => setShowSequenceModal(false)}
                seqTotalBoxes={seqTotalBoxes}
                setSeqTotalBoxes={setSeqTotalBoxes}
                seqConsignee={seqConsignee}
                setSeqConsignee={setSeqConsignee}
                seqPoRef={seqPoRef}
                setSeqPoRef={setSeqPoRef}
                seqGrossWt={seqGrossWt}
                setSeqGrossWt={setSeqGrossWt}
                seqNetWt={seqNetWt}
                setSeqNetWt={setSeqNetWt}
                onGenerate={handleGenerateSequence}
            />

            {/* Main Application Window */}
            <div
                className={`bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex flex-col z-10 overflow-hidden shadow-2xl ${
                    isEmbedded
                        ? 'w-full h-[calc(100vh-140px)] rounded-2xl'
                        : 'w-full max-w-7xl h-[92vh] rounded-3xl'
                }`}
            >
                {/* Header Strip */}
                <div className="h-14 border-b border-slate-200 dark:border-dark-border px-5 flex items-center justify-between bg-white dark:bg-dark-card shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                            <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-dark-text">
                                Sticker Studio
                            </h2>
                        </div>

                        {/* Mode Tabs */}
                        <div className="flex bg-slate-100 dark:bg-dark-bg p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                            <button
                                onClick={() => setActiveTab('part-label')}
                                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                                    activeTab === 'part-label'
                                        ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                Part Label
                            </button>
                            <button
                                onClick={() => setActiveTab('packing-box')}
                                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                                    activeTab === 'packing-box'
                                        ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                Outer Packing Box
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Box Sequence Generator Button */}
                        {activeTab === 'packing-box' && (
                            <button
                                onClick={() => setShowSequenceModal(true)}
                                className="px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-bold text-xs flex items-center gap-1.5 transition-colors"
                            >
                                <Icons.List className="w-3.5 h-3.5" /> Auto-Sequence
                            </button>
                        )}

                        {/* Presets */}
                        <div className="flex items-center gap-1 bg-slate-100 dark:bg-dark-bg p-1 rounded-xl border border-slate-200 dark:border-dark-border">
                            <button
                                onClick={handleSavePreset}
                                className="px-2.5 py-1 text-xs font-bold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-dark-card transition-colors flex items-center gap-1"
                                title="Save current batch as a local preset"
                            >
                                <Icons.Save className="w-3.5 h-3.5" /> Save
                            </button>
                            <button
                                onClick={handleLoadPreset}
                                className="px-2.5 py-1 text-xs font-bold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-dark-card transition-colors flex items-center gap-1"
                                title="Load saved preset"
                            >
                                <Icons.Folder className="w-3.5 h-3.5" /> Load
                            </button>
                        </div>

                        {!isEmbedded && (
                            <button
                                onClick={onClose}
                                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                            >
                                <Icons.X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Body Content */}
                <div className="flex-1 flex overflow-hidden">
                    {/* Left Form Panel */}
                    <div className="w-[420px] border-r border-slate-200 dark:border-dark-border flex flex-col bg-slate-50 dark:bg-dark-bg shrink-0">
                        {/* Company Settings Header */}
                        <div className="p-4 border-b border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                    Company / Global Settings
                                </span>
                            </div>
                            <div className="space-y-2">
                                <input
                                    value={globalSettings.companyName}
                                    onChange={e =>
                                        setGlobalSettings({
                                            ...globalSettings,
                                            companyName: e.target.value,
                                        })
                                    }
                                    placeholder="Company Name"
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text font-bold focus:outline-none focus:border-blue-500"
                                />
                                {activeTab === 'part-label' && (
                                    <div className="flex items-center justify-between pt-1">
                                        <IndianDateInput
                                            value={globalSettings.mfgDate}
                                            onChange={e =>
                                                setGlobalSettings({
                                                    ...globalSettings,
                                                    mfgDate: e.target.value,
                                                })
                                            }
                                            className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500 font-mono w-28"
                                        />
                                        <label className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={globalSettings.showDate}
                                                onChange={e =>
                                                    setGlobalSettings({
                                                        ...globalSettings,
                                                        showDate: e.target.checked,
                                                    })
                                                }
                                                className="w-4 h-4 rounded border-slate-350 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                Show Date
                                            </span>
                                        </label>
                                    </div>
                                )}
                                {activeTab === 'packing-box' && (
                                    <div className="space-y-2">
                                        <input
                                            value={globalSettings.companyAddress}
                                            onChange={e =>
                                                setGlobalSettings({
                                                    ...globalSettings,
                                                    companyAddress: e.target.value,
                                                })
                                            }
                                            placeholder="Plot 12, Industrial Area, Ahmedabad"
                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                        />
                                        <input
                                            value={globalSettings.companyPhone}
                                            onChange={e =>
                                                setGlobalSettings({
                                                    ...globalSettings,
                                                    companyPhone: e.target.value,
                                                })
                                            }
                                            placeholder="+91 9925663965"
                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Queue Items */}
                        <div className="flex-1 overflow-y-auto p-4">
                            <div className="flex justify-between items-center mb-3">
                                <h3 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                    {activeTab === 'part-label' && 'Part Labels Queue'}
                                    {activeTab === 'packing-box' && 'Outer Box Stickers Queue'}
                                </h3>
                                <button
                                    onClick={clearCurrentQueue}
                                    className="text-[10px] font-bold text-red-500 hover:underline"
                                >
                                    Clear Queue
                                </button>
                            </div>
                            <div className="space-y-3">
                                {currentRows.map((row, idx) => (
                                    <div
                                        key={row.id}
                                        className="bg-white dark:bg-dark-card rounded-xl p-3.5 border border-slate-200 dark:border-dark-border/60 shadow-sm space-y-2.5"
                                    >
                                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-dark-border/60 pb-2">
                                            <span className="text-[11px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md">
                                                Row #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    onClick={() => duplicateRow(row)}
                                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                                                    title="Duplicate Row"
                                                >
                                                    <Icons.Copy className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => deleteRow(row.id)}
                                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-red-500 transition-colors"
                                                    title="Delete Row"
                                                >
                                                    <Icons.Trash className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Dropdown Selectors */}
                                        <div className="w-full flex flex-col gap-2">
                                            {/* Machine */}
                                            <div className="relative flex items-center w-full">
                                                <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                    <Icons.Tools className="w-3.5 h-3.5" />
                                                </span>
                                                <select
                                                    onChange={e => handleMachineChange(row.id, e.target.value)}
                                                    value={rowSelections[row.id]?.machineId || ''}
                                                    className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate"
                                                >
                                                    <option value="">1st Select Machine...</option>
                                                    {machines.map(m => (
                                                        <option key={m.id || m._id} value={m.id || m._id}>
                                                            {m.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Model */}
                                            <div className="relative flex items-center w-full">
                                                <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                    <Icons.Tag className="w-3.5 h-3.5" />
                                                </span>
                                                <select
                                                    onChange={e => handleModelChange(row.id, e.target.value)}
                                                    value={rowSelections[row.id]?.model || ''}
                                                    disabled={!rowSelections[row.id]?.machineId}
                                                    className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate disabled:opacity-50"
                                                >
                                                    <option value="">2nd Select Model...</option>
                                                    {(rowSelections[row.id]?.modelsList || []).map(m => (
                                                        <option
                                                            key={m._id || m.id || m.model_number}
                                                            value={m.model_number}
                                                        >
                                                            {m.model_number}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Part Name */}
                                            <div className="relative flex items-center w-full">
                                                <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                    <Icons.Inventory className="w-3.5 h-3.5" />
                                                </span>
                                                <select
                                                    onChange={e =>
                                                        populateFromInventory(row.id, e.target.value)
                                                    }
                                                    defaultValue=""
                                                    className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate"
                                                >
                                                    <option value="" disabled>
                                                        3rd Select Part...
                                                    </option>
                                                    {getFilteredInventoryItems(row.id).map(item => (
                                                        <option
                                                            key={item.id || item._id}
                                                            value={item.id || item._id}
                                                        >
                                                            {item.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {/* Part Label Fields */}
                                        {activeTab === 'part-label' && (
                                            <>
                                                <input
                                                    value={row.customerName || ''}
                                                    onChange={e =>
                                                        updateRow(row.id, 'customerName', e.target.value)
                                                    }
                                                    placeholder="Customer Name"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    value={row.location || ''}
                                                    onChange={e =>
                                                        updateRow(row.id, 'location', e.target.value)
                                                    }
                                                    placeholder="Location"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    value={row.partName || ''}
                                                    onChange={e =>
                                                        updateRow(row.id, 'partName', e.target.value)
                                                    }
                                                    placeholder="PART NAME"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 font-bold focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={row.qty}
                                                    onChange={e =>
                                                        updateRow(
                                                            row.id,
                                                            'qty',
                                                            parseInt(e.target.value) || 1
                                                        )
                                                    }
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text text-center focus:outline-none focus:border-blue-500 font-bold"
                                                    placeholder="Qty / Labels to Print"
                                                />
                                            </>
                                        )}

                                        {/* Packing Box Fields */}
                                        {activeTab === 'packing-box' && (
                                            <>
                                                <input
                                                    value={row.shipTo1 || ''}
                                                    onChange={e =>
                                                        updateRow(row.id, 'shipTo1', e.target.value)
                                                    }
                                                    placeholder="Ship To (Line 1) — Customer / Company Name"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 font-bold focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    value={row.shipTo2 || ''}
                                                    onChange={e =>
                                                        updateRow(row.id, 'shipTo2', e.target.value)
                                                    }
                                                    placeholder="Ship To (Line 2) — Address / City / PIN"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                <div className="flex flex-col gap-1.5 bg-slate-50 dark:bg-dark-bg/80 rounded-lg p-2 border border-slate-200 dark:border-dark-border">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                                            Contents / Parts
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => addPartItem(row.id)}
                                                            className="flex items-center gap-0.5 px-2 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded text-[10px] font-bold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                                                        >
                                                            <Icons.Plus className="w-3 h-3" /> Add
                                                        </button>
                                                    </div>
                                                    {(row.boxPartItems || []).length === 0 && (
                                                        <p className="text-[10px] text-slate-400 italic text-center py-0.5">
                                                            Use selector above or click Add.
                                                        </p>
                                                    )}
                                                    {(row.boxPartItems || []).map((item, pIdx) => (
                                                        <div key={pIdx} className="flex gap-1 items-center">
                                                            <PartSearchSelect
                                                                value={item.name}
                                                                onChange={val =>
                                                                    updatePartItem(row.id, pIdx, 'name', val)
                                                                }
                                                                placeholder="Part name..."
                                                                options={getFilteredInventoryItems(
                                                                    row.id
                                                                ).map(inv => ({
                                                                    id: String(
                                                                        inv.id ||
                                                                            inv._id ||
                                                                            Math.random()
                                                                    ),
                                                                    name: inv.name || '',
                                                                }))}
                                                            />
                                                            <input
                                                                value={item.qty}
                                                                onChange={e =>
                                                                    updatePartItem(
                                                                        row.id,
                                                                        pIdx,
                                                                        'qty',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                placeholder="QTY"
                                                                className="w-14 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500 text-center"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => removePartItem(row.id, pIdx)}
                                                                className="text-slate-400 hover:text-red-500 transition-colors p-0.5 shrink-0"
                                                            >
                                                                <Icons.Trash className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={row.qty}
                                                    onChange={e =>
                                                        updateRow(
                                                            row.id,
                                                            'qty',
                                                            parseInt(e.target.value) || 1
                                                        )
                                                    }
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text text-center focus:outline-none focus:border-blue-500"
                                                    placeholder="Print Qty"
                                                />
                                                <div className="grid grid-cols-2 gap-2">
                                                    <input
                                                        value={row.netWeight || ''}
                                                        onChange={e =>
                                                            updateRow(row.id, 'netWeight', e.target.value)
                                                        }
                                                        placeholder="Net Wt (kg)"
                                                        className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                    />
                                                    <input
                                                        value={row.grossWeight || ''}
                                                        onChange={e =>
                                                            updateRow(row.id, 'grossWeight', e.target.value)
                                                        }
                                                        placeholder="Gross Wt (kg)"
                                                        className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                    />
                                                </div>
                                            </>
                                        )}

                                        {/* Font Scale */}
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg rounded px-2 py-1.5 border border-slate-100 dark:border-dark-card">
                                            <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">
                                                {activeTab === 'packing-box'
                                                    ? 'Part Name Size:'
                                                    : 'Font Scale:'}
                                            </span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="7.0"
                                                step="0.1"
                                                value={row.fontScale}
                                                onChange={e =>
                                                    updateRow(
                                                        row.id,
                                                        'fontScale',
                                                        parseFloat(e.target.value)
                                                    )
                                                }
                                                className="flex-1 h-1 accent-blue-600"
                                            />
                                            <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 w-8 text-right">
                                                {(row.fontScale * 100).toFixed(0)}%
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <button
                                onClick={addRow}
                                className="mt-3 w-full py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-dark-border text-slate-500 dark:text-dark-muted font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-dark-hover hover:text-slate-700 dark:hover:text-white transition-colors"
                            >
                                <Icons.Plus className="w-3.5 h-3.5" /> Add Sticker Row
                            </button>
                        </div>
                    </div>

                    {/* Right Panel - Preview */}
                    <LabelPrintPreview
                        activeTab={activeTab}
                        orientation={orientation}
                        setOrientation={setOrientation}
                        layoutPreset={layoutPreset}
                        setLayoutPreset={setLayoutPreset}
                        zoom={zoom}
                        setZoom={setZoom}
                        paginatedLabels={paginatedLabels}
                        globalSettings={globalSettings}
                        totalStickers={totalStickers}
                        previewRef={previewRef}
                        onSaveBatch={onSaveBatch ? () => setShowSaveModal(true) : undefined}
                    />
                </div>
            </div>

            <ConfirmDialog
                isOpen={isClearQueueConfirmOpen}
                title="Clear Queue"
                message="Are you sure you want to clear all rows in this tab and reset to default?"
                confirmLabel="Clear"
                variant="danger"
                onConfirm={handleClearQueueConfirm}
                onCancel={() => setIsClearQueueConfirmOpen(false)}
            />
        </div>
    );
};
