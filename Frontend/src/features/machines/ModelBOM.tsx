import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';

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
        <tr className="hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors group border-b border-slate-100 dark:border-dark-card">
            {/* Sr. No */}
            <td className="px-6 py-4 text-center">
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted bg-slate-100 dark:bg-dark-hover px-2 py-1 rounded-md">
                    {index + 1}
                </span>
            </td>
            {/* Part Name */}
            <td className="px-6 py-4">
                <div className="flex items-center gap-4">
                    {item.image_url ? (
                        <div 
                            className="w-12 h-12 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shrink-0 flex items-center justify-center p-1 shadow-sm cursor-pointer hover:border-blue-300 transition-colors hover:shadow-md group/img"
                            onClick={() => onPreviewImage(item.image_url)}
                        >
                            <img src={item.image_url} alt={item.name} className="max-w-full max-h-full object-contain drop-shadow-sm group-hover/img:scale-110 transition-transform duration-300" />
                        </div>
                    ) : (
                        <div className="w-12 h-12 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center shrink-0 shadow-sm">
                            <Icons.Inventory className="w-6 h-6 text-slate-300" />
                        </div>
                    )}
                    <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-dark-text group-hover:text-blue-600 transition-colors">{item.name}</div>
                        {item.description && (
                            <div className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-1 line-clamp-1 max-w-lg">{item.description}</div>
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
                    className="w-40 bg-transparent border-transparent hover:border-slate-200 focus:border-blue-500 hover:bg-slate-50 dark:hover:bg-dark-hover focus:bg-white rounded-lg px-3 py-1.5 text-center text-sm font-medium text-slate-900 dark:text-dark-text placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all mx-auto block"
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
                    className="w-20 bg-transparent border-transparent hover:border-slate-200 focus:border-blue-500 hover:bg-slate-50 dark:hover:bg-dark-hover focus:bg-white rounded-lg px-3 py-1.5 text-center text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all mx-auto block"
                />
            </td>
            {/* Delete */}
            <td className="px-6 py-4">
                <div className="flex items-center justify-center">
                    <button
                        onClick={() => handleRemovePart(index)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 dark:text-dark-muted font-bold text-[12px] flex items-center gap-1.5 transition-all shadow-sm"
                        title="Remove from BOM"
                    >
                        <Icons.Trash className="w-3.5 h-3.5" /> Remove
                    </button>
                </div>
            </td>
        </tr>
    );
};

export const ModelBOM: React.FC<ModelBOMProps> = ({ model, onBOMUpdated }) => {
    const { showToast } = useToast();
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
            showToast(error.response?.data?.error || error.message, 'error');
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
            showToast(error.response?.data?.error || error.message, 'error');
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
            showToast(error.response?.data?.error || error.message, 'error');
            setParts(model.parts || []);
        } finally {
            setSaving(false);
        }
    };

    if (!model) {
        return (
            <div className="flex-1 flex min-h-[500px] items-center justify-center relative bg-white dark:bg-dark-card rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card">
                <div className="flex flex-col items-center gap-6 z-10">
                    <div className="w-24 h-24 rounded-[2rem] bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card flex items-center justify-center shadow-sm">
                        <Icons.Logo className="w-10 h-10 text-slate-300" />
                    </div>
                    <div className="text-center">
                        <h3 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight mb-2">Workspace Empty</h3>
                        <p className="text-sm font-medium text-slate-500 dark:text-dark-muted max-w-sm mx-auto">
                            Select a machine from the fleet above, then pick a specific model to begin editing its Bill of Materials.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-[500px] bg-white dark:bg-dark-card rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card relative z-10 overflow-hidden">
            {/* Header Area */}
            <div className="px-8 py-6 border-b border-slate-100 dark:border-dark-card flex items-center justify-between relative z-50 bg-white dark:bg-dark-card">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-dark-text tracking-tight flex items-center gap-3">
                        <Icons.Inventory className="w-7 h-7 text-blue-600" />
                        Bill of Materials
                        {saving && (
                            <span className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 uppercase tracking-widest shadow-sm ml-3">
                                <Icons.Refresh className="w-3 h-3 animate-spin" /> Saving
                            </span>
                        )}
                    </h2>
                    <p className="text-slate-500 dark:text-dark-muted mt-1.5 flex items-center gap-2 font-medium">
                        <span className="text-blue-600 font-semibold">Model {model.model_number}</span>
                        <span className="w-1 h-1 rounded-full bg-slate-300" />
                        {parts.length} parts
                    </p>
                </div>

                {/* Click-away overlay for search */}
                {isSearching && (
                    <div
                        className="fixed inset-0 z-40 bg-slate-900/5 backdrop-blur-[1px]"
                        onClick={() => setIsSearching(false)}
                    />
                )}

                {/* Floating Search */}
                <div className="relative w-full sm:w-80 shrink-0 z-50">
                    <div className="relative group">
                        <Icons.Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                        <input
                            type="text"
                            placeholder="Add a part to this BOM..."
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setIsSearching(true); }}
                            onFocus={() => setIsSearching(true)}
                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-full pl-11 pr-4 py-3 text-sm font-medium text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all shadow-sm"
                        />
                    </div>

                    {isSearching && (
                        <div className="absolute top-full left-0 right-0 mt-3 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.1)] max-h-80 overflow-y-auto z-50 divide-y divide-slate-100">
                            {filteredInventory.length > 0 ? (
                                filteredInventory.map(item => (
                                    <button
                                        key={item._id}
                                        onMouseDown={(e) => { e.preventDefault(); handleAddPart(item); }}
                                        className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors flex items-center justify-between gap-4 group"
                                    >
                                        <div className="flex items-center gap-4">
                                            {item.image_url ? (
                                                <div className="w-10 h-10 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shrink-0 flex items-center justify-center">
                                                    <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                                                </div>
                                            ) : (
                                                <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center shrink-0">
                                                    <Icons.Inventory className="w-5 h-5 text-slate-400" />
                                                </div>
                                            )}
                                            <div className="flex flex-col">
                                                <span className="text-sm font-semibold text-slate-800 dark:text-white group-hover:text-blue-600 transition-colors">{item.name}</span>
                                                <span className="text-xs text-slate-500 dark:text-dark-muted font-mono mt-0.5">{item.sku}</span>
                                            </div>
                                        </div>
                                        <Icons.Plus className="w-4 h-4 text-slate-400 group-hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                                    </button>
                                ))
                            ) : (
                                <div className="p-5 text-center text-sm text-slate-500 dark:text-dark-muted">
                                    No parts found.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Table Area */}
            <div className="flex-1 overflow-auto bg-white dark:bg-dark-card z-20">
                {parts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center py-20">
                        <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center mb-4">
                            <Icons.Inventory className="w-8 h-8 text-slate-400" />
                        </div>
                        <p className="text-base font-bold text-slate-700 mb-1">This BOM is empty</p>
                        <p className="text-sm font-medium text-slate-500 dark:text-dark-muted">Search for inventory parts above to begin.</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 dark:bg-dark-bg border-b border-slate-200 dark:border-dark-border sticky top-0 z-10 shadow-sm">
                            <tr className="text-slate-500 dark:text-dark-muted text-[11px] uppercase font-bold tracking-widest">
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
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/20 backdrop-blur-sm">
                    <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] p-8 max-w-sm w-full mx-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center">
                                <Icons.AlertTriangle className="w-6 h-6 text-red-600" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text tracking-tight">Remove Part</h3>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 text-sm font-medium mb-8 leading-relaxed">
                            Are you sure you want to remove this part from the Bill of Materials?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setPartToDelete(null)}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmRemovePart}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-all flex items-center gap-2"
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
                    className="fixed inset-0 bg-slate-900/80 z-[9999] flex items-center justify-center p-8 backdrop-blur-sm animate-in fade-in duration-200 cursor-zoom-out"
                    onClick={() => setPreviewImage(null)}
                >
                    <div className="relative inline-flex items-center justify-center animate-in zoom-in-95 duration-300">
                        <img
                            src={previewImage}
                            alt="Preview"
                            className="max-w-[60vw] max-h-[60vh] object-contain rounded-2xl shadow-2xl cursor-default bg-white dark:bg-dark-card p-2"
                            onClick={(e) => e.stopPropagation()}
                        />
                        <button
                            onClick={(e) => { e.stopPropagation(); setPreviewImage(null); }}
                            className="absolute -top-5 -right-5 w-10 h-10 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-full flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-slate-900 shadow-xl hover:bg-slate-50 dark:hover:bg-dark-hover hover:scale-110 transition-all z-10"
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
