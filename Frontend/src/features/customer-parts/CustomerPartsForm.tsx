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

    // Fetch machines on mount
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

    // Fetch models when machine changes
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

    // Load BOM parts when model changes
    useEffect(() => {
        if (!selectedModelId) {
            setBomParts([]);
            return;
        }
        const model = models.find(m => m._id === selectedModelId);
        if (model && model.parts) {
            setBomParts(model.parts);
            
            // If it's a new sheet, pre-select all parts from BOM by default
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

    // Initialize selected parts if editing
    useEffect(() => {
        if (sheet && sheet.parts) {
            const initial: Record<string, ISelectedPart> = {};
            sheet.parts.forEach(p => {
                initial[p.part_id] = { ...p };
            });
            setSelectedParts(initial);
        }
    }, [sheet]);

    // Filter BOM parts by search query
    const filteredBomParts = useMemo(() => {
        if (!partsSearch.trim()) return bomParts;
        const q = partsSearch.toLowerCase();
        return bomParts.filter(p => {
            const name = (p.part_id?.name || '').toLowerCase();
            return name.includes(q);
        });
    }, [bomParts, partsSearch]);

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

    const updatePartDetails = (id: string, field: keyof ISelectedPart, value: any) => {
        setSelectedParts(prev => {
            if (!prev[id]) return prev;
            return {
                ...prev,
                [id]: {
                    ...prev[id],
                    [field]: value
                }
            };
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

    const selectedCount = Object.keys(selectedParts).length;

    // Reusable input styling
    const inputClass = 'w-full bg-slate-950/60 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all';
    const selectClass = `${inputClass} appearance-none`;
    const labelClass = 'block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5';

    return (
        <div className="flex flex-col h-full w-full">
            {/* ── Header ── */}
            <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button 
                        onClick={onClose} 
                        className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-6xl font-black text-white tracking-tighter mb-0 drop-shadow-2xl">
                            {sheet ? 'Edit' : 'Create'} Parts Sheet
                        </h1>
                        <p className="text-xl text-slate-400 font-light mt-1">
                            Fill customer details and select parts from the BOM
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={onClose} 
                        className="px-5 py-2.5 text-slate-400 hover:text-white transition-colors font-bold rounded-xl hover:bg-white/5"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleSave}
                        disabled={saving || !customerName}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2"
                    >
                        {saving ? (
                            <>
                                <Icons.Loader className="w-4 h-4 animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-4 h-4" />
                                Save Sheet
                            </>
                        )}
                    </button>
                </div>
            </header>

            {/* ── Form Body ── */}
            <form className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
                
                {/* ── Left Sidebar: Customer Details + Machine Reference ── */}
                <div className="lg:col-span-4 xl:col-span-3 space-y-5">

                    {/* Customer Details Card */}
                    <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-white/[0.06] overflow-hidden">
                        <div className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.02] flex items-center gap-2">
                            <Icons.Users className="w-4 h-4 text-indigo-400" />
                            <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Customer Details</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className={labelClass}>Customer Name <span className="text-red-400">*</span></label>
                                <input 
                                    type="text" 
                                    value={customerName} 
                                    onChange={e => setCustomerName(e.target.value)}
                                    className={inputClass}
                                    placeholder="Company / Individual"
                                    required
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Contact Person</label>
                                <input 
                                    type="text" 
                                    value={contactPerson} 
                                    onChange={e => setContactPerson(e.target.value)}
                                    className={inputClass}
                                    placeholder="Name of contact"
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Phone Number</label>
                                <input 
                                    type="text" 
                                    value={phoneNumber} 
                                    onChange={e => setPhoneNumber(e.target.value)}
                                    className={inputClass}
                                    placeholder="+1 234 567 8900"
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Location / Site</label>
                                <input 
                                    type="text" 
                                    value={locationName} 
                                    onChange={e => setLocationName(e.target.value)}
                                    className={inputClass}
                                    placeholder="City or Site name"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Machine Reference Card */}
                    <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-white/[0.06] overflow-hidden">
                        <div className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.02] flex items-center gap-2">
                            <Icons.Settings className="w-4 h-4 text-amber-400" />
                            <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Machine Reference</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className={labelClass}>Machine</label>
                                <select 
                                    value={selectedMachineId}
                                    onChange={(e) => {
                                        setSelectedMachineId(e.target.value);
                                        setSelectedModelId('');
                                    }}
                                    className={selectClass}
                                >
                                    <option value="">-- Select Machine --</option>
                                    {machines.map(m => (
                                        <option key={m._id} value={m._id}>{m.name}</option>
                                    ))}
                                </select>
                            </div>
                            {selectedMachineId && (
                                <div>
                                    <label className={labelClass}>Model</label>
                                    <select 
                                        value={selectedModelId}
                                        onChange={(e) => setSelectedModelId(e.target.value)}
                                        className={selectClass}
                                    >
                                        <option value="">-- Select Model --</option>
                                        {models.map(m => (
                                            <option key={m._id} value={m._id}>{m.model_number}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Summary Card */}
                    {selectedCount > 0 && (
                        <div className="bg-gradient-to-br from-indigo-500/10 to-violet-500/10 rounded-2xl border border-indigo-500/20 p-5">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">Summary</span>
                                <span className="bg-indigo-500/20 text-indigo-300 text-xs font-black px-2.5 py-1 rounded-full border border-indigo-500/30">
                                    {selectedCount}
                                </span>
                            </div>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Total Parts</span>
                                    <span className="text-white font-bold">{selectedCount}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Total Qty</span>
                                    <span className="text-white font-bold">
                                        {Object.values(selectedParts).reduce((sum, p) => sum + (p.quantity || 0), 0)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Right: Parts Selection Panel ── */}
                <div className="lg:col-span-8 xl:col-span-9 bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-white/[0.06] flex flex-col min-h-0 overflow-hidden">
                    
                    {/* Parts Panel Header */}
                    <div className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Icons.Tools className="w-4 h-4 text-emerald-400" />
                            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Required Parts Selection</h3>
                            {selectedCount > 0 && (
                                <span className="bg-emerald-500/15 text-emerald-400 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/20 ml-1">
                                    {selectedCount} selected
                                </span>
                            )}
                        </div>
                        {selectedModelId && bomParts.length > 0 && (
                            <div className="relative w-full sm:w-56">
                                <Icons.Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={partsSearch}
                                    onChange={e => setPartsSearch(e.target.value)}
                                    placeholder="Search parts..."
                                    className="w-full bg-slate-950/50 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                                />
                            </div>
                        )}
                    </div>
                    
                    {/* Parts Content Area */}
                    {!selectedModelId ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
                            <div className="w-16 h-16 rounded-2xl bg-slate-700/30 border border-white/5 flex items-center justify-center mb-4">
                                <Icons.Tools className="w-8 h-8 text-slate-600" />
                            </div>
                            <p className="text-slate-400 font-medium">Select a Machine and Model first</p>
                            <p className="text-slate-600 text-sm mt-1">Parts from the BOM will appear here</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            {filteredBomParts.length === 0 ? (
                                <div className="text-center p-8 text-slate-500">
                                    {partsSearch ? 'No parts match your search.' : 'No parts found in this Model\'s BOM.'}
                                </div>
                            ) : (
                                <table className="w-full text-sm">
                                    {/* Sticky Table Header */}
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-slate-800/90 backdrop-blur-sm text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                                            <th className="pl-4 pr-2 py-2.5 text-left w-10">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const allSelected = filteredBomParts.every(p => {
                                                            const pid = p.part_id?._id || p.part_id;
                                                            return !!selectedParts[pid];
                                                        });
                                                        if (allSelected) {
                                                            // Deselect all filtered
                                                            setSelectedParts(prev => {
                                                                const next = { ...prev };
                                                                filteredBomParts.forEach(p => {
                                                                    const pid = p.part_id?._id || p.part_id;
                                                                    delete next[pid];
                                                                });
                                                                return next;
                                                            });
                                                        } else {
                                                            // Select all filtered
                                                            setSelectedParts(prev => {
                                                                const next = { ...prev };
                                                                filteredBomParts.forEach(p => {
                                                                    const pid = p.part_id?._id || p.part_id;
                                                                    if (!next[pid]) {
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
                                                        }
                                                    }}
                                                    className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                                                        filteredBomParts.length > 0 && filteredBomParts.every(p => !!selectedParts[p.part_id?._id || p.part_id])
                                                        ? 'bg-indigo-500 border-indigo-500' 
                                                        : 'border-slate-600 hover:border-slate-400'
                                                    }`}
                                                >
                                                    {filteredBomParts.length > 0 && filteredBomParts.every(p => !!selectedParts[p.part_id?._id || p.part_id]) && (
                                                        <Icons.Check className="w-2.5 h-2.5 text-white" />
                                                    )}
                                                </button>
                                            </th>
                                            <th className="px-2 py-2.5 text-left">Part Name</th>
                                            <th className="px-2 py-2.5 text-center w-20">Qty</th>
                                            <th className="px-2 py-2.5 text-left w-28">Size / Spec</th>
                                            <th className="px-2 py-2.5 text-left w-36">Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredBomParts.map((bomPart) => {
                                            const id = bomPart.part_id?._id || bomPart.part_id;
                                            const isSelected = !!selectedParts[id];
                                            const partData = selectedParts[id] || {};

                                            return (
                                                <tr
                                                    key={id}
                                                    className={`border-b border-white/[0.04] transition-colors cursor-pointer group ${
                                                        isSelected
                                                        ? 'bg-indigo-500/[0.06]'
                                                        : 'hover:bg-white/[0.02]'
                                                    }`}
                                                >
                                                    {/* Checkbox */}
                                                    <td className="pl-4 pr-2 py-2" onClick={() => togglePart(bomPart)}>
                                                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all shrink-0 ${
                                                            isSelected 
                                                            ? 'bg-indigo-500 border-indigo-500' 
                                                            : 'border-slate-600 group-hover:border-slate-400'
                                                        }`}>
                                                            {isSelected && <Icons.Check className="w-2.5 h-2.5 text-white" />}
                                                        </div>
                                                    </td>

                                                    {/* Part Name */}
                                                    <td className="px-2 py-2" onClick={() => togglePart(bomPart)}>
                                                        <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-slate-400 group-hover:text-slate-300'}`}>
                                                            {bomPart.part_id?.name || 'Unknown Part'}
                                                        </span>
                                                        {bomPart.quantity_required && (
                                                            <span className="ml-2 text-[9px] font-bold text-slate-600">
                                                                (BOM: {bomPart.quantity_required})
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Qty */}
                                                    <td className="px-2 py-1.5">
                                                        {isSelected ? (
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={partData.quantity || 1}
                                                                onChange={(e) => updatePartDetails(id, 'quantity', parseInt(e.target.value))}
                                                                className="w-full bg-slate-950/60 border border-white/10 rounded-md px-2 py-1 text-xs text-white text-center focus:border-indigo-500/60 focus:outline-none transition-all"
                                                            />
                                                        ) : (
                                                            <span className="text-slate-600 text-xs block text-center">–</span>
                                                        )}
                                                    </td>

                                                    {/* Size */}
                                                    <td className="px-2 py-1.5">
                                                        {isSelected ? (
                                                            <input
                                                                type="text"
                                                                value={partData.manual_size || ''}
                                                                onChange={(e) => updatePartDetails(id, 'manual_size', e.target.value)}
                                                                className="w-full bg-slate-950/60 border border-white/10 rounded-md px-2 py-1 text-xs text-white focus:border-indigo-500/60 focus:outline-none transition-all"
                                                                placeholder="5x5"
                                                            />
                                                        ) : (
                                                            <span className="text-slate-600 text-xs">–</span>
                                                        )}
                                                    </td>

                                                    {/* Notes */}
                                                    <td className="px-2 py-1.5 pr-4">
                                                        {isSelected ? (
                                                            <input
                                                                type="text"
                                                                value={partData.notes || ''}
                                                                onChange={(e) => updatePartDetails(id, 'notes', e.target.value)}
                                                                className="w-full bg-slate-950/60 border border-white/10 rounded-md px-2 py-1 text-xs text-white focus:border-indigo-500/60 focus:outline-none transition-all"
                                                                placeholder="Note..."
                                                            />
                                                        ) : (
                                                            <span className="text-slate-600 text-xs">–</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}
                </div>
            </form>
        </div>
    );
};
