import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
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
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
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
                relative w-40 h-20 shrink-0 rounded-2xl border transition-all duration-300 flex flex-col justify-between p-3 cursor-pointer group shadow-lg backdrop-blur-xl
                ${isActive
                    ? 'bg-gradient-to-br from-emerald-500/20 to-teal-600/20 border-emerald-500/50 text-white shadow-[0_0_25px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/50'
                    : 'bg-white/[0.02] border-white/10 text-slate-300 hover:bg-white/[0.06] hover:border-white/20 hover:text-white hover:shadow-xl'
                }
            `}
        >
            {/* Top Row: Parts Count Pill & Actions */}
            <div className="flex items-start justify-between relative z-10">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-colors ${
                    isActive ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-500/30' : 'bg-slate-800/80 text-slate-400 group-hover:bg-slate-700/80 border border-white/5'
                }`}>
                    {partsCount} {partsCount === 1 ? 'part' : 'parts'}
                </span>

                {/* Actions */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!isEditing && (
                        <>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                            >
                                <Icons.Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); onDelete(model._id, e); }}
                                className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                            >
                                <Icons.Trash className="w-3.5 h-3.5" />
                            </button>
                        </>
                    )}
                    <div
                        {...attributes}
                        {...listeners}
                        className="p-1.5 text-slate-500 cursor-grab active:cursor-grabbing hover:text-white transition-colors"
                    >
                        <Icons.GripVertical className="w-3.5 h-3.5" />
                    </div>
                </div>
            </div>

            {/* Bottom Row: Model Number */}
            <div className="relative z-10">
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
                        className="w-full bg-black/40 border border-emerald-500/50 rounded-lg px-2 py-1 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span
                        onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="block font-bold text-sm tracking-tight truncate"
                    >
                        {model.model_number}
                    </span>
                )}
            </div>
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

    if (!machine) return null;

    return (
        <div className="w-full relative px-2 flex items-start py-3">
            {/* Visual Label */}
            <div className="flex items-center gap-2 shrink-0 pr-4 border-r border-white/10 mr-4 h-20">
                <div className="w-6 h-6 rounded bg-emerald-500/20 flex items-center justify-center">
                    <Icons.Grid className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 drop-shadow-sm">Models</span>
            </div>

            {/* Models Container */}
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-y-3 gap-x-4">
                    {loading ? (
                        <div className="flex items-center gap-2 px-4 text-slate-500 h-20">
                            <Icons.Refresh className="w-4 h-4 animate-spin" />
                            <span className="text-sm font-semibold">Loading Models...</span>
                        </div>
                    ) : (
                        <>
                            {models.length === 0 && !isAdding && (
                                <span className="text-xs text-slate-500 italic px-2 h-20 flex items-center">No models linked to this machine.</span>
                            )}

                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <SortableContext items={models.map(m => m._id)} strategy={rectSortingStrategy}>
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

                            {/* Add Model Element */}
                            {isAdding ? (
                                <div className="w-40 h-20 shrink-0 rounded-2xl border border-white/10 bg-white/[0.02] flex flex-col justify-center p-3.5 backdrop-blur-xl">
                                    <input
                                        autoFocus
                                        type="text"
                                        placeholder="Model number..."
                                        value={newModelNumber}
                                        onChange={(e) => setNewModelNumber(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                                        className="w-full bg-black/40 border border-white/20 rounded-lg px-2 py-1 text-sm font-bold text-white focus:outline-none focus:border-emerald-500/60 mb-2"
                                    />
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={handleAdd}
                                            disabled={saving || !newModelNumber.trim()}
                                            className="flex-1 bg-white text-black py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 transition-colors hover:bg-slate-200"
                                        >
                                            {saving ? '...' : 'Add'}
                                        </button>
                                        <button
                                            onClick={() => setIsAdding(false)}
                                            className="px-2.5 py-1.5 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-colors"
                                        >
                                            <Icons.X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setIsAdding(true)}
                                    className="w-40 h-20 shrink-0 rounded-2xl border border-dashed border-white/20 hover:border-white/40 hover:bg-white/[0.02] flex flex-col items-center justify-center gap-2 transition-all group backdrop-blur-xl"
                                >
                                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                                        <Icons.Plus className="w-4 h-4 text-slate-400 group-hover:text-white" />
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-slate-400">Add Model</span>
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
