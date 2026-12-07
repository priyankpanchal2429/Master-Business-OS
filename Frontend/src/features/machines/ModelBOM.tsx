import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { IMachine, IMachineModel, IBOMPart, IInventoryPartRef } from './types';
import { BOMRow } from './BOMRow';
import { BOMPartPayload, MachinesService, extractMachinesError } from './machines.service';

interface ModelBOMProps {
    machine: IMachine | null;
    model: IMachineModel | null;
    onBOMUpdated?: (partsCount: number) => void;
}

const getPartIdString = (partRef: string | IInventoryPartRef): string =>
    typeof partRef === 'string' ? partRef : partRef._id;

const toPayload = (items: IBOMPart[]): BOMPartPayload[] =>
    items.map((p) => ({
        part_id: getPartIdString(p.part_id),
        quantity_required: p.quantity_required,
        manual_price: p.manual_price,
        manual_size: p.manual_size,
        notes: p.notes,
    }));

export const ModelBOM: React.FC<ModelBOMProps> = ({ machine, model, onBOMUpdated }) => {
    const { showToast } = useToast();
    const [parts, setParts] = useState<IBOMPart[]>([]);
    const [inventoryItems, setInventoryItems] = useState<IInventoryPartRef[]>([]);
    const [addQuery, setAddQuery] = useState('');
    const [bomFilter, setBomFilter] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [saving, setSaving] = useState(false);
    const [partIdToDelete, setPartIdToDelete] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    useEffect(() => {
        setParts(model?.parts || []);
        setBomFilter('');
    }, [model]);

    useEffect(() => {
        MachinesService.getCompactInventoryParts()
            .then(setInventoryItems)
            .catch((err) => showToast(extractMachinesError(err, 'Failed to load inventory catalog'), 'error'));
    }, [showToast]);

    const availableInventory = useMemo(() => {
        const usedIds = new Set(parts.map((p) => getPartIdString(p.part_id)));
        const q = addQuery.trim().toLowerCase();
        return inventoryItems
            .filter((item) => {
                if (usedIds.has(item._id)) return false;
                if (!q) return true;
                return (
                    item.name.toLowerCase().includes(q) ||
                    (item.sku && item.sku.toLowerCase().includes(q)) ||
                    (item.in_use && item.in_use.toLowerCase().includes(q))
                );
            })
            .slice(0, 15);
    }, [addQuery, inventoryItems, parts]);

    const visibleParts = useMemo(() => {
        const q = bomFilter.trim().toLowerCase();
        return parts
            .map((partEntry, originalIndex) => ({
                partEntry,
                originalIndex,
                item: typeof partEntry.part_id === 'string' ? null : partEntry.part_id,
            }))
            .filter((row) => {
                if (!row.item) return false;
                if (!q) return true;
                return (
                    row.item.name.toLowerCase().includes(q) ||
                    (row.item.sku && row.item.sku.toLowerCase().includes(q)) ||
                    (row.partEntry.manual_size && row.partEntry.manual_size.toLowerCase().includes(q))
                );
            });
    }, [parts, bomFilter]);

    const totalPieces = useMemo(
        () => parts.reduce((sum, p) => sum + (Number(p.quantity_required) || 0), 0),
        [parts]
    );

    const handleAddPart = async (inventoryItem: IInventoryPartRef) => {
        if (!model) return;
        const previousParts = [...parts];
        const nextParts: IBOMPart[] = [
            ...parts,
            { part_id: inventoryItem, quantity_required: 1, manual_price: undefined, manual_size: undefined },
        ];
        setParts(nextParts);
        setAddQuery('');
        setIsSearching(false);

        try {
            setSaving(true);
            const updated = await MachinesService.updateModelParts(model._id, toPayload(nextParts));
            setParts(updated.parts || nextParts);
            onBOMUpdated?.(nextParts.length);
        } catch (error) {
            setParts(previousParts);
            showToast(extractMachinesError(error, 'Failed to add part to BOM'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const confirmRemovePart = async () => {
        if (!model || !partIdToDelete) return;
        const targetId = partIdToDelete;
        setPartIdToDelete(null);

        const previousParts = [...parts];
        const nextParts = parts.filter((p) => getPartIdString(p.part_id) !== targetId);
        setParts(nextParts);

        try {
            setSaving(true);
            const updated = await MachinesService.updateModelParts(model._id, toPayload(nextParts));
            setParts(updated.parts || nextParts);
            onBOMUpdated?.(nextParts.length);
        } catch (error) {
            setParts(previousParts);
            showToast(extractMachinesError(error, 'Failed to remove part from BOM'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePart = async (
        partId: string,
        field: 'quantity_required' | 'manual_size',
        value: string | number
    ) => {
        if (!model) return;
        const targetIdx = parts.findIndex((p) => getPartIdString(p.part_id) === partId);
        if (targetIdx === -1 || parts[targetIdx][field] === value) return;

        const previousParts = [...parts];
        const nextParts = parts.map((p) =>
            getPartIdString(p.part_id) === partId ? { ...p, [field]: value } : p
        );
        setParts(nextParts);

        try {
            setSaving(true);
            const updated = await MachinesService.updateModelParts(model._id, toPayload(nextParts));
            setParts(updated.parts || nextParts);
        } catch (error) {
            setParts(previousParts);
            showToast(extractMachinesError(error, 'Failed to update BOM part'), 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!model) {
        return (
            <div className="min-h-[420px] flex items-center justify-center bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-8 text-center">
                <div className="space-y-3 max-w-sm">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border flex items-center justify-center text-slate-300 dark:text-dark-muted">
                        <Icons.Inventory className="w-8 h-8" />
                    </div>
                    <h3 className="font-['Outfit',sans-serif] text-lg font-extrabold text-slate-900 dark:text-white">
                        {machine ? `No Model Selected for ${machine.name}` : 'Select a Fleet & Model'}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-dark-muted">
                        Pick or create a model in the left rail to view and edit its Bill of Materials.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <main className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden min-w-0">
            {/* Studio Header + KPIs */}
            <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-dark-border space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                            <span className="truncate">{machine?.name || 'Fleet'}</span>
                            <span>/</span>
                            <span className="text-[#1C47C5] dark:text-blue-400 truncate">{model.model_number}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 mt-1">
                            <h2 className="font-['Outfit',sans-serif] text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Bill of Materials
                            </h2>
                            {saving && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#1C47C5]/10 text-[#1C47C5] dark:bg-blue-500/20 dark:text-blue-300">
                                    <Icons.Refresh className="w-3 h-3 animate-spin" />
                                    Saving
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-right">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                Unique Parts
                            </div>
                            <div className="font-['Outfit',sans-serif] text-lg font-extrabold leading-tight text-slate-900 dark:text-white tabular-nums">
                                {parts.length}
                            </div>
                        </div>
                        <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-right">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                Total Pieces
                            </div>
                            <div className="font-['Outfit',sans-serif] text-lg font-extrabold leading-tight text-[#1C47C5] dark:text-blue-400 tabular-nums">
                                {totalPieces}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Click-away backdrop for Part Combobox */}
                {isSearching && (
                    <div
                        className="fixed inset-0 z-30"
                        onClick={() => setIsSearching(false)}
                    />
                )}

                {/* Dual Action Bar: Add Part + Filter Current BOM */}
                <div className="grid grid-cols-1 md:grid-cols-[1.3fr_0.9fr] gap-2.5 relative z-40">
                    <div className="relative">
                        <Icons.Plus className="w-4 h-4 text-[#1C47C5] dark:text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Add inventory part by name or SKU..."
                            value={addQuery}
                            onChange={(e) => {
                                setAddQuery(e.target.value);
                                setIsSearching(true);
                            }}
                            onFocus={() => setIsSearching(true)}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape') setIsSearching(false);
                            }}
                            aria-label="Add inventory part to BOM"
                            className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#1C47C5]/[0.04] dark:bg-[#4f77f5]/10 border border-[#1C47C5]/25 dark:border-[#4f77f5]/35 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5] dark:focus:border-[#4f77f5]"
                        />

                        {isSearching && (
                            <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl shadow-xl z-50 max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-border">
                                {availableInventory.length > 0 ? (
                                    availableInventory.map((item) => (
                                        <button
                                            key={item._id}
                                            type="button"
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                handleAddPart(item);
                                            }}
                                            className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors flex items-center justify-between gap-3 group"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                {item.image_url ? (
                                                    <div className="w-9 h-9 rounded-lg bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                                                        <img src={item.image_url} alt={item.name} className="w-full h-full object-contain" />
                                                    </div>
                                                ) : (
                                                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center shrink-0 text-slate-400">
                                                        <Icons.Inventory className="w-4 h-4" />
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <div className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1C47C5] dark:group-hover:text-blue-400 truncate">
                                                        {item.name}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-dark-muted">
                                                        {item.sku && <span className="font-mono">{item.sku}</span>}
                                                        {typeof item.current_stock === 'number' && (
                                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                                                                · {item.current_stock} {item.unit || 'pcs'} stock
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <span className="px-2.5 py-1 rounded-lg bg-[#1C47C5]/10 dark:bg-blue-500/20 text-[#1C47C5] dark:text-blue-300 text-xs font-bold shrink-0">
                                                + Add
                                            </span>
                                        </button>
                                    ))
                                ) : (
                                    <div className="p-4 text-center text-xs font-medium text-slate-400 dark:text-dark-muted">
                                        No unused inventory parts match your search.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="relative">
                        <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search inside this BOM..."
                            value={bomFilter}
                            onChange={(e) => setBomFilter(e.target.value)}
                            aria-label="Filter parts in current BOM"
                            className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600"
                        />
                    </div>
                </div>
            </div>

            {/* Responsive BOM Rows */}
            {visibleParts.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-2">
                    <div className="w-12 h-12 mx-auto rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-400">
                        <Icons.Inventory className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        {parts.length === 0 ? 'This BOM is empty' : 'No matching parts'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-dark-muted">
                        {parts.length === 0
                            ? 'Search inventory parts in the blue bar above to add components.'
                            : 'Try clearing the BOM search filter.'}
                    </p>
                </div>
            ) : (
                <>
                    {/* Mobile Card Stack (<md) */}
                    <div className="md:hidden p-3 space-y-2.5">
                        {visibleParts.map(({ partEntry, originalIndex, item }) =>
                            item ? (
                                <BOMRow
                                    key={item._id}
                                    partEntry={partEntry}
                                    index={originalIndex}
                                    item={item}
                                    onUpdatePart={handleUpdatePart}
                                    onRemovePart={setPartIdToDelete}
                                    onPreviewImage={setPreviewImage}
                                    variant="card"
                                />
                            ) : null
                        )}
                    </div>

                    {/* Desktop Table (>=md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/90 dark:bg-dark-bg border-b border-slate-200/80 dark:border-dark-border text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                                    <th className="py-3 pl-5 pr-3 w-12 text-center">#</th>
                                    <th className="py-3 px-4">Part &amp; SKU</th>
                                    <th className="py-3 px-4 w-52">Size / Spec</th>
                                    <th className="py-3 px-4 w-36 text-center">Qty Required</th>
                                    <th className="py-3 pl-3 pr-5 w-20 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/80">
                                {visibleParts.map(({ partEntry, originalIndex, item }) =>
                                    item ? (
                                        <BOMRow
                                            key={item._id}
                                            partEntry={partEntry}
                                            index={originalIndex}
                                            item={item}
                                            onUpdatePart={handleUpdatePart}
                                            onRemovePart={setPartIdToDelete}
                                            onPreviewImage={setPreviewImage}
                                            variant="table"
                                        />
                                    ) : null
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            <ConfirmDialog
                isOpen={partIdToDelete !== null}
                title="Remove Part"
                message="Are you sure you want to remove this part from the Bill of Materials?"
                confirmLabel="Remove"
                variant="danger"
                onConfirm={confirmRemovePart}
                onCancel={() => setPartIdToDelete(null)}
            />

            {previewImage &&
                createPortal(
                    <div
                        className="fixed inset-0 bg-slate-900/80 z-[9999] flex items-center justify-center p-6 backdrop-blur-sm cursor-zoom-out"
                        onClick={() => setPreviewImage(null)}
                    >
                        <div className="relative inline-flex items-center justify-center">
                            <img
                                src={previewImage}
                                alt="Part Preview"
                                className="max-w-[75vw] max-h-[75vh] object-contain rounded-2xl shadow-2xl cursor-default bg-white dark:bg-dark-card p-2"
                                onClick={(e) => e.stopPropagation()}
                            />
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewImage(null);
                                }}
                                aria-label="Close image preview"
                                className="absolute -top-4 -right-4 w-10 h-10 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-xl"
                            >
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>,
                    document.body
                )}
        </main>
    );
};
