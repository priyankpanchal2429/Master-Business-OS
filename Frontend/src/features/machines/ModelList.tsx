import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { RenameModal } from '../../components/ui/RenameModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { IMachine, IMachineModel, UpdatedModelInfo } from './types';

interface SortableModelItemProps {
    model: IMachineModel;
    selectedModel: IMachineModel | null;
    onSelectModel: (model: IMachineModel) => void;
}

const SortableModelItem: React.FC<SortableModelItemProps> = ({ model, selectedModel, onSelectModel }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: model._id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    const isActive = selectedModel?._id === model._id;

    return (
        <div
            ref={setNodeRef}
            style={style}
            onClick={() => onSelectModel(model)}
            className={`
                relative h-12 shrink-0 rounded-xl border transition-all duration-200 flex items-center justify-between pl-2 pr-4 cursor-pointer group shadow-sm font-medium
                ${isActive
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                    : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:border-slate-300 hover:text-slate-900'
                }
            `}
        >
            <div className="flex items-center">
                <div
                    {...attributes}
                    {...listeners}
                    onClick={(e) => e.stopPropagation()}
                    className={`w-8 h-8 flex items-center justify-center rounded-lg cursor-grab active:cursor-grabbing transition-colors opacity-0 group-hover:opacity-100 ${isActive ? 'text-white/80 hover:bg-white/20' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-dark-hover'}`}
                >
                    <Icons.GripVertical className="w-4 h-4" />
                </div>
            </div>

            <div className="flex items-center gap-2 px-2 flex-1">
                <span className="block font-bold text-sm tracking-tight truncate max-w-[150px]">
                    {model.model_number}
                </span>
            </div>
        </div>
    );
};

interface ModelListProps {
    machine: IMachine | null;
    selectedModel: IMachineModel | null;
    onSelectModel: (model: IMachineModel | null) => void;
    updatedModelInfo: UpdatedModelInfo | null;
}

export const ModelList: React.FC<ModelListProps> = ({ machine, selectedModel, onSelectModel, updatedModelInfo }) => {
    const { showToast } = useToast();
    const [models, setModels] = useState<IMachineModel[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newModelNumber, setNewModelNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    
    // Modal State
    const [isRenameModelModalOpen, setIsRenameModelModalOpen] = useState(false);
    const [isDeleteModelModalOpen, setIsDeleteModelModalOpen] = useState(false);

    const fetchModels = async () => {
        if (!machine) return;
        try {
            setLoading(true);
            const res = await api.get(`/machines/${machine._id}/models`);
            setModels(res.data.data);
        } catch (error) {
            console.error('Error fetching models:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (machine) {
            fetchModels();
            setIsAdding(false);
        } else {
            setModels([]);
        }
    }, [machine]);

    useEffect(() => {
        if (updatedModelInfo) {
            setModels(prev =>
                prev.map(m =>
                    m._id === updatedModelInfo.id
                        ? { ...m, parts: new Array(updatedModelInfo.count) }
                        : m
                )
            );
        }
    }, [updatedModelInfo]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id && machine) {
            const oldIndex = models.findIndex(m => m._id === active.id);
            const newIndex = models.findIndex(m => m._id === over.id);
            const newArray = arrayMove(models, oldIndex, newIndex);
            setModels(newArray);
            const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
            try {
                await api.put(`/machines/${machine._id}/models/reorder`, { items: payload });
            } catch (error) {
                console.error('Failed to reorder models', error);
                setModels(models);
            }
        }
    };

    const handleAdd = async () => {
        if (!newModelNumber.trim() || !machine) return;
        try {
            setSaving(true);
            await api.post(`/machines/${machine._id}/models`, { model_number: newModelNumber });
            setNewModelNumber('');
            setIsAdding(false);
            fetchModels();
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to add model';
            showToast(message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleRenameModel = async (newNumber: string) => {
        if (!selectedModel) return;
        try {
            setModels(prev => prev.map(m => m._id === selectedModel._id ? { ...m, model_number: newNumber } : m));
            await api.put(`/machines/models/${selectedModel._id}`, { model_number: newNumber });
            onSelectModel({ ...selectedModel, model_number: newNumber });
            setIsRenameModelModalOpen(false);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to rename model';
            showToast(message, 'error');
            fetchModels();
        }
    };

    const handleDeleteModel = async () => {
        if (!selectedModel) return;
        try {
            await api.delete(`/machines/models/${selectedModel._id}`);
            onSelectModel(null);
            fetchModels();
            setIsDeleteModelModalOpen(false);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to delete model';
            showToast(message, 'error');
        }
    };

    if (!machine) return null;

    return (
        <div className="flex w-full relative px-2 items-center py-2">
            {/* Visual Label & Actions */}
            <div className="flex flex-col justify-center shrink-0 pr-4 border-r border-slate-200 dark:border-dark-border mr-4 min-h-[48px]">
                <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded bg-emerald-100 flex items-center justify-center">
                        <Icons.Grid className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Models</span>
                </div>
                {selectedModel && (
                    <div className="flex items-center gap-1 mt-0.5 animate-slide-up">
                        <button onClick={() => setIsRenameModelModalOpen(true)} className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline">Rename</button>
                        <span className="text-slate-300 text-[10px]">•</span>
                        <button onClick={() => setIsDeleteModelModalOpen(true)} className="text-[11px] font-bold text-red-500 hover:text-red-600 hover:underline">Delete</button>
                    </div>
                )}
            </div>

            {/* Models Container */}
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-y-3 gap-x-4">
                    {loading ? (
                        <div className="flex items-center gap-2 px-4 text-slate-500 dark:text-dark-muted h-12">
                            <Icons.Refresh className="w-4 h-4 animate-spin" />
                            <span className="text-sm font-semibold">Loading Models...</span>
                        </div>
                    ) : (
                        <>
                            {models.length === 0 && !isAdding && (
                                <span className="text-xs text-slate-500 dark:text-dark-muted italic px-2 h-12 flex items-center">No models linked to this machine.</span>
                            )}

                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <SortableContext items={models.map(m => m._id)} strategy={rectSortingStrategy}>
                                    {models.map((m) => (
                                        <SortableModelItem
                                            key={m._id}
                                            model={m}
                                            selectedModel={selectedModel}
                                            onSelectModel={onSelectModel}
                                        />
                                    ))}
                                </SortableContext>
                            </DndContext>

                            {/* Add Model Element */}
                            {isAdding ? (
                                <div className="h-12 shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 flex items-center px-4 gap-2 shadow-sm animate-scale-in">
                                    <input
                                        autoFocus
                                        type="text"
                                        placeholder="Model number..."
                                        value={newModelNumber}
                                        onChange={(e) => setNewModelNumber(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                                        className="w-32 bg-transparent border-b border-emerald-300 px-1 py-0.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:border-emerald-500"
                                    />
                                    <div className="flex items-center gap-1">
                                        <Button
                                            size="sm"
                                            onClick={handleAdd}
                                            disabled={saving || !newModelNumber.trim()}
                                            className="h-8 w-8 px-0 rounded-lg bg-emerald-600 hover:bg-emerald-700"
                                            loading={saving}
                                        >
                                            {!saving && <Icons.Check className="w-4 h-4" />}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setIsAdding(false)}
                                            className="h-8 w-8 px-0 rounded-lg text-slate-500 hover:bg-slate-200"
                                        >
                                            <Icons.X className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={() => setIsAdding(true)}
                                    className="h-12 border-dashed text-slate-500 hover:text-slate-700"
                                    icon={<Icons.Plus className="w-4 h-4" />}
                                >
                                    Add Model
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Modals */}
            {selectedModel && (
                <RenameModal
                    isOpen={isRenameModelModalOpen}
                    title="Rename Model"
                    initialValue={selectedModel.model_number}
                    onClose={() => setIsRenameModelModalOpen(false)}
                    onSave={handleRenameModel}
                />
            )}
            {selectedModel && (
                <ConfirmDialog
                    isOpen={isDeleteModelModalOpen}
                    title="Delete Model"
                    message={`Are you sure you want to delete the model "${selectedModel.model_number}"? All parts linked to this BOM will be deleted.`}
                    confirmLabel="Delete"
                    variant="danger"
                    onConfirm={handleDeleteModel}
                    onCancel={() => setIsDeleteModelModalOpen(false)}
                />
            )}
        </div>
    );
};
