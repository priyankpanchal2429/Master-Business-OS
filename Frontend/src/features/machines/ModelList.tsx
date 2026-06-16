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
                relative flex items-center gap-3 px-4 py-2.5 rounded-full border transition-all duration-300 cursor-pointer group shadow-lg backdrop-blur-xl shrink-0
                ${isActive
                    ? 'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border-emerald-500/50 text-white shadow-[0_0_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/50'
                    : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08] hover:border-white/30 hover:text-white hover:shadow-xl'
                }
            `}
        >
            {/* Drag Handle */}
            <div
                {...attributes}
                {...listeners}
                className="text-slate-500 hover:text-white cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity absolute -left-1"
                style={{ transform: 'translateX(-50%)' }}
            >
                <Icons.GripVertical className="w-3.5 h-3.5 bg-slate-900 rounded shadow border border-white/10" />
            </div>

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
                    className="w-24 bg-black/50 border border-emerald-500/50 rounded px-2 py-0.5 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    onClick={(e) => e.stopPropagation()}
                />
            ) : (
                <span
                    onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                    className="font-bold text-sm tracking-tight"
                >
                    {model.model_number}
                </span>
            )}
            
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                isActive ? 'bg-emerald-500 text-emerald-50 shadow-sm' : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700 group-hover:text-slate-300'
            }`}>
                {partsCount} parts
            </span>

            {/* Actions (visible on hover if not editing) */}
            {!isEditing && (
                <div className="flex items-center gap-0.5 absolute -top-2 right-0 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 rounded-lg shadow-xl border border-white/10 px-1 py-0.5 translate-x-2">
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1 text-slate-400 hover:text-white rounded hover:bg-white/10"
                    >
                        <Icons.Edit className="w-3 h-3" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(model._id, e); }}
                        className="p-1 text-slate-400 hover:text-red-400 rounded hover:bg-red-500/10"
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

    if (!machine) return null;

    return (
        <div className="w-full relative px-2 flex items-start py-3">
            {/* Visual Label */}
            <div className="flex items-center gap-2 shrink-0 pr-4 border-r border-white/10 mr-4 h-[38px]">
                <div className="w-6 h-6 rounded bg-emerald-500/20 flex items-center justify-center">
                    <Icons.Grid className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 drop-shadow-sm">Models</span>
            </div>

            {/* Models Container */}
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-y-3 gap-x-4">
                    {loading ? (
                        <div className="flex items-center gap-2 px-4 text-slate-500 h-[38px]">
                            <Icons.Refresh className="w-4 h-4 animate-spin" />
                            <span className="text-sm font-semibold">Loading Models...</span>
                        </div>
                    ) : (
                        <>
                            {models.length === 0 && !isAdding && (
                                <span className="text-xs text-slate-500 italic px-2 h-[38px] flex items-center">No models linked to this machine.</span>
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
                                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-500/50 bg-black/40 backdrop-blur-xl shrink-0 h-[38px]">
                                    <input
                                        autoFocus
                                        type="text"
                                        placeholder="Model number..."
                                        value={newModelNumber}
                                        onChange={(e) => setNewModelNumber(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                                        className="w-28 bg-transparent text-sm font-bold text-white placeholder-slate-600 focus:outline-none"
                                    />
                                    <div className="h-4 w-px bg-white/20 mx-1"></div>
                                    <button
                                        onClick={handleAdd}
                                        disabled={saving || !newModelNumber.trim()}
                                        className="text-emerald-400 hover:text-emerald-300 font-bold text-xs uppercase tracking-wider disabled:opacity-40 transition-colors"
                                    >
                                        {saving ? '...' : 'Add'}
                                    </button>
                                    <button
                                        onClick={() => setIsAdding(false)}
                                        className="text-slate-500 hover:text-slate-300 ml-1 transition-colors"
                                    >
                                        <Icons.X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setIsAdding(true)}
                                    className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-dashed border-white/20 hover:border-white/40 hover:bg-white/[0.05] transition-all group shrink-0 h-[38px]"
                                >
                                    <Icons.Plus className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider group-hover:text-white transition-colors">Add Model</span>
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
