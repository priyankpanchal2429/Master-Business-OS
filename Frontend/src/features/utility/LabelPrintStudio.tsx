'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { LabelRenderer } from './LabelRenderer';
import { PackingBoxRenderer } from './PackingBoxRenderer';
import { getInventoryItems, InventoryItem } from '../inventory/inventory.service';
import { getVendors, Vendor } from '../vendors/vendor.service';
import { IStickerBatch } from '../../services/stickerBatch.service';
import { useToast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import api from '../../services/api';

// --- Types ---
export type StudioTab = 'part-label' | 'packing-box';

export interface StudioRow {
    id: number;
    qty: number;
    fontScale: number;

    // Part Label fields
    customerName?: string;
    location?: string;
    plantName?: string;
    partName?: string;
    modelNumber?: string;

    // Packing Box fields
    shipTo1?: string;       // Ship To line 1
    shipTo2?: string;       // Ship To line 2
    boxNumber?: string;
    netWeight?: string;
    boxPartItems?: { name: string; qty: string; imageUrl?: string }[];  // Multiple parts with individual QTYs
    grossWeight?: string;
    // Box contents (machine → model → part)
    boxMachineName?: string;
    boxModelNumber?: string;
    boxPartContents?: string;
    boxPartQty?: string;
    boxPartImageUrl?: string;

    // Packing Item fields
    partNumber?: string;
    description?: string;
    quantity?: string;
    lotNumber?: string;
    boxReference?: string;
    qcStatus?: string;
    packedBy?: string;
}

interface GlobalSettings {
    companyName: string;
    companyAddress: string;
    companyPhone: string;
    mfgDate: string;
    showDate: boolean;
}

// --- Icons ---
const PlusIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
);

const TrashIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);

const CopyIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

const ZoomInIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
    </svg>
);

const ZoomOutIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const CloseIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const SequenceIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
    </svg>
);

const SaveIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
        <polyline points="17 21 17 13 7 13 7 21" strokeWidth={2} />
        <polyline points="7 3 7 8 15 8" strokeWidth={2} />
    </svg>
);

const FolderIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
    </svg>
);

const BoxIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" strokeWidth={2} />
        <line x1="12" y1="22.08" x2="12" y2="12" strokeWidth={2} />
    </svg>
);

const BuildingIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21h18M3 7v1a3 3 0 006 0V7m0 1a3 3 0 006 0V7m0 1a3 3 0 006 0V7H3l2 10h14l2-10H3z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 21v-6a2 2 0 012-2h2a2 2 0 012 2v6" />
    </svg>
);

const MachineIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);

const ModelIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const PartSearchSelect = ({ value, onChange, options, placeholder }: { value: string, onChange: (val: string) => void, options: { id: string | number, name: string }[], placeholder: string }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                if (isOpen && search && search !== value) {
                    onChange(search);
                }
                setIsOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [search, value, onChange, isOpen]);

    const displayValue = isOpen ? search : value;
    
    const filteredOptions = options.filter(o => 
        (o.name || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div ref={wrapperRef} className="relative flex-1">
            <div className="relative">
                <input
                    type="text"
                    value={displayValue}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        if (!isOpen) setIsOpen(true);
                    }}
                    onFocus={() => {
                        setSearch(value);
                        setIsOpen(true);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (search) onChange(search);
                            setIsOpen(false);
                            setSearch('');
                        }
                    }}
                    placeholder={placeholder}
                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500 font-bold pr-6"
                />
                <button
                    type="button"
                    onClick={() => {
                        if (!isOpen) setSearch(value);
                        setIsOpen(!isOpen);
                    }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                    <svg className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
            </div>
            
            {isOpen && (
                <div className="absolute z-[100] w-full mt-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {filteredOptions.length > 0 ? (
                        filteredOptions.map(opt => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                    onChange(opt.name);
                                    setSearch('');
                                    setIsOpen(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors border-b border-slate-50 dark:border-dark-border last:border-0"
                            >
                                {opt.name}
                            </button>
                        ))
                    ) : (
                        <div className="px-3 py-2 text-xs text-slate-400 italic text-center">
                            {search ? 'Press Enter to use custom name' : 'No matching parts'}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

interface LabelPrintStudioProps {
    onClose?: () => void;
    isEmbedded?: boolean;
    initialBatch?: IStickerBatch | null;
    onSaveBatch?: (batchData: Partial<IStickerBatch>) => Promise<void>;
}

export const LabelPrintStudio: React.FC<LabelPrintStudioProps> = ({ onClose, isEmbedded = false, initialBatch = null, onSaveBatch }) => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<StudioTab>('part-label');

    // Master Database Lookups
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [machines, setMachines] = useState<any[]>([]);
    const [loadingMasterData, setLoadingMasterData] = useState(false);
    const [rowSelections, setRowSelections] = useState<Record<number, { machineId: string; model: string; modelsList: any[] }>>({});

    // Auto-Generate Sequence Modal
    const [showSequenceModal, setShowSequenceModal] = useState(false);
    const [showSaveModal, setShowSaveModal] = useState(false);
    const [saveBatchName, setSaveBatchName] = useState('');
    const [savingBatch, setSavingBatch] = useState(false);

    const [seqTotalBoxes, setSeqTotalBoxes] = useState<number>(5);
    const [seqConsignee, setSeqConsignee] = useState<string>('');
    const [seqPoRef, setSeqPoRef] = useState<string>('');
    const [seqNetWt, setSeqNetWt] = useState<string>('');
    const [seqGrossWt, setSeqGrossWt] = useState<string>('');
    const [seqFragile, setSeqFragile] = useState(true);
    const [seqKeepDry, setSeqKeepDry] = useState(true);
    const [seqSideUp, setSeqSideUp] = useState(true);

    // Global Settings
    const [globalSettings, setGlobalSettings] = useState<GlobalSettings>({
        companyName: localStorage.getItem('settings_org_name') || 'RAJESH ENGINEERING',
        companyAddress: localStorage.getItem('settings_org_address') || '',
        companyPhone: localStorage.getItem('settings_org_phone') || '+91 9925663965',
        mfgDate: new Date().toISOString().split('T')[0],
        showDate: true
    });

    // Batch Rows per tab
    const [partRows, setPartRows] = useState<StudioRow[]>([
        { id: 1, customerName: '', location: '', plantName: '', partName: '', modelNumber: '', qty: 1, fontScale: 1.0 }
    ]);
    const [boxRows, setBoxRows] = useState<StudioRow[]>([
        { id: 1, shipTo1: '', shipTo2: '', boxNumber: 'Box 1 of 1', netWeight: '', grossWeight: '', boxPartQty: '', qty: 1, fontScale: 1.0 }
    ]);

    // Print Settings
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [layoutPreset, setLayoutPreset] = useState<'1x1' | '1x2' | '2x2'>('1x1');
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
                    api.get('/machines').then(res => res.data?.data || []).catch(() => [])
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
            if (initialBatch.globalSettings) setGlobalSettings(prev => ({ ...prev, ...initialBatch.globalSettings }));
            if (initialBatch.layoutPreset) setLayoutPreset(initialBatch.layoutPreset);
            if (initialBatch.rows && initialBatch.rows.length > 0) {
                if (initialBatch.stickerType === 'part-label') setPartRows(initialBatch.rows as any);
                else if (initialBatch.stickerType === 'packing-box') setBoxRows(initialBatch.rows as any);
            }
        }
    }, [initialBatch]);

    const handleSaveBatch = async () => {
        if (!onSaveBatch) return;
        const name = saveBatchName.trim() || `${activeTab.toUpperCase()} Order - ${new Date().toLocaleDateString()}`;
        setSavingBatch(true);
        try {
            await onSaveBatch({
                batchName: name,
                stickerType: activeTab,
                customerOrConsignee: activeTab === 'part-label' ? partRows[0]?.customerName || '' : boxRows[0]?.shipTo1 || '',
                layoutPreset,
                globalSettings,
                rows: activeTab === 'part-label' ? partRows : boxRows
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

    const setCurrentRows = useCallback((updater: (prev: StudioRow[]) => StudioRow[]) => {
        if (activeTab === 'part-label') setPartRows(updater);
        else setBoxRows(updater);
    }, [activeTab]);

    // --- Helpers ---

    /** Recalculates all box row boxNumbers to "Box N of TOTAL" */
    const recalcBoxNumbers = (rows: StudioRow[]): StudioRow[] =>
        rows.map((r, idx) => ({ ...r, boxNumber: `Box ${idx + 1} of ${rows.length}` }));

    const addRow = useCallback(() => {
        setCurrentRows(prev => {
            const lastRow = prev[prev.length - 1] || { id: Date.now(), qty: 1, fontScale: 1.0 };
            const next = [...prev, {
                ...lastRow,
                id: Date.now(),
                partName: activeTab === 'part-label' ? '' : lastRow.partName,
                modelNumber: activeTab === 'part-label' ? '' : lastRow.modelNumber,
                qty: 1,
                fontScale: lastRow.fontScale || 1.0
            }];
            return activeTab === 'packing-box' ? recalcBoxNumbers(next) : next;
        });
    }, [activeTab, setCurrentRows]);

    const updateRow = (id: number, field: keyof StudioRow, value: any) => {
        setCurrentRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
    };

    const deleteRow = (id: number) => {
        if (currentRows.length > 1) {
            setCurrentRows(prev => {
                const filtered = prev.filter(r => r.id !== id);
                return activeTab === 'packing-box' ? recalcBoxNumbers(filtered) : filtered;
            });
        }
    };

    const duplicateRow = useCallback((row: StudioRow) => {
        setCurrentRows(prev => {
            const next = [...prev, { ...row, id: Date.now() }];
            return activeTab === 'packing-box' ? recalcBoxNumbers(next) : next;
        });
    }, [activeTab, setCurrentRows]);

    const handleGlobalScaleChange = useCallback((val: string) => {
        const newVal = parseFloat(val);
        setGlobalFontScale(newVal);
        setCurrentRows(prev => prev.map(r => ({ ...r, fontScale: newVal })));
    }, [setCurrentRows]);

    // --- Feature 1: Auto-Generate Sequence ---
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
                fontScale: 1.0
            });
        }
        setBoxRows(newRows);
        setShowSequenceModal(false);
    };

    // --- Feature 2: Master Data Quick-Populate ---
    const populateFromInventory = (rowId: number, itemId: string) => {
        const item = inventoryItems.find(i => i.id === itemId || i._id === itemId);
        if (!item) return;

        if (activeTab === 'part-label') {
            setCurrentRows(prev => prev.map(r => r.id === rowId ? {
                ...r,
                partName: item.name || '',
                modelNumber: item.sku || item.hsn_code || ''
            } : r));
        } else if (activeTab === 'packing-box') {
            // Append selected part to the multi-part list
            const imageUrl = (item as any).imageUrl || (item as any).image_url || '';
            setCurrentRows(prev => prev.map(r => r.id === rowId ? {
                ...r,
                boxPartItems: [...(r.boxPartItems || []), { name: item.name || '', qty: '', imageUrl }],
                // Use the first image selected; don't overwrite if already set
                boxPartImageUrl: r.boxPartImageUrl || imageUrl
            } : r));
        }
    };

    const populateFromVendor = (rowId: number, vendorId: string) => {
        const vendor = vendors.find(v => v._id === vendorId);
        if (!vendor) return;

        const line1 = vendor.name || '';
        const line2 = [
            vendor.address,
            vendor.phone ? `Ph: ${vendor.phone}` : '',
            vendor.gstin ? `GSTIN: ${vendor.gstin}` : ''
        ].filter(Boolean).join('  ');

        setCurrentRows(prev => prev.map(r => r.id === rowId ? {
            ...r,
            shipTo1: line1,
            shipTo2: line2
        } : r));
    };

    /** Add a blank part entry to a box row */
    const addPartItem = (rowId: number) => {
        setCurrentRows(prev => prev.map(r => r.id === rowId ? {
            ...r,
            boxPartItems: [...(r.boxPartItems || []), { name: '', qty: '' }]
        } : r));
    };

    /** Update a specific part's name or qty in a box row */
    const updatePartItem = (rowId: number, idx: number, field: 'name' | 'qty', value: string) => {
        let imageUrlToSet = '';
        if (field === 'name') {
            const item = inventoryItems.find(i => (i.name || '').toLowerCase() === value.toLowerCase());
            if (item) {
                imageUrlToSet = (item as any).imageUrl || (item as any).image_url || '';
            }
        }

        setCurrentRows(prev => prev.map(r => {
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
                boxPartImageUrl: (field === 'name' && !r.boxPartImageUrl && imageUrlToSet) ? imageUrlToSet : r.boxPartImageUrl
            };
        }));
    };


    /** Remove a part entry from a box row */
    const removePartItem = (rowId: number, idx: number) => {
        setCurrentRows(prev => prev.map(r => r.id === rowId ? {
            ...r,
            boxPartItems: (r.boxPartItems || []).filter((_, i) => i !== idx)
        } : r));
    };

    const handleMachineChange = async (rowId: number, machineId: string) => {
        // Reset model selection
        setRowSelections(prev => ({
            ...prev,
            [rowId]: {
                machineId,
                model: '',
                modelsList: []
            }
        }));

        const machine = machines.find(m => String(m._id || m.id) === machineId);
        if (machine) {
            if (activeTab === 'packing-box') {
                updateRow(rowId, 'boxMachineName', machine.name);
                updateRow(rowId, 'boxModelNumber', ''); // reset model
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
                        modelsList: models
                    }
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
                model: modelName
            }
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
            const categoryMatch = (item.category || '').trim().toLowerCase() === (selectedMachine.name || '').trim().toLowerCase();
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

    // --- Feature 3: Clear / Reset Queue ---
    const [isClearQueueConfirmOpen, setIsClearQueueConfirmOpen] = useState(false);
    
    const clearCurrentQueue = () => {
        setIsClearQueueConfirmOpen(true);
    };

    const handleClearQueueConfirm = () => {
        if (activeTab === 'part-label') {
            setPartRows([{ id: Date.now(), customerName: '', location: '', plantName: '', partName: '', modelNumber: '', qty: 1, fontScale: 1.0 }]);
        } else if (activeTab === 'packing-box') {
            setBoxRows([{ id: Date.now(), shipTo1: '', shipTo2: '', boxNumber: 'Box 1 of 1', netWeight: '', grossWeight: '', boxPartItems: [], qty: 1, fontScale: 1.0 }]);
        }
        setIsClearQueueConfirmOpen(false);
    };

    // --- Feature 4: Save / Load Presets ---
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

    // --- Mouse Wheel Zoom ---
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

    // --- Layout Logic ---
    const getLayoutStyles = (): React.CSSProperties => {
        const width = orientation === 'portrait' ? 210 : 297;
        const height = orientation === 'portrait' ? 297 : 210;

        const gridCols = layoutPreset === '2x2' ? '1fr 1fr' :
            (layoutPreset === '1x2' && orientation === 'landscape') ? '1fr 1fr' : '1fr';
        const gridRows = layoutPreset === '2x2' ? '1fr 1fr' :
            (layoutPreset === '1x2' && orientation === 'portrait') ? '1fr 1fr' : '1fr';

        return {
            width: `${width}mm`,
            height: `${height}mm`,
            background: 'white',
            display: 'grid',
            boxSizing: 'border-box' as const,
            padding: '5mm',
            gap: '0',
            border: '1px solid #ddd',
            margin: '0 auto',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            gridTemplateColumns: gridCols,
            gridTemplateRows: gridRows
        };
    };

    const getPaginatedLabels = useMemo(() => {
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

    // --- Print ---
    const handlePrint = () => {
        const content = document.getElementById('print-container');
        if (!content) return;

        const printWindow = window.open('', '', 'height=800,width=1000');
        if (!printWindow) return;

        printWindow.document.write('<html><head><title>Print Labels</title>');
        printWindow.document.write(`
            <style>
                @page { size: a4 ${orientation}; margin: 0; }
                body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; }
                .sheet {
                    width: ${orientation === 'portrait' ? '210mm' : '297mm'};
                    height: ${orientation === 'portrait' ? '297mm' : '210mm'};
                    page-break-after: always;
                    display: grid;
                    box-sizing: border-box;
                    padding: 5mm; 
                    background: white;
                    margin: 0 auto !important;
                }
                .label-cell {
                    border: 1px dashed #ccc; 
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 2mm;
                }
                @media print {
                   .label-cell { border-color: #eee; } 
                }
            </style>
        `);
        printWindow.document.write('</head><body>');

        const sheets = content.querySelectorAll('.sheet');
        sheets.forEach(sheet => {
            const clone = sheet.cloneNode(true) as HTMLElement;
            clone.style.transform = 'none';
            clone.style.position = 'relative';
            clone.style.top = 'auto';
            clone.style.left = 'auto';
            clone.style.margin = '0';
            clone.style.boxShadow = 'none';
            clone.style.border = 'none';
            printWindow.document.write(clone.outerHTML);
        });
        printWindow.document.write('</body></html>');
        printWindow.document.close();

        setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }, 500);
    };

    return (
        <div className={isEmbedded ? "w-full flex flex-col" : "fixed inset-0 z-[100] flex items-center justify-center p-4"}>
            {/* Backdrop for popup mode */}
            {!isEmbedded && <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />}

            {/* Save Order Modal */}
            {showSaveModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-dark-card rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-dark-border space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                <SaveIcon />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-dark-text">Save Order to History</h3>
                                <p className="text-xs text-slate-500 dark:text-dark-muted">Save sticker rows and layout for instant future reprinting.</p>
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-300">Order / Batch Title</label>
                            <input
                                type="text"
                                value={saveBatchName}
                                onChange={e => setSaveBatchName(e.target.value)}
                                placeholder="e.g., Tata Motors - Inner Boxes Lot #402"
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button onClick={() => setShowSaveModal(false)} className="px-4 py-2 rounded-lg text-xs font-bold text-slate-500 bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 transition-colors">Cancel</button>
                            <button onClick={handleSaveBatch} disabled={savingBatch} className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50">
                                {savingBatch ? 'Saving...' : 'Confirm & Save Order'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Sequence Generator Modal */}
            {showSequenceModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-dark-card rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-dark-border space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                <SequenceIcon />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-dark-text">Auto-Generate Box Sequence</h3>
                                <p className="text-xs text-slate-500 dark:text-dark-muted">Create sequential outer box stickers automatically.</p>
                            </div>
                        </div>
                        
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Total Boxes in Shipment</label>
                                <input type="number" min="1" max="100" value={seqTotalBoxes} onChange={e => setSeqTotalBoxes(parseInt(e.target.value) || 1)} className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm font-bold" />
                            </div>
                            <div>
                                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Consignee Address</label>
                                <textarea rows={2} value={seqConsignee} onChange={e => setSeqConsignee(e.target.value)} placeholder="Customer & Shipping Address" className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 resize-none" />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">PO / DC Ref No.</label>
                                    <input value={seqPoRef} onChange={e => setSeqPoRef(e.target.value)} placeholder="PO-2026-001" className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5" />
                                </div>
                                <div>
                                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Gross Weight per Box</label>
                                    <input value={seqGrossWt} onChange={e => setSeqGrossWt(e.target.value)} placeholder="15 KG" className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5" />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button onClick={() => setShowSequenceModal(false)} className="px-4 py-2 rounded-lg text-xs font-bold text-slate-500 bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 transition-colors">Cancel</button>
                            <button onClick={handleGenerateSequence} className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors">Generate Sequence</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal / Container */}
            <div className={isEmbedded ? "w-full bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl shadow-xl flex flex-col min-h-[750px] overflow-hidden" : `relative bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl shadow-xl w-full max-h-[90vh] overflow-hidden flex flex-col transition-all duration-300 ${orientation === 'landscape' ? 'max-w-[95vw]' : 'max-w-6xl'}`}>
                {/* Header with Mode Tabs & Presets */}
                <div className="flex flex-wrap items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-card gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-dark-hover flex items-center justify-center text-slate-700 dark:text-slate-300">
                            <PrinterIcon />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-dark-text leading-tight">Unified Sticker Studio</h2>
                            <p className="text-xs text-slate-500 dark:text-dark-muted">Batch Print Industrial Labels & Shipping Stickers</p>
                        </div>
                    </div>

                    {/* Mode Tabs */}
                    <div className="flex items-center bg-slate-100 dark:bg-dark-bg p-1 rounded-xl gap-1">
                        <button
                            onClick={() => setActiveTab('part-label')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === 'part-label' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                        >
                            Part Label
                        </button>
                        <button
                            onClick={() => setActiveTab('packing-box')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === 'packing-box' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                        >
                            Box Sticker
                        </button>
                    </div>

                    {/* Presets & Actions Header Bar */}
                    <div className="flex items-center gap-2">
                        <button onClick={handleSavePreset} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-700 dark:text-slate-300 transition-colors">
                            <SaveIcon /> Save Preset
                        </button>
                        <button onClick={handleLoadPreset} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-700 dark:text-slate-300 transition-colors">
                            <FolderIcon /> Load Preset
                        </button>
                        {!isEmbedded && onClose && (
                            <button
                                onClick={onClose}
                                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-700 transition-colors ml-2"
                            >
                                <CloseIcon />
                            </button>
                        )}
                    </div>
                </div>

                {/* Body */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left Panel - Data Entry */}
                    <div className="w-[350px] bg-slate-50 dark:bg-dark-bg/50 border-r border-slate-200 dark:border-dark-border flex flex-col flex-shrink-0">
                        {/* Global Settings & Mode Tools */}
                        <div className="p-4 border-b border-slate-200 dark:border-dark-border space-y-3">
                            <div className="flex justify-between items-center">
                                <h3 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Global Header Settings</h3>
                                {activeTab === 'packing-box' && (
                                    <button onClick={() => setShowSequenceModal(true)} className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 font-bold rounded-lg text-xs hover:bg-blue-100 transition-colors">
                                        <SequenceIcon /> Auto Sequence
                                    </button>
                                )}
                            </div>
                            <div className="space-y-2">
                                <div>
                                    <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Company / Sender Name</label>
                                    <input
                                        value={globalSettings.companyName}
                                        onChange={(e) => setGlobalSettings({ ...globalSettings, companyName: e.target.value })}
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                    />
                                </div>
                                {activeTab === 'part-label' && (
                                    <div className="space-y-2">
                                        <div>
                                            <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Date</label>
                                            <input
                                                type="date"
                                                value={globalSettings.mfgDate}
                                                onChange={(e) => setGlobalSettings({ ...globalSettings, mfgDate: e.target.value })}
                                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                            />
                                        </div>
                                        <label className="flex items-center gap-2 cursor-pointer select-none py-1">
                                            <input
                                                type="checkbox"
                                                checked={globalSettings.showDate}
                                                onChange={(e) => setGlobalSettings({ ...globalSettings, showDate: e.target.checked })}
                                                className="w-4 h-4 rounded border-slate-350 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Show Date</span>
                                        </label>
                                    </div>
                                )}
                                {activeTab === 'packing-box' && (
                                    <div className="space-y-2">
                                        <div>
                                            <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Company Address</label>
                                            <input
                                                value={globalSettings.companyAddress}
                                                onChange={(e) => setGlobalSettings({ ...globalSettings, companyAddress: e.target.value })}
                                                placeholder="e.g. Plot 12, Industrial Area, Ahmedabad"
                                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Company Phone</label>
                                            <input
                                                value={globalSettings.companyPhone}
                                                onChange={(e) => setGlobalSettings({ ...globalSettings, companyPhone: e.target.value })}
                                                placeholder="+91 9925663965"
                                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                            />
                                        </div>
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
                                <button onClick={clearCurrentQueue} className="text-[10px] font-bold text-red-500 hover:underline">
                                    Clear Queue
                                </button>
                            </div>
                            <div className="space-y-3">
                                {currentRows.map((row, idx) => (
                                    <div key={row.id} className="bg-white dark:bg-dark-card rounded-xl p-3.5 border border-slate-200 dark:border-dark-border/60 shadow-sm space-y-2.5">
                                        {/* Tier 1: Row Badge & Action Buttons */}
                                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-dark-border/60 pb-2">
                                            <span className="text-[11px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md">
                                                Row #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button onClick={() => duplicateRow(row)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors" title="Duplicate Row">
                                                    <CopyIcon />
                                                </button>
                                                <button onClick={() => deleteRow(row.id)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-red-500 transition-colors" title="Delete Row">
                                                    <TrashIcon />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Tier 2: Full-Width Quick Select Box */}
                                        <div className="w-full">
                                            {activeTab === 'part-label' && (
                                                <div className="flex flex-col gap-2 w-full">
                                                    {/* 1st: Machine */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <MachineIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => handleMachineChange(row.id, e.target.value)}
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

                                                    {/* 2nd: Model */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <ModelIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => handleModelChange(row.id, e.target.value)}
                                                            value={rowSelections[row.id]?.model || ''}
                                                            disabled={!rowSelections[row.id]?.machineId}
                                                            className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate disabled:opacity-50"
                                                        >
                                                            <option value="">2nd Select Model...</option>
                                                            {(rowSelections[row.id]?.modelsList || []).map(m => (
                                                                <option key={m._id || m.id || m.model_number} value={m.model_number}>
                                                                    {m.model_number}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    {/* 3rd: Part Name */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <BoxIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => populateFromInventory(row.id, e.target.value)}
                                                            defaultValue=""
                                                            className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate"
                                                        >
                                                            <option value="" disabled>3rd Select Part...</option>
                                                            {getFilteredInventoryItems(row.id).map(item => (
                                                                <option key={item.id || item._id} value={item.id || item._id}>
                                                                    {item.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                            {activeTab === 'packing-box' && (
                                                <div className="flex flex-col gap-2 w-full">

                                                    {/* 1st: Machine */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <MachineIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => handleMachineChange(row.id, e.target.value)}
                                                            value={rowSelections[row.id]?.machineId || ''}
                                                            className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate"
                                                        >
                                                            <option value="">1st Select Machine...</option>
                                                            {machines.map(m => (
                                                                <option key={m.id || m._id} value={m.id || m._id}>{m.name}</option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    {/* 2nd: Model */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <ModelIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => handleModelChange(row.id, e.target.value)}
                                                            value={rowSelections[row.id]?.model || ''}
                                                            disabled={!rowSelections[row.id]?.machineId}
                                                            className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate disabled:opacity-50"
                                                        >
                                                            <option value="">2nd Select Model...</option>
                                                            {(rowSelections[row.id]?.modelsList || []).map(m => (
                                                                <option key={m._id || m.id || m.model_number} value={m.model_number}>
                                                                    {m.model_number}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    {/* 3rd: Part Name */}
                                                    <div className="relative flex items-center w-full">
                                                        <span className="absolute left-2.5 text-slate-400 pointer-events-none flex items-center">
                                                            <BoxIcon />
                                                        </span>
                                                        <select
                                                            onChange={(e) => populateFromInventory(row.id, e.target.value)}
                                                            defaultValue=""
                                                            className="w-full text-xs bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg pl-8 pr-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer focus:outline-none focus:border-blue-500 transition-colors truncate"
                                                        >
                                                            <option value="" disabled>3rd Select Part...</option>
                                                            {getFilteredInventoryItems(row.id).map(item => (
                                                                <option key={item.id || item._id} value={item.id || item._id}>
                                                                    {item.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* --- MODE 1: PART LABEL FIELDS --- */}
                                        {activeTab === 'part-label' && (
                                            <>
                                                <input
                                                    value={row.customerName || ''}
                                                    onChange={(e) => updateRow(row.id, 'customerName', e.target.value)}
                                                    placeholder="Customer Name"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    value={row.location || ''}
                                                    onChange={(e) => updateRow(row.id, 'location', e.target.value)}
                                                    placeholder="Location"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    value={row.partName || ''}
                                                    onChange={(e) => updateRow(row.id, 'partName', e.target.value)}
                                                    placeholder="PART NAME"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 font-bold focus:outline-none focus:border-blue-500"
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={row.qty}
                                                    onChange={(e) => updateRow(row.id, 'qty', parseInt(e.target.value) || 1)}
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text text-center focus:outline-none focus:border-blue-500 font-bold"
                                                    placeholder="Qty / Labels to Print"
                                                />
                                            </>
                                        )}

                                        {/* --- MODE 2: PACKING BOX FIELDS --- */}
                                        {activeTab === 'packing-box' && (
                                            <>
                                                {/* Ship To Line 1 */}
                                                <input
                                                    value={row.shipTo1 || ''}
                                                    onChange={(e) => updateRow(row.id, 'shipTo1', e.target.value)}
                                                    placeholder="Ship To (Line 1) — Customer / Company Name"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 font-bold focus:outline-none focus:border-blue-500"
                                                />
                                                {/* Ship To Line 2 */}
                                                <input
                                                    value={row.shipTo2 || ''}
                                                    onChange={(e) => updateRow(row.id, 'shipTo2', e.target.value)}
                                                    placeholder="Ship To (Line 2) — Address / City / PIN"
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                />
                                                {/* Multi-Part Contents */}
                                                <div className="flex flex-col gap-1.5 bg-slate-50 dark:bg-dark-bg/80 rounded-lg p-2 border border-slate-200 dark:border-dark-border">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Contents / Parts</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => addPartItem(row.id)}
                                                            className="flex items-center gap-0.5 px-2 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded text-[10px] font-bold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                                                        >
                                                            <PlusIcon /> Add
                                                        </button>
                                                    </div>
                                                    {(row.boxPartItems || []).length === 0 && (
                                                        <p className="text-[10px] text-slate-400 italic text-center py-0.5">Use selector above or click Add.</p>
                                                    )}
                                                    {(row.boxPartItems || []).map((item, pIdx) => (
                                                        <div key={pIdx} className="flex gap-1 items-center">
                                                            <PartSearchSelect
                                                                value={item.name}
                                                                onChange={(val) => updatePartItem(row.id, pIdx, 'name', val)}
                                                                placeholder="Part name..."
                                                                options={getFilteredInventoryItems(row.id).map(inv => ({
                                                                    id: String(inv.id || inv._id || Math.random()),
                                                                    name: inv.name || ''
                                                                }))}
                                                            />
                                                            <input
                                                                value={item.qty}
                                                                onChange={e => updatePartItem(row.id, pIdx, 'qty', e.target.value)}
                                                                placeholder="QTY"
                                                                className="w-14 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500 text-center"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => removePartItem(row.id, pIdx)}
                                                                className="text-slate-400 hover:text-red-500 transition-colors p-0.5 flex-shrink-0"
                                                            >
                                                                <TrashIcon />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                                {/* Print Qty */}
                                                <input
                                                    type="number"

                                                    min="1"
                                                    value={row.qty}
                                                    onChange={(e) => updateRow(row.id, 'qty', parseInt(e.target.value) || 1)}
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text text-center focus:outline-none focus:border-blue-500"
                                                    placeholder="Print Qty"
                                                />
                                                {/* Weights */}
                                                <div className="grid grid-cols-2 gap-2">
                                                    <input
                                                        value={row.netWeight || ''}
                                                        onChange={(e) => updateRow(row.id, 'netWeight', e.target.value)}
                                                        placeholder="Net Wt (kg)"
                                                        className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                    />
                                                    <input
                                                        value={row.grossWeight || ''}
                                                        onChange={(e) => updateRow(row.id, 'grossWeight', e.target.value)}
                                                        placeholder="Gross Wt (kg)"
                                                        className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                                                    />
                                                </div>
                                            </>
                                        )}


                                        {/* Font Scale — for box tab: only affects part name text */}
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg rounded px-2 py-1.5 border border-slate-100 dark:border-dark-card">
                                            <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">
                                                {activeTab === 'packing-box' ? 'Part Name Size:' : 'Font Scale:'}
                                            </span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="7.0"
                                                step="0.1"
                                                value={row.fontScale}
                                                onChange={(e) => updateRow(row.id, 'fontScale', parseFloat(e.target.value))}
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
                                <PlusIcon /> Add Sticker Row
                            </button>
                        </div>
                    </div>

                    {/* Right Panel - Preview */}
                    <div className="flex-1 flex flex-col bg-slate-100/80 dark:bg-dark-bg min-w-0 overflow-hidden">
                        {/* Toolbar */}
                        <div className="min-h-12 bg-white dark:bg-dark-card border-b border-slate-200 dark:border-dark-border flex flex-wrap items-center justify-between px-4 py-2 gap-3 flex-shrink-0">
                            <div className="flex items-center gap-3 flex-wrap">
                                <select
                                    value={orientation}
                                    onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                                    className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2.5 py-1 text-slate-700 dark:text-slate-300 text-xs focus:outline-none focus:border-slate-400"
                                >
                                    <option value="portrait">Portrait A4</option>
                                    <option value="landscape">Landscape A4</option>
                                </select>

                                <select
                                    value={layoutPreset}
                                    onChange={(e) => setLayoutPreset(e.target.value as '1x1' | '1x2' | '2x2')}
                                    className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2.5 py-1 text-slate-700 dark:text-slate-300 text-xs focus:outline-none focus:border-slate-400"
                                >
                                    <option value="1x1">1 Sticker / Page (Full Size)</option>
                                    <option value="1x2">2 Stickers / Page (Half Sheet)</option>
                                    <option value="2x2">4 Stickers / Page (Grid)</option>
                                </select>

                                <div className="flex items-center gap-2 border-l border-slate-200 dark:border-dark-border pl-3">
                                    <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">Global Scale:</span>
                                    <input
                                        type="range"
                                        min="0.5"
                                        max="7.0"
                                        step="0.1"
                                        value={globalFontScale}
                                        onChange={(e) => handleGlobalScaleChange(e.target.value)}
                                        className="w-16 h-1 accent-blue-600"
                                    />
                                    <span className="text-[10px] text-slate-700 dark:text-slate-300 font-bold">{(globalFontScale * 100).toFixed(0)}%</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                                <div className="flex items-center gap-1 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded px-1.5 py-0.5">
                                    <button onClick={() => setZoom(z => Math.max(20, z - 10))} className="p-1 text-slate-450 hover:text-slate-900 dark:hover:text-white transition-colors" title="Zoom Out">
                                        <ZoomOutIcon />
                                    </button>
                                    <span className="text-[10px] text-slate-700 dark:text-slate-300 font-bold w-8 text-center">{zoom}%</span>
                                    <button onClick={() => setZoom(z => Math.min(200, z + 10))} className="p-1 text-slate-450 hover:text-slate-900 dark:hover:text-white transition-colors" title="Zoom In">
                                        <ZoomInIcon />
                                    </button>
                                </div>
                                <div className="flex items-center gap-2">
                                    {onSaveBatch && (
                                        <button
                                            onClick={() => setShowSaveModal(true)}
                                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                                        >
                                            <SaveIcon /> Save Order / Batch
                                        </button>
                                    )}
                                    <button
                                        onClick={handlePrint}
                                        className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                                    >
                                        <PrinterIcon /> Print Stickers
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Preview Area */}
                        <div ref={previewRef} className="flex-1 overflow-auto p-6 flex flex-col items-center gap-6 bg-slate-200/50 dark:bg-dark-bg">
                            <div id="print-container" className="flex flex-col items-center">
                                {getPaginatedLabels.map((pageLabels, pageIdx) => {
                                    const widthMm = orientation === 'portrait' ? 210 : 297;
                                    const heightMm = orientation === 'portrait' ? 297 : 210;
                                    const scale = zoom / 100;
                                    return (
                                        <div
                                            key={`page-wrapper-${pageIdx}`}
                                            style={{
                                                width: `${widthMm * scale}mm`,
                                                height: `${heightMm * scale}mm`,
                                                marginBottom: '24px',
                                                position: 'relative',
                                                flexShrink: 0
                                            }}
                                        >
                                            <div
                                                key={`page-${pageIdx}`}
                                                className="sheet"
                                                style={{
                                                    ...getLayoutStyles(),
                                                    transform: `scale(${scale})`,
                                                    transformOrigin: 'top left',
                                                    position: 'absolute',
                                                    top: 0,
                                                    left: 0,
                                                    margin: 0
                                                }}
                                            >
                                                {pageLabels.map((labelInfo, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="label-cell"
                                                        style={{
                                                            width: '100%',
                                                            height: '100%',
                                                            borderRight: (layoutPreset === '2x2' && idx % 2 === 0) || (layoutPreset === '1x2' && orientation === 'landscape' && idx === 0) ? '1px dashed #ddd' : 'none',
                                                            borderBottom: (layoutPreset === '2x2' && idx < 2) || (layoutPreset === '1x2' && orientation === 'portrait' && idx === 0) ? '1px dashed #ddd' : 'none',
                                                            padding: '2mm'
                                                        }}
                                                    >
                                                        {activeTab === 'part-label' && (
                                                            <LabelRenderer
                                                                labelData={{
                                                                    companyName: globalSettings.companyName,
                                                                    mfgDate: globalSettings.mfgDate,
                                                                    customerName: labelInfo.customerName || '',
                                                                    plantName: labelInfo.plantName || '',
                                                                    location: labelInfo.location || '',
                                                                    partName: labelInfo.partName || '',
                                                                    modelNumber: labelInfo.modelNumber || ''
                                                                }}
                                                                fontScale={labelInfo.fontScale || 1.0}
                                                                showDate={globalSettings.showDate}
                                                            />
                                                        )}

                                                        {activeTab === 'packing-box' && (
                                                            <PackingBoxRenderer
                                                                boxData={{
                                                                    companyName: globalSettings.companyName,
                                                                    companyAddress: globalSettings.companyAddress,
                                                                    companyPhone: globalSettings.companyPhone,
                                                                    shipTo1: labelInfo.shipTo1 || '',
                                                                    shipTo2: labelInfo.shipTo2 || '',
                                                                    boxNumber: labelInfo.boxNumber || '',
                                                                    // totalItems = sum of all part qtys
                                                                    totalItems: (labelInfo.boxPartItems || []).reduce((sum, p) => sum + (Number(p.qty) || 0), 0) || undefined,
                                                                    machineName: labelInfo.boxMachineName || '',
                                                                    modelNumber: labelInfo.boxModelNumber || '',
                                                                    partItems: labelInfo.boxPartItems || [],
                                                                    partImageUrl: labelInfo.boxPartImageUrl || '',
                                                                    netWeight: labelInfo.netWeight || '',
                                                                    grossWeight: labelInfo.grossWeight || ''
                                                                }}
                                                                fontScale={labelInfo.fontScale || 1.0}
                                                            />
                                                        )}


                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            {/* Modals */}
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
