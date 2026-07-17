import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { createSheet, updateSheet, ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';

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
    // ── State ──
    const [customerName, setCustomerName] = useState(sheet?.customer_name || '');
    const [contactPerson, setContactPerson] = useState(sheet?.contact_person || '');
    const [phoneNumber, setPhoneNumber] = useState(sheet?.phone_number || '');
    const [locationName, setLocationName] = useState(sheet?.location_name || '');

    const [machines, setMachines] = useState<any[]>([]);
    const [saving, setSaving] = useState(false);

    const [blocks, setBlocks] = useState<MachineBlock[]>([]);

    // ── Data Fetching ──
    useEffect(() => {
        const fetchMachines = async () => {
            try {
                const res = await api.get('/machines');
                setMachines(res.data.data || []);
            } catch (err) {
                console.error(err);
            }
        };
        fetchMachines();
    }, []);

    // Initialize blocks from existing sheet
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

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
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
                customer_name: customerName,
                contact_person: contactPerson,
                phone_number: phoneNumber,
                location_name: locationName,
                parts: partsArray
            };

            // Set top level machine/model to the first block for backwards compatibility
            if (blocks.length > 0) {
                payload.machine_id = blocks[0].machine_id || undefined;
                payload.model_id = blocks[0].model_id || undefined;
            }

            if (sheet && sheet._id) {
                await updateSheet(sheet._id, payload);
            } else {
                await createSheet(payload);
            }
            onSaved();
        } catch (error) {
            console.error('Error saving sheet', error);
            const msg = (error as any).response?.data?.message || (error as any).message || 'Unknown error';
            showToast(`Failed to save the sheet: ${msg}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const addBlock = () => {
        setBlocks(prev => [...prev, { id: Math.random().toString(), machine_id: '', machine_name: '', model_id: '', model_name: '', selectedParts: {} }]);
    };

    const removeBlock = (id: string) => {
        setBlocks(prev => prev.filter(b => b.id !== id));
    };

    const updateBlock = (id: string, updates: Partial<MachineBlock>) => {
        setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
    };

    const inputCls = 'w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all';

    // Calculate total summary
    const totalQty = blocks.reduce((sum, b) => sum + Object.values(b.selectedParts).reduce((s, p) => s + (p.quantity || 0), 0), 0);
    const totalSelected = blocks.reduce((sum, b) => sum + Object.keys(b.selectedParts).length, 0);

    return (
        <div className="flex flex-col h-full w-full gap-5 font-['DM_Sans',sans-serif]">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 p-2">
                <div className="flex items-center gap-4">
                    <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-slate-900 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm">
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                            {sheet ? 'Edit' : 'New'} Parts Sheet
                        </h1>
                        <p className="text-slate-500 dark:text-dark-muted font-medium mt-1">
                            {customerName || 'Untitled'}
                            {totalSelected > 0 && <span className="ml-3 text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">{totalSelected} parts ({totalQty} qty)</span>}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={onClose} className="px-5 py-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors font-bold rounded-xl shadow-sm">
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving || !customerName}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2"
                    >
                        {saving ? <><Icons.Loader className="w-4 h-4 animate-spin" /> Saving...</> : <><Icons.Check className="w-4 h-4" /> Save Sheet</>}
                    </button>
                </div>
            </header>

            {/* Customer Details Strip */}
            <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden shrink-0">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg flex items-center gap-2">
                    <Icons.Users className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Customer Details</span>
                </div>
                <div className="px-6 pb-6 pt-2">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-4">
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Customer Name <span className="text-red-500">*</span></label>
                            <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} className={inputCls} placeholder="Company / Name" required />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Contact Person</label>
                            <input type="text" value={contactPerson} onChange={e => setContactPerson(e.target.value)} className={inputCls} placeholder="Contact name" />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Phone</label>
                            <input type="text" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} className={inputCls} placeholder="+1 234 567 8900" />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Location / Site</label>
                            <input type="text" value={locationName} onChange={e => setLocationName(e.target.value)} className={inputCls} placeholder="City or site" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Machine Blocks */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-6 pb-20 mt-2 px-1">
                {blocks.map((block, index) => (
                    <MachineBlockRenderer 
                        key={block.id} 
                        block={block} 
                        index={index} 
                        machines={machines}
                        isOnlyBlock={blocks.length === 1}
                        onUpdate={(updates) => updateBlock(block.id, updates)}
                        onRemove={() => removeBlock(block.id)}
                    />
                ))}

                <button 
                    onClick={addBlock}
                    className="w-full py-5 border-2 border-dashed border-slate-200 dark:border-dark-border hover:border-blue-400 rounded-3xl flex items-center justify-center gap-2 text-slate-500 dark:text-dark-muted hover:text-blue-600 transition-colors font-bold bg-slate-50 dark:bg-dark-bg hover:bg-blue-50"
                >
                    <Icons.Plus className="w-5 h-5" />
                    Add Another Machine
                </button>
            </div>
        </div>
    );
};

// ── SUB COMPONENT: MachineBlockRenderer ──
interface BlockProps {
    block: MachineBlock;
    index: number;
    machines: any[];
    isOnlyBlock: boolean;
    onUpdate: (updates: Partial<MachineBlock>) => void;
    onRemove: () => void;
}

const MachineBlockRenderer: React.FC<BlockProps> = ({ block, index, machines, isOnlyBlock, onUpdate, onRemove }) => {
    const [models, setModels] = useState<any[]>([]);
    const [bomParts, setBomParts] = useState<any[]>([]);
    const [search, setSearch] = useState('');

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
                console.error(err);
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
        }
    }, [block.model_id, models]);

    // Handle initial part population if model changes and we want defaults
    // Wait, the user can have existing selectedParts. If we change model, we probably shouldn't auto-select defaults
    // unless selectedParts is empty. Let's leave auto-select out for simplicity, or only do it if empty.

    const visibleParts = useMemo(() => {
        const partsMap = new Map<string, any>();
        
        // 1. Include all selected parts for this block
        Object.values(block.selectedParts).forEach(sp => {
            partsMap.set(sp.part_id, {
                part_id: { _id: sp.part_id, name: sp.part_name },
                quantity_required: null,
                isFromCurrentBOM: false,
            });
        });

        // 2. Include BOM parts from the currently selected model
        bomParts.forEach(bp => {
            const id = bp.part_id?._id || bp.part_id;
            partsMap.set(id, { ...bp, isFromCurrentBOM: true });
        });

        let result = Array.from(partsMap.values());
        
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(p => (p.part_id?.name || '').toLowerCase().includes(q));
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
    }, [block.selectedParts, bomParts, search]);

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

    const inputCls = 'w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2 text-[14px] font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all shadow-sm';
    const allFilteredSelected = visibleParts.length > 0 && visibleParts.every(p => !!block.selectedParts[p.part_id?._id || p.part_id]);

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col shrink-0 min-h-[400px]">
            {/* Block Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg rounded-t-3xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 border border-blue-200 text-sm font-black text-blue-700 shadow-sm">
                        {index + 1}
                    </div>
                    <div className="flex-1 max-w-xs">
                        <select 
                            value={block.machine_id} 
                            onChange={e => {
                                const mId = e.target.value;
                                const mName = machines.find(m => m._id === mId)?.name || '';
                                onUpdate({ machine_id: mId, machine_name: mName, model_id: '', model_name: '' });
                            }} 
                            className={inputCls}
                        >
                            <option value="">Select Machine</option>
                            {machines.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 max-w-xs">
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
                            <option value="">{block.machine_id ? 'Select Model' : 'Pick machine first'}</option>
                            {models.map(m => <option key={m._id} value={m._id}>{m.model_number}</option>)}
                        </select>
                    </div>
                    {(block.model_id || Object.keys(block.selectedParts).length > 0) && (
                        <div className="relative w-64 ml-auto">
                            <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Filter parts..."
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2 text-[14px] font-medium text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all shadow-sm"
                            />
                        </div>
                    )}
                </div>
                {!isOnlyBlock && (
                    <button onClick={onRemove} className="text-slate-400 hover:text-red-500 hover:bg-red-50 hover:border-red-200 border border-transparent p-2.5 rounded-xl transition-all shadow-sm bg-white dark:bg-dark-card">
                        <Icons.Trash className="w-4 h-4" />
                    </button>
                )}
            </div>

            {/* Block Parts Table */}
            {visibleParts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-white dark:bg-dark-card rounded-b-3xl">
                    <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center mb-4 shadow-sm">
                        <Icons.Tools className="w-8 h-8 text-slate-400" />
                    </div>
                    {search ? (
                        <p className="text-slate-600 dark:text-slate-300 font-bold">No parts match your search.</p>
                    ) : (
                        <>
                            <p className="text-slate-800 dark:text-white font-bold text-base">Select a Machine and Model above</p>
                            <p className="text-slate-500 dark:text-dark-muted font-medium text-sm mt-1">BOM parts will appear here for selection</p>
                        </>
                    )}
                </div>
            ) : (
                <div className="flex-1 overflow-x-auto">
                    <table className="w-full table-fixed">
                        <colgroup>
                            <col className="w-[60px]" />
                            <col className="w-[60px]" />
                            <col />
                            <col className="w-[110px]" />
                            <col className="w-[130px]" />
                            <col className="w-[160px]" />
                            <col className="w-[160px]" />
                        </colgroup>
                        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-dark-bg/90 backdrop-blur-sm shadow-sm border-b border-slate-100 dark:border-dark-card">
                            <tr className="text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                                <th className="pl-6 pr-2 py-3 text-left">
                                    <button type="button" onClick={toggleAll}
                                        className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all bg-white dark:bg-dark-card ${allFilteredSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300 hover:border-blue-400'}`}>
                                        {allFilteredSelected && <Icons.Check className="w-3.5 h-3.5 text-white" />}
                                    </button>
                                </th>
                                <th className="px-2 py-3 text-left">#</th>
                                <th className="px-3 py-3 text-left">Part Name</th>
                                <th className="px-3 py-3 text-center">BOM QTY</th>
                                <th className="px-3 py-3 text-center">Sheet Qty</th>
                                <th className="px-3 py-3 text-left">Size / Spec</th>
                                <th className="px-3 py-3 text-left">Notes</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {visibleParts.map((bomPart, idx) => {
                                const id = bomPart.part_id?._id || bomPart.part_id;
                                const isSelected = !!block.selectedParts[id];
                                const partData = block.selectedParts[id] || {};

                                return (
                                    <tr
                                        key={id}
                                        className={`transition-colors group ${
                                            isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50 dark:hover:bg-dark-hover'
                                        }`}
                                    >
                                        {/* Checkbox */}
                                        <td className="pl-6 pr-2 py-4 cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all bg-white dark:bg-dark-card ${
                                                isSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300 group-hover:border-blue-400'
                                            }`}>
                                                {isSelected && <Icons.Check className="w-3.5 h-3.5 text-white" />}
                                            </div>
                                        </td>
                                        {/* Row # */}
                                        <td className="px-2 py-4 text-xs font-bold text-slate-500 dark:text-dark-muted cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            {idx + 1}
                                        </td>
                                        {/* Part Name — fills remaining space */}
                                        <td className="px-3 py-4 cursor-pointer overflow-hidden" onClick={() => togglePart(bomPart)}>
                                            <span
                                                className={`text-[14px] font-bold transition-colors block truncate ${isSelected ? 'text-slate-900 dark:text-dark-text' : 'text-slate-600 dark:text-slate-300 group-hover:text-blue-600'}`}
                                                title={bomPart.part_id?.name || 'Unknown Part'}
                                            >
                                                {bomPart.part_id?.name || 'Unknown Part'}
                                            </span>
                                        </td>
                                        {/* BOM (read-only) */}
                                        <td className="px-3 py-4 text-center cursor-pointer" onClick={() => togglePart(bomPart)}>
                                            <span className="text-[13px] font-bold text-slate-400 bg-slate-100 dark:bg-dark-hover px-2.5 py-1 rounded-md">{bomPart.quantity_required || '–'}</span>
                                        </td>
                                        {/* Qty input */}
                                        <td className="px-3 py-4">
                                            {isSelected ? (
                                                <input
                                                    type="number" min="1" value={partData.quantity || 1}
                                                    onChange={e => updatePartDetails(id, 'quantity', parseInt(e.target.value))}
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-[14px] font-bold text-slate-900 dark:text-dark-text text-center focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus:outline-none transition-all shadow-sm"
                                                />
                                            ) : <span className="text-slate-400 text-sm font-bold block text-center">–</span>}
                                        </td>
                                        {/* Size / Spec input */}
                                        <td className="px-3 py-4">
                                            {isSelected ? (
                                                <input
                                                    type="text" value={partData.manual_size || ''}
                                                    onChange={e => updatePartDetails(id, 'manual_size', e.target.value)}
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-[13px] font-medium text-slate-900 dark:text-dark-text focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus:outline-none transition-all placeholder:text-slate-400 shadow-sm"
                                                    placeholder="e.g. 5×5"
                                                />
                                            ) : <span className="text-slate-400 text-sm font-bold">–</span>}
                                        </td>
                                        {/* Notes input */}
                                        <td className="px-3 py-4">
                                            {isSelected ? (
                                                <input
                                                    type="text" value={partData.notes || ''}
                                                    onChange={e => updatePartDetails(id, 'notes', e.target.value)}
                                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-[13px] font-medium text-slate-900 dark:text-dark-text focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus:outline-none transition-all placeholder:text-slate-400 shadow-sm"
                                                    placeholder="Optional..."
                                                />
                                            ) : <span className="text-slate-400 text-sm font-bold">–</span>}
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
