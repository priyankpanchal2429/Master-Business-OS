import React, { useState, useEffect } from 'react';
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

    useEffect(() => {
        // Fetch machines on mount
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

    return (
        <div className="flex flex-col h-full w-full">
            <div className="flex items-center justify-between mb-8 pb-4">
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
                            Fill customer details and select BOM parts
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white transition-colors font-bold">
                        Cancel
                    </button>
                    <button 
                        onClick={handleSave}
                        disabled={saving || !customerName}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-lg shadow-indigo-500/20"
                    >
                        {saving ? 'Saving...' : 'Save Sheet'}
                    </button>
                </div>
            </div>

            <form className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Col: Details */}
                <div className="space-y-6">
                    <div className="bg-[#1e293b] p-6 rounded-2xl border border-white/5">
                        <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-4">Customer Details</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Customer Name <span className="text-red-400">*</span></label>
                                <input 
                                    type="text" 
                                    value={customerName} 
                                    onChange={e => setCustomerName(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                                    placeholder="Company / Individual"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Contact Person</label>
                                <input 
                                    type="text" 
                                    value={contactPerson} 
                                    onChange={e => setContactPerson(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                                    placeholder="Name of contact"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Phone Number</label>
                                <input 
                                    type="text" 
                                    value={phoneNumber} 
                                    onChange={e => setPhoneNumber(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                                    placeholder="+1 234 567 8900"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Location / Site</label>
                                <input 
                                    type="text" 
                                    value={locationName} 
                                    onChange={e => setLocationName(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                                    placeholder="City or Site name"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="bg-[#1e293b] p-6 rounded-2xl border border-white/5">
                        <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-4">Machine Reference</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1">Machine</label>
                                <select 
                                    value={selectedMachineId}
                                    onChange={(e) => {
                                        setSelectedMachineId(e.target.value);
                                        setSelectedModelId('');
                                    }}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="">-- Select Machine --</option>
                                    {machines.map(m => (
                                        <option key={m._id} value={m._id}>{m.name}</option>
                                    ))}
                                </select>
                            </div>
                            {selectedMachineId && (
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 mb-1">Model</label>
                                    <select 
                                        value={selectedModelId}
                                        onChange={(e) => setSelectedModelId(e.target.value)}
                                        className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500"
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
                </div>

                {/* Right Col: Parts Selection */}
                <div className="lg:col-span-2 bg-[#1e293b] p-6 rounded-2xl border border-white/5 flex flex-col max-h-[800px]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">Required Parts Selection</h3>
                        <div className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full border border-white/10">
                            {Object.keys(selectedParts).length} parts selected
                        </div>
                    </div>
                    
                    {!selectedModelId ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-900/50 rounded-xl border border-dashed border-white/10">
                            <Icons.Tools className="w-12 h-12 text-slate-600 mb-3" />
                            <p className="text-slate-400">Select a Machine and Model first to load the BOM.</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                            {bomParts.length === 0 ? (
                                <div className="text-center p-8 text-slate-400">No parts found in this Model's BOM.</div>
                            ) : (
                                bomParts.map((bomPart) => {
                                    const id = bomPart.part_id?._id || bomPart.part_id;
                                    const isSelected = !!selectedParts[id];
                                    const partData = selectedParts[id] || {};

                                    return (
                                        <div 
                                            key={id} 
                                            className={`p-4 rounded-xl border transition-colors ${
                                                isSelected 
                                                ? 'bg-indigo-500/10 border-indigo-500/30' 
                                                : 'bg-slate-900/50 border-white/5 hover:bg-slate-800'
                                            }`}
                                        >
                                            <div className="flex items-start gap-4">
                                                <button 
                                                    type="button"
                                                    onClick={() => togglePart(bomPart)}
                                                    className={`mt-1 w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                                                        isSelected ? 'bg-indigo-500 border-indigo-500' : 'bg-slate-800 border-slate-600'
                                                    }`}
                                                >
                                                    {isSelected && <Icons.Check className="w-3 h-3 text-white" />}
                                                </button>
                                                
                                                <div className="flex-1">
                                                    <div className="font-bold text-white text-sm mb-1">{bomPart.part_id?.name || 'Unknown Part'}</div>
                                                    
                                                    {isSelected && (
                                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                                                            <div>
                                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Qty</label>
                                                                <input 
                                                                    type="number" 
                                                                    min="1"
                                                                    value={partData.quantity || 1}
                                                                    onChange={(e) => updatePartDetails(id, 'quantity', parseInt(e.target.value))}
                                                                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Size/Spec</label>
                                                                <input 
                                                                    type="text" 
                                                                    value={partData.manual_size || ''}
                                                                    onChange={(e) => updatePartDetails(id, 'manual_size', e.target.value)}
                                                                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                                                                    placeholder="e.g. 5x5"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Notes</label>
                                                                <input 
                                                                    type="text" 
                                                                    value={partData.notes || ''}
                                                                    onChange={(e) => updatePartDetails(id, 'notes', e.target.value)}
                                                                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                                                                    placeholder="Optional note"
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}
                </div>
            </form>
        </div>
    );
};
