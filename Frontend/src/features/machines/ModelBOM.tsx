import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';

interface ModelBOMProps {
    model: any | null;
    onBOMUpdated?: (partsCount: number) => void;
}

const BOMRow = ({ p, index, item, handleUpdatePart, handleRemovePart }: any) => {
    const [qty, setQty] = useState(p.quantity_required);
    const [manualSize, setManualSize] = useState(p.manual_size || '');

    useEffect(() => {
        setQty(p.quantity_required);
        setManualSize(p.manual_size || '');
    }, [p.quantity_required, p.manual_size]);

    return (
        <tr className="hover:bg-white/[0.02] transition-colors group">
            <td className="px-6 py-3 text-slate-400 text-center">
                {index + 1}
            </td>
            <td className="px-6 py-3 font-medium text-white">
                <div>{item.name}</div>
                {item.description && (
                    <div className="text-xs text-slate-500 mt-0.5 whitespace-normal max-w-xs leading-snug">
                        {item.description}
                    </div>
                )}
            </td>
            <td className="px-6 py-3 text-center">
                <input
                    type="text"
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    onBlur={() => {
                        if (manualSize !== (p.manual_size || '')) {
                            handleUpdatePart(index, 'manual_size', manualSize);
                        }
                    }}
                    placeholder="Enter Size/Part No"
                    className="w-32 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 text-center text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors mx-auto block"
                />
            </td>
            <td className="px-6 py-3 text-center">
                <input
                    type="number"
                    min="1"
                    step="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    onBlur={() => {
                        const val = parseInt(qty, 10);
                        if (!isNaN(val) && val > 0) {
                            handleUpdatePart(index, 'quantity_required', val);
                        } else {
                            setQty(p.quantity_required);
                        }
                    }}
                    className="w-16 bg-black/20 border border-white/10 rounded-lg px-2 py-1.5 text-center text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors mx-auto block"
                />
            </td>
            <td className="px-6 py-3">
                <div className="flex items-center justify-center">
                    <button 
                        onClick={() => handleRemovePart(index)}
                        className="p-2 text-red-400 hover:bg-red-500/20 rounded-lg transition-all shadow-sm bg-red-500/10 border border-red-500/20"
                        title="Remove from BOM"
                    >
                        <Icons.Trash className="w-4 h-4" />
                    </button>
                </div>
            </td>
        </tr>
    );
};

export const ModelBOM: React.FC<ModelBOMProps> = ({ model, onBOMUpdated }) => {
    const [parts, setParts] = useState<any[]>([]);
    const [inventoryItems, setInventoryItems] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [saving, setSaving] = useState(false);
    const [partToDelete, setPartToDelete] = useState<number | null>(null);

    useEffect(() => {
        if (model) {
            setParts(model.parts || []);
        } else {
            setParts([]);
        }
    }, [model]);

    useEffect(() => {
        const fetchInventory = async () => {
            try {
                const res = await api.get('/inventory/items');
                setInventoryItems(res.data.data);
            } catch (error) {
                console.error('Error fetching inventory:', error);
            }
        };
        fetchInventory();
    }, []);

    const filteredInventory = useMemo(() => {
        let available = inventoryItems.filter(item => !parts.some(p => p.part_id?._id === item._id));
        if (searchQuery) {
            const lowerQ = searchQuery.toLowerCase();
            available = available.filter(item => 
                item.name.toLowerCase().includes(lowerQ) || 
                item.sku.toLowerCase().includes(lowerQ) ||
                (item.in_use && item.in_use.toLowerCase().includes(lowerQ))
            );
        }
        return available.slice(0, 20); // Fetches 20 but UI limits view to ~5 visually
    }, [searchQuery, inventoryItems, parts]);

    const handleAddPart = async (inventoryItem: any) => {
        if (!model) return;
        
        // Optimistic part object with populated item for UI
        const newPart = {
            part_id: inventoryItem,
            quantity_required: 1,
            manual_price: undefined,
            manual_size: undefined,
        };

        const updatedPartsPayload = [
            ...parts.map(p => ({ 
                part_id: p.part_id._id || p.part_id, 
                quantity_required: p.quantity_required, 
                manual_price: p.manual_price,
                manual_size: p.manual_size,
                notes: p.notes 
            })),
            { part_id: inventoryItem._id, quantity_required: 1, manual_price: undefined, manual_size: undefined }
        ];

        // Optimistic UI update for instant feedback
        const previousParts = [...parts];
        setParts([...parts, newPart]);
        setSearchQuery('');
        setIsSearching(false);

        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedPartsPayload });
            setParts(res.data.data.parts);
            onBOMUpdated?.(updatedPartsPayload.length);
        } catch (error: any) {
            alert(error.message);
            setParts(previousParts); // Revert on failure
        } finally {
            setSaving(false);
        }
    };

    const handleRemovePartClick = (index: number) => {
        setPartToDelete(index);
    };

    const confirmRemovePart = async () => {
        if (!model || partToDelete === null) return;
        const index = partToDelete;
        setPartToDelete(null);

        const previousParts = [...parts];
        const newPartsUI = parts.filter((_, i) => i !== index);

        const updatedPartsPayload = newPartsUI.map(p => ({ 
            part_id: p.part_id._id || p.part_id, 
            quantity_required: p.quantity_required, 
            manual_price: p.manual_price,
            manual_size: p.manual_size,
            notes: p.notes 
        }));

        // Optimistic UI update
        setParts(newPartsUI);

        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedPartsPayload });
            setParts(res.data.data.parts);
            onBOMUpdated?.(updatedPartsPayload.length);
        } catch (error: any) {
            alert(error.message);
            setParts(previousParts); // Revert on failure
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePart = async (index: number, field: 'quantity_required' | 'manual_price' | 'manual_size', value: any) => {
        if (!model) return;
        
        // Check if value actually changed before saving
        if (parts[index][field] === value) return;

        const updatedParts = parts.map((p, i) => {
            const mapped: any = { 
                part_id: p.part_id._id || p.part_id, 
                quantity_required: p.quantity_required, 
                manual_price: p.manual_price,
                manual_size: p.manual_size,
                notes: p.notes 
            };
            if (i === index) {
                mapped[field] = value;
            }
            return mapped;
        });

        try {
            setSaving(true);
            // Optimistic UI update
            setParts(updatedParts.map((_, i) => i === index ? { ...parts[i], [field]: value } : parts[i]));
            
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedParts });
            setParts(res.data.data.parts);
        } catch (error: any) {
            alert(error.message);
            // Revert on error
            setParts(model.parts || []);
        } finally {
            setSaving(false);
        }
    };

    if (!model) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 p-6 text-center">
                <Icons.List className="w-12 h-12 mb-4 opacity-10" />
                <h3 className="text-lg font-semibold text-white mb-2">No Model Selected</h3>
                <p className="text-sm">Select a machine and a model to view its Bill of Materials</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#1e293b]">
            <div className="p-5 border-b border-white/5 bg-slate-900/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Icons.List className="w-5 h-5 text-indigo-400" />
                        Bill of Materials (BOM)
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">
                        Model: <strong className="text-white">{model.model_number}</strong>
                    </p>
                </div>
                
                <div className="relative w-full sm:w-72">
                    <div className="relative">
                        <Icons.Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Add part from inventory..."
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setIsSearching(true);
                            }}
                            onFocus={() => setIsSearching(true)}
                            className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {isSearching && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[#0f172a] border border-white/10 rounded-xl shadow-2xl overflow-y-auto max-h-[350px] z-10">
                            {filteredInventory.length > 0 ? (
                                filteredInventory.map(item => (
                                    <button
                                        key={item._id}
                                        onClick={() => handleAddPart(item)}
                                        className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 flex items-center justify-between"
                                    >
                                        <div>
                                            <div className="text-sm font-medium text-white">{item.name}</div>
                                            {item.description && (
                                                <div className="text-[10px] text-slate-500 mt-0.5 whitespace-normal line-clamp-2">
                                                    {item.description}
                                                </div>
                                            )}
                                            <div className="text-[10px] text-slate-400 mt-1">IN USE: {item.in_use || 'None'}</div>
                                        </div>
                                        <Icons.Plus className="w-4 h-4 text-indigo-400" />
                                    </button>
                                ))
                            ) : (
                                <div className="px-4 py-3 text-sm text-slate-400 text-center">
                                    No parts found
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {partToDelete !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4 transform transition-all scale-100 opacity-100">
                        <div className="flex items-center gap-3 text-red-400 mb-2">
                            <Icons.AlertTriangle className="w-6 h-6" />
                            <h3 className="text-lg font-bold text-white">Remove Part</h3>
                        </div>
                        <p className="text-slate-400 text-sm mb-6 mt-2">
                            Are you sure you want to remove this part from the BOM? This action cannot be undone.
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button 
                                onClick={() => setPartToDelete(null)}
                                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/5 transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={confirmRemovePart}
                                className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all flex items-center gap-2"
                            >
                                <Icons.Trash className="w-4 h-4" /> Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-x-auto relative">
                {saving && (
                    <div className="absolute top-2 right-2 flex items-center gap-2 bg-indigo-500/20 text-indigo-400 px-3 py-1.5 rounded-full text-xs font-medium z-10 animate-pulse">
                        <Icons.Refresh className="w-3 h-3 animate-spin" /> Saving...
                    </div>
                )}
                <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-black/20 text-slate-400 text-xs uppercase font-semibold sticky top-0 z-0">
                        <tr>
                            <th className="px-6 py-4 w-16 text-center">Sr. No</th>
                            <th className="px-6 py-4">Part Name</th>
                            <th className="px-6 py-4 text-center">Size / Part No.</th>
                            <th className="px-6 py-4 text-center">QTY</th>
                            <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {parts.map((p, index) => {
                            const item = p.part_id;
                            if (!item) return null;

                            return (
                                <BOMRow 
                                    key={index} 
                                    p={p} 
                                    index={index} 
                                    item={item} 
                                    handleUpdatePart={handleUpdatePart} 
                                    handleRemovePart={handleRemovePartClick} 
                                />
                            );
                        })}

                        {parts.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                                    No parts added to this model yet. Search above to add parts.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            {isSearching && (
                <div 
                    className="fixed inset-0 z-0 bg-transparent" 
                    onClick={() => setIsSearching(false)} 
                />
            )}
        </div>
    );
};
