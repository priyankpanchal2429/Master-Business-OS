import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { createSheet, updateSheet, ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';
import { getInventoryItems, InventoryItem } from '../inventory/inventory.service';
import { useToast } from '../../components/ui/Toast';

interface Props {
    sheet: ICustomerPartsSheet | null;
    onClose: () => void;
    onSaved: () => void;
}

interface MachineBlock {
    id: string;
    machine_id: string;
    machine_name?: string;
    model_id: string;
    model_name?: string;
    selectedParts: Record<string, ISelectedPart>;
}

export const CustomerPartsForm: React.FC<Props> = ({ sheet, onClose, onSaved }) => {
    const { showToast } = useToast();

    // ── Form State ──
    const [customerName, setCustomerName] = useState(sheet?.customer_name || '');
    const [contactPerson, setContactPerson] = useState(sheet?.contact_person || '');
    const [phoneNumber, setPhoneNumber] = useState(sheet?.phone_number || '');
    const [locationName, setLocationName] = useState(sheet?.location_name || '');

    const [machines, setMachines] = useState<any[]>([]);
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [saving, setSaving] = useState(false);
    const [blocks, setBlocks] = useState<MachineBlock[]>([]);

    // ── Fetch Fleet Machines & Inventory Catalog ──
    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const [machinesRes, invItems] = await Promise.all([
                    api.get('/machines'),
                    getInventoryItems().catch(err => {
                        console.error('Error fetching inventory items:', err);
                        return [];
                    })
                ]);
                setMachines(machinesRes.data.data || []);
                setInventoryItems(invItems || []);
            } catch (err) {
                console.error('Error loading initial data:', err);
                showToast('Failed to load machine and inventory data', 'error');
            }
        };
        fetchInitialData();
    }, [showToast]);

    // ── Initialize Machine Blocks from Sheet ──
    useEffect(() => {
        if (sheet) {
            const initialBlocks: MachineBlock[] = [];
            if (sheet.parts && sheet.parts.length > 0) {
                const groups: Record<string, ISelectedPart[]> = {};
                sheet.parts.forEach(p => {
                    const m_id = p.machine_id || sheet.machine_id?._id || sheet.machine_id || '';
                    const mo_id = p.model_id || sheet.model_id?._id || sheet.model_id || '';
                    const key = `${m_id}_${mo_id}`;
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(p);
                });

                Object.keys(groups).forEach(key => {
                    const p = groups[key][0];
                    const m_id = p.machine_id || sheet.machine_id?._id || sheet.machine_id || '';
                    const mo_id = p.model_id || sheet.model_id?._id || sheet.model_id || '';
                    const m_name = p.machine_name || (m_id === (sheet.machine_id?._id || sheet.machine_id) ? sheet.machine_id?.name : '') || '';
                    const mo_name = p.model_name || (mo_id === (sheet.model_id?._id || sheet.model_id) ? sheet.model_id?.model_number : '') || '';

                    initialBlocks.push({
                        id: Math.random().toString(),
                        machine_id: m_id,
                        machine_name: m_name,
                        model_id: mo_id,
                        model_name: mo_name,
                        selectedParts: groups[key].reduce((acc, part) => {
                            acc[part.part_id] = part;
                            return acc;
                        }, {} as Record<string, ISelectedPart>),
                    });
                });
            }

            if (initialBlocks.length === 0) {
                initialBlocks.push({ id: Math.random().toString(), machine_id: '', machine_name: '', model_id: '', model_name: '', selectedParts: {} });
            }
            setBlocks(initialBlocks);
        } else {
            setBlocks([{ id: Math.random().toString(), machine_id: '', machine_name: '', model_id: '', model_name: '', selectedParts: {} }]);
        }
    }, [sheet]);

    const handleSave = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!customerName.trim()) {
            showToast('Please enter the Customer Name', 'error');
            return;
        }

        setSaving(true);
        try {
            const partsArray: ISelectedPart[] = [];
            blocks.forEach(b => {
                Object.values(b.selectedParts).forEach(p => {
                    partsArray.push({
                        ...p,
                        machine_id: b.machine_id || undefined,
                        machine_name: b.machine_name || machines.find(m => m._id === b.machine_id)?.name,
                        model_id: b.model_id || undefined,
                        model_name: b.model_name || undefined,
                    });
                });
            });

            const payload: Partial<ICustomerPartsSheet> = {
                customer_name: customerName.trim(),
                contact_person: contactPerson.trim(),
                phone_number: phoneNumber.trim(),
                location_name: locationName.trim(),
                parts: partsArray
            };

            // Top-level machine & model for backward compatibility
            if (blocks.length > 0) {
                payload.machine_id = blocks[0].machine_id || undefined;
                payload.model_id = blocks[0].model_id || undefined;
            }

            if (sheet && sheet._id) {
                await updateSheet(sheet._id, payload);
                showToast('Job card updated successfully', 'success');
            } else {
                await createSheet(payload);
                showToast('Job card created successfully', 'success');
            }
            onSaved();
        } catch (error: any) {
            console.error('Error saving job card:', error);
            const msg = error.response?.data?.message || error.message || 'Unknown error';
            showToast(`Failed to save job card: ${msg}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const addBlock = () => {
        setBlocks(prev => [
            ...prev,
            { id: Math.random().toString(), machine_id: '', machine_name: '', model_id: '', model_name: '', selectedParts: {} }
        ]);
    };

    const removeBlock = (id: string) => {
        setBlocks(prev => prev.filter(b => b.id !== id));
    };

    const updateBlock = (id: string, updates: Partial<MachineBlock>) => {
        setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
    };

    // Aggregate summary calculations
    const totalQty = useMemo(() => {
        return blocks.reduce((sum, b) => sum + Object.values(b.selectedParts).reduce((s, p) => s + (p.quantity || 0), 0), 0);
    }, [blocks]);

    const totalSelected = useMemo(() => {
        return blocks.reduce((sum, b) => sum + Object.keys(b.selectedParts).length, 0);
    }, [blocks]);

    const inputCls = "w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-2xs";

    return (
        <div className="flex flex-col h-full w-full gap-6 font-['DM_Sans',sans-serif] pb-12">
            {/* ── Studio Header Bar ── */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-1">
                <div className="flex items-center gap-4">
                    <button 
                        onClick={onClose} 
                        className="w-10 h-10 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-2xs"
                        title="Back to Job Cards"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                {sheet ? 'Edit Job Card' : 'New Job Card'}
                            </h1>
                            {sheet?.job_card_no && (
                                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-dark-border">
                                    {sheet.job_card_no}
                                </span>
                            )}
                        </div>
                        <p className="text-slate-500 dark:text-dark-muted font-medium mt-1 text-sm flex items-center gap-2 flex-wrap">
                            <span>{customerName || 'Untitled Requisition'}</span>
                            {totalSelected > 0 && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-900">
                                    <span>{totalSelected} {totalSelected === 1 ? 'part' : 'parts'}</span>
                                    <span>•</span>
                                    <span>{totalQty} total units</span>
                                </span>
                            )}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 self-end md:self-auto">
                    <button 
                        onClick={onClose} 
                        className="px-5 py-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors font-bold text-sm rounded-xl shadow-2xs"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => handleSave()}
                        disabled={saving || !customerName.trim()}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-all flex items-center gap-2"
                    >
                        {saving ? (
                            <>
                                <Icons.Refresh className="w-4 h-4 animate-spin" />
                                <span>Saving...</span>
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-4 h-4" />
                                <span>Save Job Card</span>
                            </>
                        )}
                    </button>
                </div>
            </header>

            {/* ── Customer Information Card ── */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-2xs overflow-hidden shrink-0">
                <div className="px-5 py-3.5 border-b border-slate-100 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg flex items-center gap-2.5">
                    <Icons.Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                        Customer & Site Information
                    </span>
                </div>
                <div className="p-5 sm:p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                Customer / Company Name <span className="text-red-500">*</span>
                            </label>
                            <input 
                                type="text" 
                                value={customerName} 
                                onChange={e => setCustomerName(e.target.value)} 
                                className={inputCls} 
                                placeholder="e.g. Acme Industries" 
                                required 
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                Contact Person
                            </label>
                            <input 
                                type="text" 
                                value={contactPerson} 
                                onChange={e => setContactPerson(e.target.value)} 
                                className={inputCls} 
                                placeholder="e.g. John Doe" 
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                Phone Number
                            </label>
                            <input 
                                type="text" 
                                value={phoneNumber} 
                                onChange={e => setPhoneNumber(e.target.value)} 
                                className={inputCls} 
                                placeholder="e.g. +91 98765 43210" 
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                Plant / Site Location
                            </label>
                            <input 
                                type="text" 
                                value={locationName} 
                                onChange={e => setLocationName(e.target.value)} 
                                className={inputCls} 
                                placeholder="e.g. Unit 3, Ahmedabad" 
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Machine & BOM Parts Blocks ── */}
            <div className="flex flex-col gap-6">
                {blocks.map((block, index) => (
                    <MachineBlockRenderer 
                        key={block.id} 
                        block={block} 
                        index={index} 
                        machines={machines}
                        inventoryItems={inventoryItems}
                        isOnlyBlock={blocks.length === 1}
                        onUpdate={(updates) => updateBlock(block.id, updates)}
                        onRemove={() => removeBlock(block.id)}
                    />
                ))}

                <button 
                    type="button"
                    onClick={addBlock}
                    className="w-full py-4 border-2 border-dashed border-slate-200 dark:border-dark-border hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl flex items-center justify-center gap-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors font-bold text-sm bg-white dark:bg-dark-card hover:bg-blue-50/50 dark:hover:bg-blue-950/20 shadow-2xs"
                >
                    <Icons.Plus className="w-4 h-4" />
                    <span>Add Another Machine / Unit</span>
                </button>
            </div>

            {/* ── Sticky Bottom Action Bar ── */}
            <div className="sticky bottom-4 z-20 mt-4 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-dark-border shadow-lg p-3 sm:p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                        Requisition Total:
                    </span>
                    <span className="font-extrabold text-sm text-slate-900 dark:text-dark-text">
                        {totalSelected} parts ({totalQty} pcs)
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        type="button"
                        onClick={onClose} 
                        className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 transition-colors font-bold text-xs rounded-xl"
                    >
                        Discard
                    </button>
                    <button
                        type="button"
                        onClick={() => handleSave()}
                        disabled={saving || !customerName.trim()}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 py-2 rounded-xl font-bold text-xs shadow-sm transition-all flex items-center gap-2"
                    >
                        {saving ? (
                            <>
                                <Icons.Refresh className="w-3.5 h-3.5 animate-spin" />
                                <span>Saving...</span>
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-3.5 h-3.5" />
                                <span>Save Job Card</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ── SUB COMPONENT: MachineBlockRenderer ──
interface BlockProps {
    block: MachineBlock;
    index: number;
    machines: any[];
    inventoryItems: InventoryItem[];
    isOnlyBlock: boolean;
    onUpdate: (updates: Partial<MachineBlock>) => void;
    onRemove: () => void;
}

const MachineBlockRenderer: React.FC<BlockProps> = ({ 
    block, 
    index, 
    machines, 
    inventoryItems, 
    isOnlyBlock, 
    onUpdate, 
    onRemove 
}) => {
    const { showToast } = useToast();
    const [models, setModels] = useState<any[]>([]);
    const [bomParts, setBomParts] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [showCatalogBrowser, setShowCatalogBrowser] = useState(false);

    useEffect(() => {
        if (!block.machine_id) {
            setModels([]);
            setBomParts([]);
            return;
        }
        const fetchModels = async () => {
            try {
                const res = await api.get(`/machines/${block.machine_id}/models`);
                setModels(res.data.data || []);
            } catch (err) {
                console.error('Error fetching machine models:', err);
            }
        };
        fetchModels();
    }, [block.machine_id]);

    useEffect(() => {
        if (!block.model_id) {
            setBomParts([]);
            return;
        }
        const model = models.find(m => m._id === block.model_id);
        if (model && model.parts) {
            setBomParts(model.parts);
        } else {
            setBomParts([]);
        }
    }, [block.model_id, models]);

    // Active visible parts in this block (selected parts + BOM parts)
    const visibleParts = useMemo(() => {
        const partsMap = new Map<string, any>();
        
        // 1. Include already selected parts for this block
        Object.values(block.selectedParts).forEach(sp => {
            const invItem = inventoryItems.find(it => (it._id || it.id) === sp.part_id);
            partsMap.set(sp.part_id, {
                part_id: { 
                    _id: sp.part_id, 
                    name: sp.part_name,
                    sku: invItem?.sku
                },
                quantity_required: null,
                manual_size: sp.manual_size || invItem?.size || '',
                notes: sp.notes || '',
                isFromCurrentBOM: false,
            });
        });

        // 2. Include BOM parts from currently selected model
        bomParts.forEach(bp => {
            const id = bp.part_id?._id || bp.part_id;
            partsMap.set(id, { 
                ...bp, 
                isFromCurrentBOM: true 
            });
        });

        let result = Array.from(partsMap.values());
        
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(p => {
                const name = (p.part_id?.name || '').toLowerCase();
                const sku = (p.part_id?.sku || '').toLowerCase();
                return name.includes(q) || sku.includes(q);
            });
        }
        
        return result.sort((a, b) => {
            const idA = a.part_id?._id || a.part_id;
            const idB = b.part_id?._id || b.part_id;
            const selA = !!block.selectedParts[idA];
            const selB = !!block.selectedParts[idB];
            if (selA && !selB) return -1;
            if (!selA && selB) return 1;
            const nameA = (a.part_id?.name || '').toLowerCase();
            const nameB = (b.part_id?.name || '').toLowerCase();
            return nameA.localeCompare(nameB);
        });
    }, [block.selectedParts, bomParts, search, inventoryItems]);

    // Matching inventory parts (when searching or browsing catalog that aren't already selected)
    const matchingCatalogItems = useMemo(() => {
        if (!inventoryItems || inventoryItems.length === 0) return [];
        
        const q = search.trim().toLowerCase();
        return inventoryItems.filter(item => {
            const id = item._id || item.id;
            // Check if already in selectedParts
            const alreadySelected = !!block.selectedParts[id];
            if (alreadySelected) return false;

            if (!q) return showCatalogBrowser; // Show all if user opened catalog browser

            const name = (item.name || '').toLowerCase();
            const sku = (item.sku || '').toLowerCase();
            const category = (item.category || '').toLowerCase();
            return name.includes(q) || sku.includes(q) || category.includes(q);
        }).slice(0, 20); // Top 20 relevant items
    }, [inventoryItems, search, block.selectedParts, showCatalogBrowser]);

    const togglePart = (bomPart: any) => {
        const id = bomPart.part_id?._id || bomPart.part_id;
        const next = { ...block.selectedParts };
        if (next[id]) {
            delete next[id];
        } else {
            next[id] = {
                part_id: id,
                part_name: bomPart.part_id?.name || 'Unknown Part',
                quantity: bomPart.quantity_required || 1,
                manual_size: bomPart.manual_size || '',
                notes: bomPart.notes || ''
            };
        }
        onUpdate({ selectedParts: next });
    };

    const addPartFromInventory = (item: InventoryItem) => {
        const id = item._id || item.id;
        const next = { ...block.selectedParts };
        next[id] = {
            part_id: id,
            part_name: item.name,
            quantity: 1,
            manual_size: item.size || '',
            notes: ''
        };
        onUpdate({ selectedParts: next });
        showToast(`Added "${item.name}" to machine #${index + 1}`, 'success');
    };

    const toggleAll = () => {
        const allSelected = visibleParts.length > 0 && visibleParts.every(p => !!block.selectedParts[p.part_id?._id || p.part_id]);
        const next = { ...block.selectedParts };
        visibleParts.forEach(p => {
            const pid = p.part_id?._id || p.part_id;
            if (allSelected) {
                delete next[pid];
            } else if (!next[pid]) {
                next[pid] = {
                    part_id: pid,
                    part_name: p.part_id?.name || 'Unknown Part',
                    quantity: p.quantity_required || 1,
                    manual_size: p.manual_size || '',
                    notes: p.notes || ''
                };
            }
        });
        onUpdate({ selectedParts: next });
    };

    const updatePartDetails = (id: string, field: keyof ISelectedPart, value: any) => {
        const next = { ...block.selectedParts };
        if (next[id]) {
            next[id] = { ...next[id], [field]: value };
            onUpdate({ selectedParts: next });
        }
    };

    const inputCls = "w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-2xs";
    const allFilteredSelected = visibleParts.length > 0 && visibleParts.every(p => !!block.selectedParts[p.part_id?._id || p.part_id]);
    const blockSelectedCount = Object.keys(block.selectedParts).length;

    return (
        <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-2xs flex flex-col shrink-0 overflow-hidden">
            {/* ── Block Header Bar ── */}
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-black text-blue-700 dark:text-blue-300 shadow-2xs">
                        #{index + 1}
                    </div>

                    {/* Machine Dropdown */}
                    <div className="min-w-[180px] flex-1 max-w-xs">
                        <select 
                            value={block.machine_id} 
                            onChange={e => {
                                const mId = e.target.value;
                                const mName = machines.find(m => m._id === mId)?.name || '';
                                onUpdate({ machine_id: mId, machine_name: mName, model_id: '', model_name: '' });
                            }} 
                            className={inputCls}
                        >
                            <option value="">Select Machine...</option>
                            {machines.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                        </select>
                    </div>

                    {/* Model Dropdown */}
                    <div className="min-w-[180px] flex-1 max-w-xs">
                        <select 
                            value={block.model_id} 
                            onChange={e => {
                                const moId = e.target.value;
                                const moName = models.find(m => m._id === moId)?.model_number || '';
                                onUpdate({ model_id: moId, model_name: moName });
                            }} 
                            className={inputCls} 
                            disabled={!block.machine_id}
                        >
                            <option value="">{block.machine_id ? 'Select Model Number...' : 'Select Machine First'}</option>
                            {models.map(m => <option key={m._id} value={m._id}>{m.model_number}</option>)}
                        </select>
                    </div>

                    {/* Universal Search & Filter Input */}
                    {(block.machine_id || blockSelectedCount > 0) && (
                        <div className="relative min-w-[220px] flex-1 max-w-sm">
                            <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search & add parts (name or SKU)..."
                                className={`${inputCls} pl-9`}
                            />
                            {search && (
                                <button 
                                    onClick={() => setSearch('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    <Icons.X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto">
                    {/* Browse Full Inventory Catalog Toggle */}
                    {block.machine_id && (
                        <button
                            type="button"
                            onClick={() => setShowCatalogBrowser(!showCatalogBrowser)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                                showCatalogBrowser 
                                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-400' 
                                    : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover'
                            }`}
                        >
                            <Icons.Inventory className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>{showCatalogBrowser ? 'Hide Catalog' : '+ Browse Inventory Parts'}</span>
                        </button>
                    )}

                    {blockSelectedCount > 0 && (
                        <span className="text-xs font-bold text-slate-500 dark:text-dark-muted px-2.5 py-1 bg-white dark:bg-dark-card rounded-lg border border-slate-200 dark:border-dark-border">
                            {blockSelectedCount} parts chosen
                        </span>
                    )}

                    {!isOnlyBlock && (
                        <button 
                            type="button"
                            onClick={onRemove} 
                            className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 p-2 rounded-xl transition-all border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card"
                            title="Remove this machine block"
                        >
                            <Icons.Trash className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* ── Matching Catalog Items from Central Inventory (Appears when searching or browsing catalog) ── */}
            {(search.trim().length > 0 || showCatalogBrowser) && matchingCatalogItems.length > 0 && (
                <div className="bg-blue-50/40 dark:bg-blue-950/20 border-b border-blue-100 dark:border-blue-900/50 p-4">
                    <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-300">
                                {search.trim() ? `Found in Central Inventory (${matchingCatalogItems.length} matches)` : `Browse Inventory Parts Catalog (${inventoryItems.length} available)`}
                            </span>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-dark-muted">
                            Click "+ Add to Machine" to include in this job card
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                        {matchingCatalogItems.map(item => {
                            const id = item._id || item.id;
                            return (
                                <div 
                                    key={id}
                                    className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl p-2.5 flex items-center justify-between gap-3 shadow-2xs hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-slate-900 dark:text-dark-text truncate" title={item.name}>
                                            {item.name}
                                        </p>
                                        <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-500 dark:text-dark-muted">
                                            {item.sku && (
                                                <span className="font-mono bg-slate-100 dark:bg-dark-bg px-1 py-0.2 rounded font-semibold text-slate-600 dark:text-slate-300">
                                                    {item.sku}
                                                </span>
                                            )}
                                            {item.size && <span>• {item.size}</span>}
                                            {item.current_stock !== undefined && (
                                                <span>• Stock: {item.current_stock}</span>
                                            )}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => addPartFromInventory(item)}
                                        className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shrink-0 shadow-2xs flex items-center gap-1 transition-all"
                                    >
                                        <Icons.Plus className="w-3 h-3" />
                                        <span>Add</span>
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ── Block Parts Table or Empty State ── */}
            {visibleParts.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center p-10 bg-white dark:bg-dark-card">
                    <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center mb-3 shadow-2xs">
                        <Icons.Tools className="w-7 h-7 text-slate-400" />
                    </div>

                    {!block.machine_id ? (
                        <>
                            <p className="text-slate-800 dark:text-white font-bold text-sm">
                                Select a Machine above
                            </p>
                            <p className="text-slate-500 dark:text-dark-muted font-medium text-xs mt-1 max-w-sm">
                                Choose which equipment unit this requisition is for to view BOM parts and configure parts.
                            </p>
                        </>
                    ) : !block.model_id ? (
                        <>
                            <p className="text-slate-800 dark:text-white font-bold text-sm">
                                Select a Model Number or Browse Inventory
                            </p>
                            <p className="text-slate-500 dark:text-dark-muted font-medium text-xs mt-1 max-w-sm">
                                Select a specific model, or click "+ Browse Inventory Parts" to add components directly from your 142 catalog items.
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="text-slate-800 dark:text-white font-bold text-sm">
                                No Predefined BOM for this Model
                            </p>
                            <p className="text-slate-500 dark:text-dark-muted font-medium text-xs mt-1 max-w-sm mb-4">
                                This machine model has no registered default BOM. Search and add any components from the central inventory catalog below:
                            </p>

                            <button
                                type="button"
                                onClick={() => setShowCatalogBrowser(true)}
                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-sm transition-all"
                            >
                                <Icons.Plus className="w-4 h-4" />
                                <span>Browse & Add Inventory Parts</span>
                            </button>
                        </>
                    )}
                </div>
            ) : (
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-dark-bg/80 text-slate-500 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider border-b border-slate-100 dark:border-dark-border sticky top-0 z-10">
                                <th className="pl-5 pr-2 py-3 w-12 text-center">
                                    <button 
                                        type="button" 
                                        onClick={toggleAll}
                                        className={`w-4 h-4 rounded border flex items-center justify-center transition-all mx-auto ${
                                            allFilteredSelected 
                                                ? 'bg-blue-600 border-blue-600' 
                                                : 'border-slate-300 dark:border-dark-border bg-white dark:bg-dark-card hover:border-blue-400'
                                        }`}
                                        title={allFilteredSelected ? 'Deselect all' : 'Select all'}
                                    >
                                        {allFilteredSelected && <Icons.Check className="w-3 h-3 text-white" />}
                                    </button>
                                </th>
                                <th className="px-2 py-3 w-10 text-center">#</th>
                                <th className="px-3 py-3">Part Name & Specification</th>
                                <th className="px-3 py-3 text-center w-24">BOM QTY</th>
                                <th className="px-3 py-3 text-center w-28">Sheet Qty</th>
                                <th className="px-3 py-3 w-44">Size / Spec</th>
                                <th className="px-3 py-3 w-52">Notes</th>
                                <th className="px-3 py-3 w-12 pr-5 text-right"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                            {visibleParts.map((bomPart, idx) => {
                                const id = bomPart.part_id?._id || bomPart.part_id;
                                const isSelected = !!block.selectedParts[id];
                                const partData = block.selectedParts[id] || {};
                                const isFromBOM = bomPart.isFromCurrentBOM;

                                return (
                                    <tr
                                        key={id}
                                        className={`transition-colors group ${
                                            isSelected 
                                                ? 'bg-blue-50/60 dark:bg-blue-950/25' 
                                                : 'hover:bg-slate-50/70 dark:hover:bg-dark-hover/50'
                                        }`}
                                    >
                                        {/* Checkbox */}
                                        <td className="pl-5 pr-2 py-3 text-center cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all mx-auto ${
                                                isSelected 
                                                    ? 'bg-blue-600 border-blue-600' 
                                                    : 'border-slate-300 dark:border-dark-border bg-white dark:bg-dark-card group-hover:border-blue-400'
                                            }`}>
                                                {isSelected && <Icons.Check className="w-3 h-3 text-white" />}
                                            </div>
                                        </td>

                                        {/* Row # */}
                                        <td className="px-2 py-3 text-center text-xs font-bold text-slate-400 dark:text-dark-muted cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            {idx + 1}
                                        </td>

                                        {/* Part Name */}
                                        <td className="px-3 py-3 cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            <div className="flex items-center gap-2">
                                                <span className={`text-sm font-bold transition-colors ${
                                                    isSelected 
                                                        ? 'text-slate-900 dark:text-dark-text' 
                                                        : 'text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                                                }`}>
                                                    {bomPart.part_id?.name || 'Unknown Part'}
                                                </span>
                                                {bomPart.part_id?.sku && (
                                                    <span className="font-mono text-[10px] font-bold text-slate-400 dark:text-dark-muted px-1.5 py-0.5 rounded bg-slate-100 dark:bg-dark-hover">
                                                        {bomPart.part_id.sku}
                                                    </span>
                                                )}
                                                {!isFromBOM && (
                                                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                                                        Catalog
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* BOM Qty (read-only) */}
                                        <td className="px-3 py-3 text-center cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            <span className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted bg-slate-100 dark:bg-dark-hover px-2 py-1 rounded-md">
                                                {bomPart.quantity_required !== null && bomPart.quantity_required !== undefined ? bomPart.quantity_required : '–'}
                                            </span>
                                        </td>

                                        {/* Sheet Qty input */}
                                        <td className="px-3 py-3">
                                            {isSelected ? (
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={partData.quantity || 1}
                                                    onChange={e => updatePartDetails(id, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
                                                    className="w-20 mx-auto bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 dark:text-dark-text text-center focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:outline-none transition-all shadow-2xs block"
                                                />
                                            ) : (
                                                <span className="text-slate-300 dark:text-slate-600 text-sm font-bold block text-center">–</span>
                                            )}
                                        </td>

                                        {/* Size / Spec input */}
                                        <td className="px-3 py-3">
                                            {isSelected ? (
                                                <input
                                                    type="text"
                                                    value={partData.manual_size || ''}
                                                    onChange={e => updatePartDetails(id, 'manual_size', e.target.value)}
                                                    className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-dark-text focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:outline-none transition-all placeholder:text-slate-400 shadow-2xs"
                                                    placeholder="e.g. 5×5 mm"
                                                />
                                            ) : (
                                                <span className="text-slate-300 dark:text-slate-600 text-sm font-bold">–</span>
                                            )}
                                        </td>

                                        {/* Notes input */}
                                        <td className="px-3 py-3">
                                            {isSelected ? (
                                                <input
                                                    type="text"
                                                    value={partData.notes || ''}
                                                    onChange={e => updatePartDetails(id, 'notes', e.target.value)}
                                                    className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-dark-text focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:outline-none transition-all placeholder:text-slate-400 shadow-2xs"
                                                    placeholder="Optional remarks..."
                                                />
                                            ) : (
                                                <span className="text-slate-300 dark:text-slate-600 text-sm font-bold">–</span>
                                            )}
                                        </td>

                                        {/* Remove non-BOM part */}
                                        <td className="px-3 py-3 pr-5 text-right">
                                            {!isFromBOM && (
                                                <button
                                                    type="button"
                                                    onClick={() => togglePart(bomPart)}
                                                    className="text-slate-400 hover:text-red-500 p-1 rounded-md transition-colors"
                                                    title="Remove from requisition"
                                                >
                                                    <Icons.X className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};
