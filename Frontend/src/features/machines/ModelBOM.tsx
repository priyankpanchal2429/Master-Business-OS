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
        <tr className="hover:bg-white/[0.01] transition-colors group border-b border-white/[0.04]">
            {/* Sr. No */}
            <td className="px-4 py-3 text-center">
                <span className="text-xs font-mono text-slate-600">
                    {index + 1}
                </span>
            </td>
            {/* Part Name */}
            <td className="px-4 py-3">
                <div className="font-semibold text-xs text-slate-200">{item.name}</div>
                {item.description && (
                    <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1 max-w-sm">{item.description}</div>
                )}
            </td>
            {/* Size / Part No */}
            <td className="px-4 py-3 text-center">
                <input
                    type="text"
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    onBlur={() => {
                        if (manualSize !== (p.manual_size || '')) {
                            handleUpdatePart(index, 'manual_size', manualSize);
                        }
                    }}
                    placeholder="—"
                    className="w-32 bg-transparent border-transparent hover:border-white/10 focus:border-slate-500/50 hover:bg-slate-800/30 focus:bg-slate-950 rounded px-2 py-1 text-center text-xs text-white placeholder-slate-700 focus:outline-none transition-all mx-auto block"
                />
            </td>
            {/* QTY */}
            <td className="px-4 py-3 text-center">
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
                    className="w-14 bg-transparent border-transparent hover:border-white/10 focus:border-slate-500/50 hover:bg-slate-800/30 focus:bg-slate-950 rounded px-2 py-1 text-center text-xs font-semibold text-white focus:outline-none transition-all mx-auto block"
                />
            </td>
            {/* Delete */}
            <td className="px-4 py-3">
                <div className="flex items-center justify-center">
                    <button
                        onClick={() => handleRemovePart(index)}
                        className="p-1.5 text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all rounded"
                        title="Remove from BOM"
                    >
                        <Icons.Trash className="w-3.5 h-3.5" />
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
        return available.slice(0, 15);
    }, [searchQuery, inventoryItems, parts]);

    const handleAddPart = async (inventoryItem: any) => {
        if (!model) return;
        const newPart = { part_id: inventoryItem, quantity_required: 1, manual_price: undefined, manual_size: undefined };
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
            setParts(previousParts);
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
        setParts(newPartsUI);
        try {
            setSaving(true);
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedPartsPayload });
            setParts(res.data.data.parts);
            onBOMUpdated?.(updatedPartsPayload.length);
        } catch (error: any) {
            alert(error.message);
            setParts(previousParts);
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePart = async (index: number, field: 'quantity_required' | 'manual_price' | 'manual_size', value: any) => {
        if (!model) return;
        if (parts[index][field] === value) return;
        const updatedParts = parts.map((p, i) => {
            const mapped: any = {
                part_id: p.part_id._id || p.part_id,
                quantity_required: p.quantity_required,
                manual_price: p.manual_price,
                manual_size: p.manual_size,
                notes: p.notes
            };
            if (i === index) mapped[field] = value;
            return mapped;
        });
        try {
            setSaving(true);
            setParts(parts.map((p, i) => i === index ? { ...p, [field]: value } : p));
            const res = await api.put(`/machines/models/${model._id}`, { parts: updatedParts });
            setParts(res.data.data.parts);
        } catch (error: any) {
            alert(error.message);
            setParts(model.parts || []);
        } finally {
            setSaving(false);
        }
    };

    if (!model) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/10">
                <span className="text-xs text-slate-600">Select a model to view Bill of Materials</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-slate-900/10">
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/[0.04]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Left: Breadcrumbs & status */}
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                Bill of Materials
                            </span>
                            {saving && (
                                <span className="flex items-center gap-1 text-[9px] font-medium text-slate-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                                    <Icons.Refresh className="w-2.5 h-2.5 animate-spin" /> Saving...
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                            <span>Model</span>
                            <span className="text-white font-bold bg-white/5 px-2 py-0.5 rounded border border-white/10">
                                {model.model_number}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-500">{parts.length} {parts.length === 1 ? 'part' : 'parts'}</span>
                        </div>
                    </div>

                    {/* Right: Modern Simple Search */}
                    <div className="relative w-full sm:w-64 shrink-0">
                        <div className="relative">
                            <Icons.Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                            <input
                                type="text"
                                placeholder="Add part to BOM..."
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setIsSearching(true); }}
                                onFocus={() => setIsSearching(true)}
                                className="w-full bg-slate-950 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-slate-500 transition-colors"
                            />
                        </div>

                        {isSearching && (
                            <div className="absolute top-full left-0 right-0 mt-1.5 bg-slate-900 border border-white/10 rounded-lg shadow-xl overflow-y-auto max-h-64 z-10 divide-y divide-white/[0.04]">
                                {filteredInventory.length > 0 ? (
                                    filteredInventory.map(item => (
                                        <button
                                            key={item._id}
                                            onClick={() => handleAddPart(item)}
                                            className="w-full text-left px-3.5 py-2.5 hover:bg-white/5 transition-colors flex items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-slate-200 truncate">{item.name}</div>
                                                {item.description && (
                                                    <div className="text-[10px] text-slate-500 truncate mt-0.5">{item.description}</div>
                                                )}
                                                <div className="text-[9px] text-slate-600 mt-0.5 uppercase tracking-wide">In use: {item.in_use || '—'}</div>
                                            </div>
                                            <div className="text-slate-500 hover:text-slate-200">
                                                <Icons.Plus className="w-3.5 h-3.5" />
                                            </div>
                                        </button>
                                    ))
                                ) : (
                                    <div className="px-4 py-6 text-xs text-slate-500 text-center">
                                        No matching inventory items found
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto">
                {parts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <span className="text-xs text-slate-500">No parts linked. Search above to add.</span>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/[0.04] text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                                <th className="px-4 py-2.5 w-12 text-center">#</th>
                                <th className="px-4 py-2.5">Part Name</th>
                                <th className="px-4 py-2.5 text-center w-36">Size / Spec</th>
                                <th className="px-4 py-2.5 text-center w-20">Qty</th>
                                <th className="px-4 py-2.5 w-12 text-center"></th>
                            </tr>
                        </thead>
                        <tbody>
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
                        </tbody>
                    </table>
                )}
            </div>

            {/* Delete Modal */}
            {partToDelete !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-slate-900 border border-white/10 rounded-xl shadow-xl p-5 max-w-xs w-full mx-4">
                        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2">Remove Part</h3>
                        <p className="text-slate-400 text-xs mb-5 leading-relaxed">
                            Are you sure you want to remove this part from the BOM?
                        </p>
                        <div className="flex gap-2.5 justify-end">
                            <button
                                onClick={() => setPartToDelete(null)}
                                className="px-3 py-1.5 rounded text-xs font-medium text-slate-300 hover:bg-white/5 border border-white/10 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmRemovePart}
                                className="px-3 py-1.5 rounded text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
                            >
                                Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Click-away */}
            {isSearching && (
                <div
                    className="fixed inset-0 z-0 bg-transparent"
                    onClick={() => setIsSearching(false)}
                />
            )}
        </div>
    );
};
