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
        <tr className="hover:bg-white/[0.015] transition-colors group border-b border-white/[0.04] last:border-0">
            {/* Sr. No */}
            <td className="px-4 py-3.5 text-center">
                <span className="text-xs font-mono text-slate-600 bg-white/[0.03] w-7 h-7 rounded-lg flex items-center justify-center mx-auto">
                    {index + 1}
                </span>
            </td>
            {/* Part Name */}
            <td className="px-4 py-3.5">
                <div className="font-semibold text-sm text-white">{item.name}</div>
                {item.description && (
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1 max-w-xs">{item.description}</div>
                )}
            </td>
            {/* Size / Part No */}
            <td className="px-4 py-3.5 text-center">
                <input
                    type="text"
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    onBlur={() => {
                        if (manualSize !== (p.manual_size || '')) {
                            handleUpdatePart(index, 'manual_size', manualSize);
                        }
                    }}
                    placeholder="e.g. 6205-2RS"
                    className="w-32 bg-slate-900/60 border border-white/[0.08] rounded-lg px-3 py-1.5 text-center text-xs text-white placeholder-slate-700 focus:outline-none focus:border-indigo-500/60 focus:bg-slate-900 transition-all mx-auto block"
                />
            </td>
            {/* QTY */}
            <td className="px-4 py-3.5 text-center">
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
                    className="w-16 bg-slate-900/60 border border-white/[0.08] rounded-lg px-2 py-1.5 text-center text-xs font-bold text-white focus:outline-none focus:border-indigo-500/60 focus:bg-slate-900 transition-all mx-auto block"
                />
            </td>
            {/* Delete */}
            <td className="px-4 py-3.5">
                <div className="flex items-center justify-center">
                    <button
                        onClick={() => handleRemovePart(index)}
                        className="p-2 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100 border border-transparent hover:border-red-500/20"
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
        return available.slice(0, 20);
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
            setParts(updatedParts.map((_, i) => i === index ? { ...parts[i], [field]: value } : parts[i]));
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
            <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                    <Icons.List className="w-7 h-7 text-slate-600" />
                </div>
                <div>
                    <h3 className="text-base font-semibold text-slate-400 mb-1">No Model Selected</h3>
                    <p className="text-sm text-slate-600">Select a machine, then pick a model to view its BOM</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* BOM Panel Header */}
            <div className="px-5 pt-4 pb-3 border-b border-white/[0.06]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Left: Title + breadcrumb */}
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-6 h-6 rounded-lg bg-indigo-500/20 flex items-center justify-center">
                                <Icons.List className="w-3.5 h-3.5 text-indigo-400" />
                            </div>
                            <h2 className="text-sm font-bold text-white tracking-wide uppercase">Bill of Materials</h2>
                            {saving && (
                                <span className="flex items-center gap-1 text-[10px] font-medium text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20 animate-pulse ml-2">
                                    <Icons.Refresh className="w-2.5 h-2.5 animate-spin" /> Saving
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 pl-8">
                            <span className="text-[11px] text-slate-500">Model</span>
                            <span className="text-[11px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                                {model.model_number}
                            </span>
                            <span className="text-[10px] text-slate-600">·</span>
                            <span className="text-[10px] text-slate-600">{parts.length} {parts.length === 1 ? 'part' : 'parts'}</span>
                        </div>
                    </div>

                    {/* Right: Search to add */}
                    <div className="relative w-full sm:w-72 shrink-0">
                        <div className="relative">
                            <Icons.Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Search inventory to add part..."
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setIsSearching(true); }}
                                onFocus={() => setIsSearching(true)}
                                className="w-full bg-slate-900/60 border border-white/[0.08] rounded-xl pl-9 pr-4 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500/60 focus:bg-slate-900 transition-all"
                            />
                        </div>

                        {isSearching && (
                            <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-white/[0.08] rounded-xl shadow-2xl overflow-y-auto max-h-[320px] z-10">
                                {filteredInventory.length > 0 ? (
                                    filteredInventory.map(item => (
                                        <button
                                            key={item._id}
                                            onClick={() => handleAddPart(item)}
                                            className="w-full text-left px-4 py-3 hover:bg-white/[0.04] transition-colors border-b border-white/[0.04] last:border-0 flex items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                                                {item.description && (
                                                    <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{item.description}</div>
                                                )}
                                                <div className="text-[10px] text-slate-600 mt-0.5">IN USE: {item.in_use || 'None'}</div>
                                            </div>
                                            <div className="w-6 h-6 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0 text-indigo-400">
                                                <Icons.Plus className="w-3.5 h-3.5" />
                                            </div>
                                        </button>
                                    ))
                                ) : (
                                    <div className="px-4 py-6 text-sm text-slate-500 text-center">
                                        <Icons.Search className="w-5 h-5 mx-auto mb-2 opacity-40" />
                                        No matching parts found
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {partToDelete !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                                <Icons.AlertTriangle className="w-5 h-5 text-red-400" />
                            </div>
                            <h3 className="text-base font-bold text-white">Remove Part</h3>
                        </div>
                        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
                            Are you sure you want to remove this part from the BOM? This action cannot be undone.
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setPartToDelete(null)}
                                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/5 border border-white/[0.06] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmRemovePart}
                                className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all flex items-center gap-2"
                            >
                                <Icons.Trash className="w-4 h-4" /> Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* BOM Table */}
            <div className="flex-1 overflow-x-auto overflow-y-auto">
                {parts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
                        <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                            <Icons.List className="w-6 h-6 text-slate-700" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-slate-500 mb-1">No parts in this BOM</p>
                            <p className="text-xs text-slate-600">Search for inventory items above to add them</p>
                        </div>
                    </div>
                ) : (
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-950/40 border-b border-white/[0.06] text-slate-500 text-[10px] uppercase font-bold tracking-wider sticky top-0 z-0">
                            <tr>
                                <th className="px-4 py-3.5 w-14 text-center">#</th>
                                <th className="px-4 py-3.5">Part Name</th>
                                <th className="px-4 py-3.5 text-center">Size / Part No.</th>
                                <th className="px-4 py-3.5 text-center w-20">Qty</th>
                                <th className="px-4 py-3.5 text-center w-16">Remove</th>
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

            {/* Click-away to close search */}
            {isSearching && (
                <div
                    className="fixed inset-0 z-0 bg-transparent"
                    onClick={() => setIsSearching(false)}
                />
            )}
        </div>
    );
};
