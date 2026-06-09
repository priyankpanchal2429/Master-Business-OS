import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { createSheet, updateSheet, ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';

interface Props {
    sheet: ICustomerPartsSheet | null;
    onClose: () => void;
    onSaved: () => void;
}

export const CustomerPartsForm: React.FC<Props> = ({ sheet, onClose, onSaved }) => {
    // ── State ──
    const [customerName, setCustomerName] = useState(sheet?.customer_name || '');
    const [contactPerson, setContactPerson] = useState(sheet?.contact_person || '');
    const [phoneNumber, setPhoneNumber] = useState(sheet?.phone_number || '');
    const [locationName, setLocationName] = useState(sheet?.location_name || '');

    const [machines, setMachines] = useState<any[]>([]);
    const [selectedMachineId, setSelectedMachineId] = useState<string>(sheet?.machine_id?._id || sheet?.machine_id || '');
    
    const [models, setModels] = useState<any[]>([]);
    const [selectedModelId, setSelectedModelId] = useState<string>(sheet?.model_id?._id || sheet?.model_id || '');

    const [bomParts, setBomParts] = useState<any[]>([]);
    
    // selectedParts maps part_id -> { selected: boolean, quantity: number, manual_size: string, notes: string }
    const [selectedParts, setSelectedParts] = useState<Record<string, ISelectedPart>>({});

    const [saving, setSaving] = useState(false);
    const [partsSearch, setPartsSearch] = useState('');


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

    useEffect(() => {
        if (!selectedMachineId) {
            setModels([]);
            setBomParts([]);
            return;
        }
        const fetchModels = async () => {
            try {
                const res = await api.get(`/machines/${selectedMachineId}/models`);
                setModels(res.data.data || []);
            } catch (err) {
                console.error(err);
            }
        };
        fetchModels();
    }, [selectedMachineId]);

    useEffect(() => {
        if (!selectedModelId) {
            setBomParts([]);
            return;
        }
        const model = models.find(m => m._id === selectedModelId);
        if (model && model.parts) {
            setBomParts(model.parts);
            
            if (!sheet) {
                const defaults: Record<string, ISelectedPart> = {};
                model.parts.forEach((p: any) => {
                    const id = p.part_id?._id || p.part_id;
                    defaults[id] = {
                        part_id: id,
                        part_name: p.part_id?.name || 'Unknown Part',
                        quantity: p.quantity_required || 1,
                        manual_size: p.manual_size || '',
                        notes: p.notes || ''
                    };
                });
                setSelectedParts(defaults);
            }
        }
    }, [selectedModelId, models, sheet]);

    useEffect(() => {
        if (sheet && sheet.parts) {
            const initial: Record<string, ISelectedPart> = {};
            sheet.parts.forEach(p => {
                initial[p.part_id] = { ...p };
            });
            setSelectedParts(initial);
        }
    }, [sheet]);

    // ── Derived ──
    const visibleParts = useMemo(() => {
        const partsMap = new Map<string, any>();
        
        // 1. Always include all currently selected parts (even from other models)
        Object.values(selectedParts).forEach(sp => {
            partsMap.set(sp.part_id, {
                part_id: { _id: sp.part_id, name: sp.part_name },
                quantity_required: null, // Unknown BOM qty if from another model
                isFromCurrentBOM: false,
            });
        });

        // 2. Include BOM parts from the currently selected model
        bomParts.forEach(bp => {
            const id = bp.part_id?._id || bp.part_id;
            partsMap.set(id, {
                ...bp,
                isFromCurrentBOM: true,
            });
        });

        let result = Array.from(partsMap.values());
        
        // 3. Filter by search
        if (partsSearch.trim()) {
            const q = partsSearch.toLowerCase();
            result = result.filter(p => (p.part_id?.name || '').toLowerCase().includes(q));
        }
        
        // 4. Sort: Selected first, then alphabetically
        return result.sort((a, b) => {
            const idA = a.part_id?._id || a.part_id;
            const idB = b.part_id?._id || b.part_id;
            const selA = !!selectedParts[idA];
            const selB = !!selectedParts[idB];
            
            if (selA && !selB) return -1;
            if (!selA && selB) return 1;
            
            const nameA = (a.part_id?.name || '').toLowerCase();
            const nameB = (b.part_id?.name || '').toLowerCase();
            return nameA.localeCompare(nameB);
        });
    }, [selectedParts, bomParts, partsSearch]);

    const selectedCount = Object.keys(selectedParts).length;
    const totalQty = Object.values(selectedParts).reduce((sum, p) => sum + (p.quantity || 0), 0);

    // ── Handlers ──
    const togglePart = (bomPart: any) => {
        const id = bomPart.part_id?._id || bomPart.part_id;
        setSelectedParts(prev => {
            const next = { ...prev };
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
            return next;
        });
    };

    const toggleAll = () => {
        const allSelected = visibleParts.every(p => !!selectedParts[p.part_id?._id || p.part_id]);
        setSelectedParts(prev => {
            const next = { ...prev };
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
            return next;
        });
    };

    const updatePartDetails = (id: string, field: keyof ISelectedPart, value: any) => {
        setSelectedParts(prev => {
            if (!prev[id]) return prev;
            return { ...prev, [id]: { ...prev[id], [field]: value } };
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const partsArray = Object.values(selectedParts);
            const payload: Partial<ICustomerPartsSheet> = {
                customer_name: customerName,
                contact_person: contactPerson,
                phone_number: phoneNumber,
                location_name: locationName,
                parts: partsArray
            };
            if (selectedMachineId) payload.machine_id = selectedMachineId;
            if (selectedModelId) payload.model_id = selectedModelId;

            if (sheet && sheet._id) {
                await updateSheet(sheet._id, payload);
            } else {
                await createSheet(payload);
            }
            onSaved();
        } catch (error) {
            console.error('Error saving sheet', error);
            const msg = (error as any).response?.data?.message || (error as any).message || 'Unknown error';
            alert(`Failed to save the sheet: ${msg}`);
        } finally {
            setSaving(false);
        }
    };

    const allFilteredSelected = visibleParts.length > 0 && visibleParts.every(p => !!selectedParts[p.part_id?._id || p.part_id]);

    // Shared input styles
    const inputCls = 'w-full bg-slate-950/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 transition-colors';

    return (
        <div className="flex flex-col h-full w-full gap-5">

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* HEADER BAR                                                 */}
            {/* ═══════════════════════════════════════════════════════════ */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-6xl font-black text-white tracking-tighter drop-shadow-2xl">
                            {sheet ? 'Edit' : 'New'} Parts Sheet
                        </h1>
                        <p className="text-xl text-slate-400 font-light mt-1">
                            {customerName || 'Untitled'} {selectedMachineId ? `• ${machines.find(m => m._id === selectedMachineId)?.name || ''}` : ''}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={onClose} className="px-5 py-2.5 text-slate-400 hover:text-white transition-colors font-bold rounded-xl hover:bg-white/5">
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving || !customerName}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2"
                    >
                        {saving ? <><Icons.Loader className="w-4 h-4 animate-spin" /> Saving...</> : <><Icons.Check className="w-4 h-4" /> Save Sheet</>}
                    </button>
                </div>
            </header>

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* COLLAPSIBLE DETAILS STRIP                                  */}
            {/* ═══════════════════════════════════════════════════════════ */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-white/[0.06] overflow-hidden">
                <div className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.02] flex items-center gap-2">
                    <Icons.Users className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Customer & Machine Details</span>
                </div>
                <div className="px-5 pb-5">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-4">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Customer Name <span className="text-red-400">*</span></label>
                            <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} className={inputCls} placeholder="Company / Name" required />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Contact Person</label>
                            <input type="text" value={contactPerson} onChange={e => setContactPerson(e.target.value)} className={inputCls} placeholder="Contact name" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Phone</label>
                            <input type="text" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} className={inputCls} placeholder="+1 234 567 8900" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Location / Site</label>
                            <input type="text" value={locationName} onChange={e => setLocationName(e.target.value)} className={inputCls} placeholder="City or site" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Machine</label>
                            <select value={selectedMachineId} onChange={e => { setSelectedMachineId(e.target.value); setSelectedModelId(''); }} className={inputCls}>
                                <option value="">Select Machine</option>
                                {machines.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Model</label>
                            <select value={selectedModelId} onChange={e => setSelectedModelId(e.target.value)} className={inputCls} disabled={!selectedMachineId}>
                                <option value="">{selectedMachineId ? 'Select Model' : 'Pick machine first'}</option>
                                {models.map(m => <option key={m._id} value={m._id}>{m.model_number}</option>)}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* PARTS SELECTION — Full Width                               */}
            {/* ═══════════════════════════════════════════════════════════ */}
            <div className="flex-1 bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-white/[0.06] flex flex-col min-h-0 overflow-hidden">

                {/* Toolbar */}
                <div className="px-4 py-2.5 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                        <Icons.Tools className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Parts</span>
                        {selectedCount > 0 && (
                            <div className="flex items-center gap-2 ml-1">
                                <span className="bg-indigo-500/15 text-indigo-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-indigo-500/20">
                                    {selectedCount} selected
                                </span>
                                <span className="bg-slate-700/50 text-slate-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/5">
                                    {totalQty} qty
                                </span>
                            </div>
                        )}
                    </div>
                    {/* Parts Search */}
                    {(selectedModelId || selectedCount > 0) && (
                        <div className="relative w-52">
                            <Icons.Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={partsSearch}
                                onChange={e => setPartsSearch(e.target.value)}
                                placeholder="Filter parts..."
                                className="w-full bg-slate-950/40 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                            />
                        </div>
                    )}
                </div>

                {/* Content */}
                {visibleParts.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
                        <div className="w-14 h-14 rounded-2xl bg-slate-700/30 border border-white/5 flex items-center justify-center mb-3">
                            <Icons.Tools className="w-7 h-7 text-slate-600" />
                        </div>
                        {partsSearch ? (
                            <p className="text-slate-500 text-sm">No parts match your search.</p>
                        ) : (
                            <>
                                <p className="text-slate-400 font-medium text-sm">Select a Machine and Model above</p>
                                <p className="text-slate-600 text-xs mt-1">BOM parts will appear here for selection</p>
                            </>
                        )}
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                        <table className="w-full">
                            <thead className="sticky top-0 z-10 bg-slate-800/95 backdrop-blur-sm">
                                <tr className="text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-white/[0.06]">
                                    <th className="pl-4 pr-1 py-2 w-8 text-left">
                                        <button type="button" onClick={toggleAll}
                                            className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${allFilteredSelected ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600 hover:border-slate-400'}`}>
                                            {allFilteredSelected && <Icons.Check className="w-2.5 h-2.5 text-white" />}
                                        </button>
                                    </th>
                                    <th className="px-3 py-2 text-left">#</th>
                                    <th className="px-3 py-2 text-left">Part Name</th>
                                    <th className="px-3 py-2 text-center w-16">BOM</th>
                                    <th className="px-3 py-2 text-center w-20">Qty</th>
                                    <th className="px-3 py-2 text-left w-32">Size / Spec</th>
                                    <th className="px-3 py-2 text-left w-32">Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleParts.map((bomPart, idx) => {
                                    const id = bomPart.part_id?._id || bomPart.part_id;
                                    const isSelected = !!selectedParts[id];
                                    const partData = selectedParts[id] || {};

                                    return (
                                        <tr
                                            key={id}
                                            className={`border-b border-white/[0.03] transition-colors group ${
                                                isSelected ? 'bg-indigo-500/[0.06]' : 'hover:bg-white/[0.02]'
                                            }`}
                                        >
                                            {/* Checkbox */}
                                            <td className="pl-4 pr-1 py-3 cursor-pointer" onClick={() => togglePart(bomPart)}>
                                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                                                    isSelected ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600 group-hover:border-slate-400'
                                                }`}>
                                                    {isSelected && <Icons.Check className="w-2.5 h-2.5 text-white" />}
                                                </div>
                                            </td>

                                            {/* Index */}
                                            <td className="px-3 py-3 text-xs text-slate-600 font-mono cursor-pointer" onClick={() => togglePart(bomPart)}>
                                                {idx + 1}
                                            </td>

                                            {/* Part Name */}
                                            <td className="px-3 py-3 cursor-pointer" onClick={() => togglePart(bomPart)}>
                                                <span className={`text-sm font-medium transition-colors ${isSelected ? 'text-white' : 'text-slate-400 group-hover:text-slate-300'}`}>
                                                    {bomPart.part_id?.name || 'Unknown Part'}
                                                </span>
                                            </td>

                                            {/* BOM Qty */}
                                            <td className="px-3 py-3 text-center cursor-pointer" onClick={() => togglePart(bomPart)}>
                                                <span className="text-[10px] font-bold text-slate-600">{bomPart.quantity_required || '–'}</span>
                                            </td>

                                            {/* Editable Qty */}
                                            <td className="px-2 py-2.5">
                                                {isSelected ? (
                                                    <input type="number" min="1" value={partData.quantity || 1}
                                                        onChange={e => updatePartDetails(id, 'quantity', parseInt(e.target.value))}
                                                        className="w-full bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-xs text-white text-center focus:border-indigo-500/50 focus:outline-none" />
                                                ) : <span className="text-slate-700 text-xs block text-center">–</span>}
                                            </td>

                                            {/* Editable Size */}
                                            <td className="px-2 py-2.5">
                                                {isSelected ? (
                                                    <input type="text" value={partData.manual_size || ''}
                                                        onChange={e => updatePartDetails(id, 'manual_size', e.target.value)}
                                                        className="w-full bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:border-indigo-500/50 focus:outline-none"
                                                        placeholder="e.g. 5x5" />
                                                ) : <span className="text-slate-700 text-xs">–</span>}
                                            </td>

                                            {/* Editable Notes */}
                                            <td className="px-2 py-2.5">
                                                {isSelected ? (
                                                    <input type="text" value={partData.notes || ''}
                                                        onChange={e => updatePartDetails(id, 'notes', e.target.value)}
                                                        className="w-full bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:border-indigo-500/50 focus:outline-none"
                                                        placeholder="Optional..." />
                                                ) : <span className="text-slate-700 text-xs">–</span>}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
