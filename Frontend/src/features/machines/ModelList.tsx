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
                relative flex items-center gap-2.5 px-3 py-3 rounded-xl cursor-pointer group transition-all
                ${isActive
                    ? 'bg-emerald-500/10 border border-emerald-500/25 shadow-sm'
                    : 'border border-transparent hover:bg-white/[0.04] hover:border-white/[0.06]'
                }
            `}
        >
            {/* Active accent bar */}
            {isActive && (
                <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-emerald-400 rounded-full" />
            )}

            {/* Drag handle */}
            <div
                {...attributes}
                {...listeners}
                className="text-slate-700 hover:text-slate-500 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            >
                <Icons.GripVertical className="w-3 h-3" />
            </div>

            {/* Content */}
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
                        className="w-full bg-black/40 border border-emerald-500/50 rounded-lg px-2 py-0.5 text-sm font-bold text-white focus:outline-none focus:border-emerald-400"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span
                        onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className={`block text-sm font-bold truncate transition-colors ${isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}
                    >
                        {model.model_number}
                    </span>
                )}
                <div className="flex items-center gap-1.5 mt-1">
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md transition-all ${
                        isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-500'
                    }`}>
                        {partsCount} {partsCount === 1 ? 'part' : 'parts'}
                    </span>
                </div>
            </div>

            {/* Actions */}
            {!isEditing && (
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1.5 text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-all"
                        title="Rename"
                    >
                        <Icons.Edit className="w-3 h-3" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(model._id, e); }}
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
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
    updatedModelInfo?: { id: string; count: number } | null;
}

export const ModelList: React.FC<ModelListProps> = ({ machine, selectedModel, onSelectModel, updatedModelInfo }) => {
    const [models, setModels] = useState<any[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newModelNumber, setNewModelNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const fetchModels = async () => {
        if (!machine) { setModels([]); return; }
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
        fetchModels();
        setIsAdding(false);
        setNewModelNumber('');
    }, [machine]);

    useEffect(() => {
        if (updatedModelInfo) {
            setModels(prev => prev.map(m =>
                m._id === updatedModelInfo.id
                    ? { ...m, parts: new Array(updatedModelInfo.count) }
                    : m
            ));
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
                fetchModels();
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
            <div className="flex flex-col items-center justify-center h-full gap-3 p-6 text-center">
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                    <Icons.Grid className="w-5 h-5 text-slate-600" />
                </div>
                <div>
                    <p className="text-xs font-semibold text-slate-500">No machine selected</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">Pick a machine first</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* Panel Header */}
            <div className="px-4 pt-4 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                            <Icons.Grid className="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                        <h2 className="text-sm font-bold text-white tracking-wide uppercase">Models</h2>
                    </div>
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                            isAdding ? 'bg-emerald-500 text-white' : 'bg-white/5 text-slate-400 hover:bg-emerald-500/20 hover:text-emerald-400 border border-white/[0.06]'
                        }`}
                        title="Add Model"
                    >
                        <Icons.Plus className="w-3.5 h-3.5" />
                    </button>
                </div>
                <p className="text-[10px] text-slate-500 pl-8 truncate">{machine.name}</p>
            </div>

            {/* Add form */}
            {isAdding && (
                <div className="p-3 border-b border-white/[0.06] bg-emerald-500/[0.04]">
                    <div className="flex gap-2">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Model number..."
                            value={newModelNumber}
                            onChange={(e) => setNewModelNumber(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                            className="flex-1 bg-black/30 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500/60"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newModelNumber.trim()}
                            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                        >
                            {saving ? '...' : 'Add'}
                        </button>
                    </div>
                </div>
            )}

            {/* Model list */}
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {loading ? (
                    <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-600 py-12">
                        <Icons.Refresh className="w-5 h-5 animate-spin" />
                        <p className="text-xs">Loading models...</p>
                    </div>
                ) : models.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full gap-3 py-12 text-center">
                        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                            <Icons.Grid className="w-5 h-5 text-slate-600" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-slate-500">No models yet</p>
                            <p className="text-[10px] text-slate-600 mt-0.5">Click + to add one</p>
                        </div>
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
