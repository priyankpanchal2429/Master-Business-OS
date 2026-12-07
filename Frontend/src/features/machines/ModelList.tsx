import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    rectSortingStrategy,
    useSortable,
    arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { RenameModal } from '../../components/ui/RenameModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { IMachine, IMachineModel, UpdatedModelInfo } from './types';
import { MachinesService, extractMachinesError } from './machines.service';

interface SortableModelItemProps {
    model: IMachineModel;
    isActive: boolean;
    onSelectModel: (model: IMachineModel) => void;
    onRename: (model: IMachineModel) => void;
    onDelete: (model: IMachineModel) => void;
}

const SortableModelItem: React.FC<SortableModelItemProps> = ({
    model,
    isActive,
    onSelectModel,
    onRename,
    onDelete,
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: model._id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    const partsCount = model.parts?.length || 0;

    return (
        <div
            ref={setNodeRef}
            style={style}
            role="button"
            tabIndex={0}
            aria-pressed={isActive}
            onClick={() => onSelectModel(model)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectModel(model);
                }
            }}
            className={`group shrink-0 lg:w-full rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C47C5] ${
                isActive
                    ? 'bg-[#1C47C5]/[0.08] dark:bg-[#4f77f5]/15 border-[#1C47C5] dark:border-[#4f77f5] text-slate-900 dark:text-white'
                    : 'bg-slate-50/75 dark:bg-dark-bg/75 border-slate-200/80 dark:border-dark-border text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-dark-hover hover:border-slate-300 dark:hover:border-slate-600'
            }`}
        >
            <div className="flex items-center gap-2.5 min-w-0">
                <span
                    {...attributes}
                    {...listeners}
                    onClick={(e) => e.stopPropagation()}
                    title="Drag to reorder model"
                    className="text-slate-400 dark:text-dark-muted hover:text-slate-700 dark:hover:text-white cursor-grab active:cursor-grabbing shrink-0"
                >
                    <Icons.GripVertical className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                    <div
                        className={`font-['Outfit',sans-serif] text-sm font-extrabold tracking-tight truncate ${
                            isActive ? 'text-[#1C47C5] dark:text-blue-300' : ''
                        }`}
                    >
                        {model.model_number}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-dark-muted tabular-nums">
                        {partsCount} {partsCount === 1 ? 'part' : 'parts'} in BOM
                    </div>
                </div>
            </div>

            <div
                className={`flex items-center gap-1 shrink-0 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-70 lg:opacity-0 lg:group-hover:opacity-100'
                }`}
            >
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onRename(model);
                    }}
                    aria-label={`Rename ${model.model_number}`}
                    title="Rename Model"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-[#1C47C5] dark:hover:text-blue-300 hover:bg-white dark:hover:bg-dark-card transition-colors"
                >
                    <Icons.Edit className="w-3.5 h-3.5" />
                </button>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete(model);
                    }}
                    aria-label={`Delete ${model.model_number}`}
                    title="Delete Model"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                >
                    <Icons.Trash className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
};

interface ModelListProps {
    machine: IMachine | null;
    selectedModel: IMachineModel | null;
    onSelectModel: (model: IMachineModel | null) => void;
    updatedModelInfo: UpdatedModelInfo | null;
    onRequestRenameFleet: () => void;
    onRequestDeleteFleet: () => void;
}

export const ModelList: React.FC<ModelListProps> = ({
    machine,
    selectedModel,
    onSelectModel,
    updatedModelInfo,
    onRequestRenameFleet,
    onRequestDeleteFleet,
}) => {
    const { showToast } = useToast();
    const [models, setModels] = useState<IMachineModel[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    const [newModelNumber, setNewModelNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Modals targeting a specific model
    const [renameTarget, setRenameTarget] = useState<IMachineModel | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<IMachineModel | null>(null);

    const fetchModels = async (targetMachineId: string, preferredModelId?: string) => {
        try {
            setLoading(true);
            const list = await MachinesService.getMachineModels(targetMachineId);
            setModels(list);
            if (list.length === 0) {
                onSelectModel(null);
            } else {
                const match = preferredModelId ? list.find((m) => m._id === preferredModelId) : undefined;
                onSelectModel(match || list[0]);
            }
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to load fleet models'), 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setSearchQuery('');
        setIsAdding(false);
        setNewModelNumber('');
        if (machine) {
            fetchModels(machine._id);
        } else {
            setModels([]);
            onSelectModel(null);
        }
    }, [machine?._id]);

    useEffect(() => {
        if (updatedModelInfo) {
            setModels((prev) =>
                prev.map((m) =>
                    m._id === updatedModelInfo.id
                        ? { ...m, parts: new Array(updatedModelInfo.count) }
                        : m
                )
            );
        }
    }, [updatedModelInfo]);

    const filteredModels = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return models;
        return models.filter((m) => m.model_number.toLowerCase().includes(q));
    }, [models, searchQuery]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !machine) return;

        const oldIndex = models.findIndex((m) => m._id === active.id);
        const newIndex = models.findIndex((m) => m._id === over.id);
        if (oldIndex < 0 || newIndex < 0) return;

        const newArray = arrayMove(models, oldIndex, newIndex);
        setModels(newArray);
        const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
        try {
            await MachinesService.reorderModels(machine._id, payload);
        } catch (error) {
            setModels(models);
            showToast(extractMachinesError(error, 'Failed to reorder models'), 'error');
        }
    };

    const handleAdd = async () => {
        const trimmed = newModelNumber.trim();
        if (!trimmed || !machine) return;
        try {
            setSaving(true);
            const created = await MachinesService.createModel(machine._id, trimmed);
            setNewModelNumber('');
            setIsAdding(false);
            await fetchModels(machine._id, created?._id);
            showToast(`Added model "${trimmed}"`, 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to add model'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleRenameModel = async (newNumber: string) => {
        if (!renameTarget) return;
        try {
            const targetId = renameTarget._id;
            await MachinesService.updateModelNumber(targetId, newNumber);
            setModels((prev) =>
                prev.map((m) => (m._id === targetId ? { ...m, model_number: newNumber } : m))
            );
            if (selectedModel?._id === targetId) {
                onSelectModel({ ...selectedModel, model_number: newNumber });
            }
            setRenameTarget(null);
            showToast('Model renamed', 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to rename model'), 'error');
            if (machine) fetchModels(machine._id, selectedModel?._id);
        }
    };

    const handleDeleteModel = async () => {
        if (!deleteTarget || !machine) return;
        try {
            const targetId = deleteTarget._id;
            await MachinesService.deleteModel(targetId);
            setDeleteTarget(null);
            await fetchModels(
                machine._id,
                selectedModel?._id === targetId ? undefined : selectedModel?._id
            );
            showToast('Model deleted', 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to delete model'), 'error');
        }
    };

    if (!machine) {
        return (
            <aside className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-6 text-center text-xs font-medium text-slate-400 dark:text-dark-muted">
                Select or add a fleet to manage its models.
            </aside>
        );
    }

    return (
        <aside className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden">
            {/* Rail Header */}
            <div className="p-4 border-b border-slate-100 dark:border-dark-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="font-['Outfit',sans-serif] text-base font-extrabold text-slate-900 dark:text-white truncate">
                                {machine.name}
                            </h2>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                {models.length}
                            </span>
                        </div>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-dark-muted mt-0.5">
                            Fleet models &amp; BOM coverage
                        </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={onRequestRenameFleet}
                            aria-label="Rename fleet"
                            title="Rename Fleet"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-[#1C47C5] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                        >
                            <Icons.Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={onRequestDeleteFleet}
                            aria-label="Delete fleet"
                            title="Delete Fleet"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-dark-muted hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                        >
                            <Icons.Trash className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Search + Add Model Trigger */}
                <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                        <Icons.Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Filter models..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            aria-label="Filter machine models"
                            className="w-full h-9 pl-8 pr-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/25 focus:border-[#1C47C5] dark:focus:border-[#4f77f5]"
                        />
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsAdding(true)}
                        className="h-9 border-dashed shrink-0"
                        icon={<Icons.Plus className="w-3.5 h-3.5" />}
                    >
                        Model
                    </Button>
                </div>

                {isAdding && (
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#1C47C5] dark:border-[#4f77f5] bg-slate-50 dark:bg-dark-bg px-2.5 py-1.5">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Model number..."
                            value={newModelNumber}
                            onChange={(e) => setNewModelNumber(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleAdd();
                                if (e.key === 'Escape') {
                                    setIsAdding(false);
                                    setNewModelNumber('');
                                }
                            }}
                            className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                        <Button
                            size="sm"
                            onClick={handleAdd}
                            disabled={saving || !newModelNumber.trim()}
                            loading={saving}
                            className="h-7 px-2.5"
                        >
                            Add
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setIsAdding(false);
                                setNewModelNumber('');
                            }}
                            className="h-7 w-7 px-0"
                            aria-label="Cancel add model"
                        >
                            <Icons.X className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                )}
            </div>

            {/* Model Cards List (Horizontal scroll on mobile / Vertical rail on desktop) */}
            <div className="p-2.5 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:max-h-[540px] hide-scrollbar">
                {loading ? (
                    <div className="flex items-center justify-center gap-2 py-8 w-full text-slate-400 dark:text-dark-muted text-xs font-semibold">
                        <Icons.Refresh className="w-4 h-4 animate-spin" />
                        <span>Loading models...</span>
                    </div>
                ) : filteredModels.length === 0 ? (
                    <div className="py-8 px-3 text-center w-full text-xs font-medium text-slate-400 dark:text-dark-muted">
                        {models.length === 0 ? 'No models in this fleet yet.' : 'No matching models.'}
                    </div>
                ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={filteredModels.map((m) => m._id)} strategy={rectSortingStrategy}>
                            {filteredModels.map((model) => (
                                <SortableModelItem
                                    key={model._id}
                                    model={model}
                                    isActive={selectedModel?._id === model._id}
                                    onSelectModel={onSelectModel}
                                    onRename={(m) => setRenameTarget(m)}
                                    onDelete={(m) => setDeleteTarget(m)}
                                />
                            ))}
                        </SortableContext>
                    </DndContext>
                )}
            </div>

            {renameTarget && (
                <RenameModal
                    isOpen
                    title="Rename Model"
                    initialValue={renameTarget.model_number}
                    onClose={() => setRenameTarget(null)}
                    onSave={handleRenameModel}
                />
            )}

            {deleteTarget && (
                <ConfirmDialog
                    isOpen
                    title="Delete Model"
                    message={`Are you sure you want to delete "${deleteTarget.model_number}"? All parts linked to this BOM will be removed.`}
                    confirmLabel="Delete Model"
                    variant="danger"
                    onConfirm={handleDeleteModel}
                    onCancel={() => setDeleteTarget(null)}
                />
            )}
        </aside>
    );
};
