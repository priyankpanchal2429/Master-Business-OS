import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableModelItemProps {
    model: any;
    selectedModel: any | null;
    onSelectModel: (model: any) => void;
    onDelete: (id: string, e: React.MouseEvent) => void;
    onEdit: (id: string, newNumber: string) => void;
}

const SortableModelItem: React.FC<SortableModelItemProps> = ({ model, selectedModel, onSelectModel, onDelete, onEdit }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: model._id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        zIndex: isDragging ? 10 : 1,
    };

    const isActive = selectedModel?._id === model._id;
    const partsCount = model.parts?.length || 0;

    const [isEditing, setIsEditing] = useState(false);
    const [editNumber, setEditNumber] = useState(model.model_number);

    const handleSave = () => {
        if (editNumber.trim() && editNumber !== model.model_number) {
            onEdit(model._id, editNumber.trim());
        }
        setIsEditing(false);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            onClick={() => { if (!isEditing) onSelectModel(model); }}
            className={`
                relative flex items-center gap-2 px-3 py-2.5 cursor-pointer group transition-colors rounded-lg
                ${isActive
                    ? 'bg-slate-800/60 text-white font-medium'
                    : 'text-slate-400 hover:bg-white/[0.02] hover:text-slate-200'
                }
            `}
        >
            {/* Active left indicator dot/border */}
            {isActive && (
                <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-emerald-500 rounded-full" />
            )}

            {/* Drag handle */}
            <div
                {...attributes}
                {...listeners}
                className="text-slate-600 hover:text-slate-400 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            >
                <Icons.GripVertical className="w-3 h-3" />
            </div>

            {/* Content info */}
            <div className="flex-1 min-w-0">
                {isEditing ? (
                    <input
                        autoFocus
                        value={editNumber}
                        onChange={(e) => setEditNumber(e.target.value)}
                        onBlur={handleSave}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSave();
                            if (e.key === 'Escape') { setEditNumber(model.model_number); setIsEditing(false); }
                        }}
                        className="w-full bg-slate-950 border border-white/10 rounded px-2 py-0.5 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <div className="flex items-center justify-between gap-2">
                        <span className="block text-xs font-semibold truncate">{model.model_number}</span>
                        <span className="text-[9px] text-slate-500 bg-white/[0.04] px-1.5 py-0.5 rounded-full shrink-0">
                            {partsCount} {partsCount === 1 ? 'part' : 'parts'}
                        </span>
                    </div>
                )}
            </div>

            {/* Actions */}
            {!isEditing && (
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1 text-slate-500 hover:text-slate-200 rounded transition-all"
                        title="Rename"
                    >
                        <Icons.Edit className="w-3 h-3" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(model._id, e); }}
                        className="p-1 text-slate-500 hover:text-red-400 rounded transition-all"
                        title="Delete"
                    >
                        <Icons.Trash className="w-3 h-3" />
                    </button>
                </div>
            )}
        </div>
    );
};

interface ModelListProps {
    machine: any | null;
    selectedModel: any | null;
    onSelectModel: (model: any) => void;
    updatedModelInfo: { id: string; count: number } | null;
}

export const ModelList: React.FC<ModelListProps> = ({ machine, selectedModel, onSelectModel, updatedModelInfo }) => {
    const [models, setModels] = useState<any[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newModelNumber, setNewModelNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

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
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this model?')) return;
        try {
            await api.delete(`/machines/models/${id}`);
            if (selectedModel?._id === id) onSelectModel(null);
            fetchModels();
        } catch (error: any) {
            alert(error.message);
        }
    };

    const handleEdit = async (id: string, newNumber: string) => {
        try {
            setModels(prev => prev.map(m => m._id === id ? { ...m, model_number: newNumber } : m));
            await api.put(`/machines/models/${id}`, { model_number: newNumber });
        } catch (error: any) {
            alert(error.message);
            fetchModels();
        }
    };

    if (!machine) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-4 text-center">
                <span className="text-xs text-slate-600">Select a machine to see models</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-slate-900/10">
            {/* Header */}
            <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest truncate max-w-[150px]">
                    Models: {machine.name}
                </span>
                <button
                    onClick={() => setIsAdding(!isAdding)}
                    className="w-5 h-5 rounded hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors"
                    title="Add Model"
                >
                    <Icons.Plus className="w-3.5 h-3.5" />
                </button>
            </div>

            {/* Add Input */}
            {isAdding && (
                <div className="px-4 pb-2">
                    <div className="flex gap-1.5">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Add model..."
                            value={newModelNumber}
                            onChange={(e) => setNewModelNumber(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                            className="flex-1 bg-slate-950 border border-white/10 rounded px-2 py-1 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-slate-500"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newModelNumber.trim()}
                            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white px-2 py-1 rounded text-xs font-semibold transition-colors"
                        >
                            {saving ? '...' : 'Add'}
                        </button>
                    </div>
                </div>
            )}

            {/* List */}
            <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5">
                {loading ? (
                    <div className="flex items-center justify-center py-6 text-slate-600 gap-2">
                        <Icons.Refresh className="w-4 h-4 animate-spin" />
                        <span className="text-xs">Loading...</span>
                    </div>
                ) : models.length === 0 ? (
                    <div className="py-8 text-center">
                        <span className="text-xs text-slate-600">No models. Click + to add.</span>
                    </div>
                ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={models.map(m => m._id)} strategy={verticalListSortingStrategy}>
                            {models.map((m) => (
                                <SortableModelItem
                                    key={m._id}
                                    model={m}
                                    selectedModel={selectedModel}
                                    onSelectModel={onSelectModel}
                                    onDelete={handleDelete}
                                    onEdit={handleEdit}
                                />
                            ))}
                        </SortableContext>
                    </DndContext>
                )}
            </div>
        </div>
    );
};
