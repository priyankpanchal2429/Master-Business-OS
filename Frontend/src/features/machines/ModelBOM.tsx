import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';

interface ModelBOMProps {
    model: any | null;
}

export const ModelBOM: React.FC<ModelBOMProps> = ({ model }) => {
    const [parts, setParts] = useState<any[]>([]);
    const [inventoryItems, setInventoryItems] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    
    // For editing quantity inline
    const [editingPartIndex, setEditingPartIndex] = useState<number | null>(null);
    const [editQuantity, setEditQuantity] = useState<number>(0);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (model) {
            // The model already comes populated with parts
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
                item.name.toLowerCase().includes(lowerQ) || item.sku.toLowerCase().includes(lowerQ)
            );
        }
        return available.slice(0, 20); // show max 20 results with scroll
    }, [searchQuery, inventoryItems, parts]);

    const handleAddPart = async (inventoryItem: any) => {
        if (!model) return;
        
        const newPart = {
            part_id: inventoryItem._id,
            quantity_required: 1, // Default to 1
        };

        // Prepare the payload (map existing parts back to unpopulated IDs for saving)
        const updatedParts = [
            ...parts.map(p => ({ part_id: p.part_id._id || p.part_id, quantity_required: p.quantity_required, notes: p.notes })),
            newPart
        ];

        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedParts });
            setParts(res.data.data.parts);
            setSearchQuery('');
            setIsSearching(false);
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleRemovePart = async (index: number) => {
        if (!model) return;
        if (!confirm('Remove this part from the BOM?')) return;

        const updatedParts = parts.filter((_, i) => i !== index)
            .map(p => ({ part_id: p.part_id._id || p.part_id, quantity_required: p.quantity_required, notes: p.notes }));

        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedParts });
            setParts(res.data.data.parts);
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleSaveQuantity = async (index: number) => {
        if (!model) return;
        
        const updatedParts = parts.map((p, i) => {
            const mapped = { part_id: p.part_id._id || p.part_id, quantity_required: p.quantity_required, notes: p.notes };
            if (i === index) {
                mapped.quantity_required = editQuantity;
            }
            return mapped;
        });

        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedParts });
            setParts(res.data.data.parts);
            setEditingPartIndex(null);
        } catch (error: any) {
            alert(error.message);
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
            {/* Header */}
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
                
                {/* Search / Add Part */}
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

                    {/* Search Results Dropdown */}
                    {isSearching && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[#0f172a] border border-white/10 rounded-xl shadow-2xl overflow-y-auto max-h-64 z-10">
                            {filteredInventory.length > 0 ? (
                                filteredInventory.map(item => (
                                    <button
                                        key={item._id}
                                        onClick={() => handleAddPart(item)}
                                        className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 flex items-center justify-between"
                                    >
                                        <div>
                                            <div className="text-sm font-medium text-white">{item.name}</div>
                                            <div className="text-[10px] text-slate-500">SKU: {item.sku}</div>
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

            {/* Parts Table */}
            <div className="flex-1 overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-black/20 text-slate-400 text-xs uppercase font-semibold sticky top-0">
                        <tr>
                            <th className="px-6 py-4">Part Name</th>
                            <th className="px-6 py-4">SKU</th>
                            <th className="px-6 py-4 text-right">Unit Price</th>
                            <th className="px-6 py-4 text-right">Qty Req.</th>
                            <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {parts.map((p, index) => {
                            const item = p.part_id;
                            if (!item) return null; // Safety check

                            return (
                                <tr key={index} className="hover:bg-white/[0.02] transition-colors">
                                    <td className="px-6 py-4 font-medium text-white">
                                        {item.name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">
                                        {item.sku}
                                    </td>
                                    <td className="px-6 py-4 text-right text-slate-300">
                                        ₹{item.unit_price?.toLocaleString()}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {editingPartIndex === index ? (
                                            <div className="flex items-center justify-end gap-2">
                                                <input
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={editQuantity}
                                                    onChange={(e) => setEditQuantity(Number(e.target.value))}
                                                    className="w-20 bg-black/40 border border-white/20 rounded px-2 py-1 text-right text-sm text-white focus:outline-none focus:border-indigo-500"
                                                />
                                                <button 
                                                    onClick={() => handleSaveQuantity(index)}
                                                    disabled={saving}
                                                    className="p-1 hover:bg-emerald-500/20 text-emerald-400 rounded"
                                                >
                                                    <Icons.Check className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => setEditingPartIndex(null)}
                                                    className="p-1 hover:bg-white/10 text-slate-400 rounded"
                                                >
                                                    <Icons.X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div 
                                                className="cursor-pointer hover:text-indigo-400 font-medium inline-flex items-center gap-2 group"
                                                onClick={() => {
                                                    setEditingPartIndex(index);
                                                    setEditQuantity(p.quantity_required);
                                                }}
                                            >
                                                {p.quantity_required}
                                                <Icons.Edit className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center">
                                            <button 
                                                onClick={() => handleRemovePart(index)}
                                                disabled={saving}
                                                className="p-1.5 hover:bg-red-500/10 text-slate-500 hover:text-red-400 rounded-lg transition-colors"
                                                title="Remove from BOM"
                                            >
                                                <Icons.Trash className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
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
            
            {/* Overlay to close search dropdown */}
            {isSearching && (
                <div 
                    className="fixed inset-0 z-0 bg-transparent" 
                    onClick={() => setIsSearching(false)} 
                />
            )}
        </div>
    );
};
