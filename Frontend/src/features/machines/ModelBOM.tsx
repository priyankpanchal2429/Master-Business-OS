import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { Icons } from '../../components/Icons';

interface ModelBOMProps {
    model: any | null;
    onBOMUpdated?: (partsCount: number) => void;
}

const BOMRow = ({ p, index, item, handleUpdatePart, handleRemovePart, onPreviewImage }: any) => {
    const [qty, setQty] = useState(p.quantity_required);
    const [manualSize, setManualSize] = useState(p.manual_size || '');

    useEffect(() => {
        setQty(p.quantity_required);
        setManualSize(p.manual_size || '');
    }, [p.quantity_required, p.manual_size]);

    return (
        <tr className="hover:bg-white/[0.02] transition-colors group border-b border-white/[0.04]">
            {/* Sr. No */}
            <td className="px-6 py-4 text-center">
                <span className="text-xs font-mono font-bold text-slate-500 bg-black/40 px-2 py-1 rounded-md">
                    {index + 1}
                </span>
            </td>
            {/* Part Name */}
            <td className="px-6 py-4">
                <div className="flex items-center gap-4">
                    {item.image_url ? (
                        <div 
                            className="w-12 h-12 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center p-1 shadow-inner cursor-pointer hover:border-indigo-500/50 transition-colors hover:shadow-[0_0_15px_rgba(99,102,241,0.2)] group/img"
                            onClick={() => onPreviewImage(item.image_url)}
                        >
                            <img src={item.image_url} alt={item.name} className="max-w-full max-h-full object-contain drop-shadow-md group-hover/img:scale-110 transition-transform duration-300" />
                        </div>
                    ) : (
                        <div className="w-12 h-12 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center shrink-0 shadow-inner">
                            <Icons.Inventory className="w-6 h-6 text-slate-500/50" />
                        </div>
                    )}
                    <div>
                        <div className="font-bold text-sm text-slate-200 group-hover:text-white transition-colors">{item.name}</div>
                        {item.description && (
                            <div className="text-xs font-medium text-slate-500 mt-1 line-clamp-1 max-w-lg">{item.description}</div>
                        )}
                    </div>
                </div>
            </td>
            {/* Size / Part No */}
            <td className="px-6 py-4 text-center">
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
                    className="w-40 bg-transparent border-transparent hover:border-white/20 focus:border-indigo-500/50 hover:bg-black/30 focus:bg-black/60 rounded-lg px-3 py-1.5 text-center text-sm font-medium text-white placeholder-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all mx-auto block"
                />
            </td>
            {/* QTY */}
            <td className="px-6 py-4 text-center">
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
                    className="w-20 bg-transparent border-transparent hover:border-white/20 focus:border-indigo-500/50 hover:bg-black/30 focus:bg-black/60 rounded-lg px-3 py-1.5 text-center text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all mx-auto block"
                />
            </td>
            {/* Delete */}
            <td className="px-6 py-4">
                <div className="flex items-center justify-center">
                    <button
                        onClick={() => handleRemovePart(index)}
                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all rounded-lg"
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
    const [previewImage, setPreviewImage] = useState<string | null>(null);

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
            alert(error.response?.data?.error || error.message);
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
            alert(error.response?.data?.error || error.message);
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
            alert(error.response?.data?.error || error.message);
            setParts(model.parts || []);
        } finally {
            setSaving(false);
        }
    };

    if (!model) {
        return (
            <div className="flex-1 flex items-center justify-center relative">
                {/* Background ambient glow */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-500/5 via-transparent to-transparent pointer-events-none" />
                <div className="flex flex-col items-center gap-6 z-10 opacity-60">
                    <div className="w-24 h-24 rounded-[2rem] bg-white/5 border border-white/10 flex items-center justify-center backdrop-blur-3xl shadow-2xl">
                        <Icons.Logo className="w-10 h-10 text-slate-400" />
                    </div>
                    <div className="text-center">
                        <h3 className="text-xl font-black text-white tracking-tight mb-2">Workspace Empty</h3>
                        <p className="text-sm font-medium text-slate-400 max-w-sm mx-auto">
                            Select a machine from the fleet above, then pick a specific model to begin editing its Bill of Materials.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-slate-900/20 relative z-10">
            {/* Ambient Background Gradient */}
            <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-indigo-500/5 to-transparent pointer-events-none" />

            {/* Header Area */}
            <div className="px-8 py-6 border-b border-white/[0.08] flex items-center justify-between relative z-50 backdrop-blur-sm">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
                        <Icons.Inventory className="w-7 h-7 text-indigo-400" />
                        Bill of Materials
                        {saving && (
                            <span className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-300 bg-indigo-500/20 px-2.5 py-0.5 rounded-full border border-indigo-500/30 uppercase tracking-widest shadow-lg ml-3">
                                <Icons.Refresh className="w-3 h-3 animate-spin" /> Saving
                            </span>
                        )}
                    </h2>
                    <p className="text-slate-400 mt-1.5 flex items-center gap-2 font-medium">
                        <span className="text-indigo-300">Model {model.model_number}</span>
                        <span className="w-1 h-1 rounded-full bg-slate-600" />
                        {parts.length} parts
                    </p>
                </div>

                {/* Click-away overlay for search */}
                {isSearching && (
                    <div
                        className="fixed inset-0 z-40 bg-black/10 backdrop-blur-[1px]"
                        onClick={() => setIsSearching(false)}
                    />
                )}

                {/* Floating Search */}
                <div className="relative w-full sm:w-80 shrink-0 z-50">
                    <div className="relative group">
                        <Icons.Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
                        <input
                            type="text"
                            placeholder="Add a part to this BOM..."
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setIsSearching(true); }}
                            onFocus={() => setIsSearching(true)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500/60 focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-xl"
                        />
                    </div>

                    {isSearching && (
                        <div className="absolute top-full left-0 right-0 mt-3 bg-slate-900/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-h-80 z-50 divide-y divide-white/[0.04]">
                            {filteredInventory.length > 0 ? (
                                filteredInventory.map(item => (
                                    <button
                                        key={item._id}
                                        onMouseDown={(e) => { e.preventDefault(); handleAddPart(item); }}
                                        className="w-full text-left px-5 py-3.5 hover:bg-white/5 transition-colors flex items-center justify-between gap-4 group"
                                    >
                                        <div className="flex items-center gap-4">
                                            {item.image_url ? (
                                                <div className="w-10 h-10 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                                    <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                                                </div>
                                            ) : (
                                                <div className="w-10 h-10 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center shrink-0">
                                                    <Icons.Inventory className="w-5 h-5 text-slate-500" />
                                                </div>
                                            )}
                                            <div className="flex flex-col">
                                                <span className="text-sm font-semibold text-white group-hover:text-indigo-300 transition-colors">{item.name}</span>
                                                <span className="text-xs text-slate-500 font-mono mt-0.5">{item.sku}</span>
                                            </div>
                                        </div>
                                        <Icons.Plus className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                                    </button>
                                ))
                            ) : (
                                <div className="p-5 text-center text-sm text-slate-500">
                                    No parts found.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Table Area */}
            <div className="p-8 z-20">
                {parts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                        <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                            <Icons.Inventory className="w-8 h-8 text-slate-500" />
                        </div>
                        <p className="text-base font-bold text-slate-400 mb-1">This BOM is empty</p>
                        <p className="text-sm font-medium text-slate-500">Search for inventory parts above to begin.</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-900/80 backdrop-blur-md border-b border-white/[0.08] sticky top-0 z-10 shadow-sm">
                            <tr className="text-slate-400 text-[11px] uppercase font-black tracking-widest">
                                <th className="px-6 py-4 w-16 text-center">#</th>
                                <th className="px-6 py-4">Part Name</th>
                                <th className="px-6 py-4 text-center w-48">Size / Spec</th>
                                <th className="px-6 py-4 text-center w-28">Qty</th>
                                <th className="px-6 py-4 w-16 text-center"></th>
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
                                        onPreviewImage={setPreviewImage}
                                    />
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {partToDelete !== null && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md">
                    <div className="bg-slate-900 border border-white/10 rounded-3xl shadow-2xl p-8 max-w-sm w-full mx-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                                <Icons.AlertTriangle className="w-6 h-6 text-red-500" />
                            </div>
                            <h3 className="text-lg font-black text-white tracking-tight">Remove Part</h3>
                        </div>
                        <p className="text-slate-400 text-sm font-medium mb-8 leading-relaxed">
                            Are you sure you want to remove this part from the Bill of Materials?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setPartToDelete(null)}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-300 hover:bg-white/5 border border-white/10 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmRemovePart}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 shadow-lg shadow-red-600/20 transition-all flex items-center gap-2"
                            >
                                <Icons.Trash className="w-4 h-4" /> Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Image Preview Modal */}
            {previewImage && createPortal(
                <div
                    className="fixed inset-0 bg-black/90 z-[9999] flex items-center justify-center p-8 backdrop-blur-md animate-in fade-in duration-200 cursor-zoom-out"
                    onClick={() => setPreviewImage(null)}
                >
                    <div className="relative inline-flex items-center justify-center animate-in zoom-in-95 duration-300">
                        <img
                            src={previewImage}
                            alt="Preview"
                            className="max-w-[60vw] max-h-[60vh] object-contain rounded-2xl shadow-2xl cursor-default"
                            onClick={(e) => e.stopPropagation()}
                        />
                        <button
                            onClick={(e) => { e.stopPropagation(); setPreviewImage(null); }}
                            className="absolute -top-5 -right-5 w-10 h-10 bg-slate-800 border border-white/20 rounded-full flex items-center justify-center text-slate-300 hover:text-white shadow-2xl hover:bg-slate-700 hover:scale-110 transition-all z-10"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>,
                document.body
            )}

        </div>
    );
};
