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
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 10 : 1,
    };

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
                flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer group transition-all relative
                ${selectedModel?._id === model._id 
                    ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/20' 
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'}
            `}
        >
            <div className="flex items-center gap-2 overflow-hidden flex-1">
                <div 
                    {...attributes} 
                    {...listeners} 
                    className="p-1 -ml-1 text-slate-600 hover:text-slate-400 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
                >
                    <Icons.GripVertical className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-col truncate flex-1">
                    {isEditing ? (
                        <input
                            autoFocus
                            value={editNumber}
                            onChange={(e) => setEditNumber(e.target.value)}
                            onBlur={handleSave}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSave();
                                if (e.key === 'Escape') {
                                    setEditNumber(model.model_number);
                                    setIsEditing(false);
                                }
                            }}
                            className="bg-black/40 border border-emerald-500/50 rounded px-1.5 py-0.5 text-sm font-bold text-white w-full focus:outline-none focus:border-emerald-400 mb-0.5"
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <span 
                            onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                            className="font-bold text-sm truncate"
                        >
                            {model.model_number}
                        </span>
                    )}
                    <span className="text-[10px] opacity-70">{model.parts?.length || 0} parts</span>
                </div>
            </div>
            <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0">
                {!isEditing && (
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1 text-slate-500 hover:text-emerald-400 transition-all rounded mr-1"
                    >
                        <Icons.Edit className="w-3.5 h-3.5" />
                    </button>
                )}
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(model._id, e); }}
                    className="p-1 text-slate-500 hover:text-red-400 transition-all rounded"
                >
                    <Icons.Trash className="w-3.5 h-3.5" />
                </button>
            </div>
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
        if (!machine) {
            setModels([]);
            return;
        }
        try {
            setLoading(true);
            const res = await api.get(`/machines/${machine._id}/models`);
            setModels(res.data.data);
            if (res.data.data.length > 0 && !selectedModel) {
                // Optional: Auto-select first model
            }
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
            
            // Optimistic update
            setModels(newArray);

            // Save to backend
            const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
            try {
                await api.put(`/machines/${machine._id}/models/reorder`, { items: payload });
            } catch (error) {
                console.error('Failed to reorder models', error);
                fetchModels(); // Revert on failure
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
            // Optimistic update
            setModels(prev => prev.map(m => m._id === id ? { ...m, model_number: newNumber } : m));
            await api.put(`/machines/models/${id}`, { model_number: newNumber });
            // Since there's no overall refresh function for Models except fetchModels(), we can just rely on the optimistic update
            // if we wanted to be perfectly consistent we could fetchModels();
        } catch (error: any) {
            alert(error.message);
            fetchModels(); // Revert on failure
        }
    };

    if (!machine) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 p-6 text-center">
                <Icons.Grid className="w-8 h-8 mb-3 opacity-20" />
                <p className="text-sm">Select a machine to view its models</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <div className="flex flex-col">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        <Icons.Grid className="w-4 h-4 text-emerald-400" />
                        Models
                    </h2>
                    <span className="text-xs text-slate-500 mt-0.5 truncate max-w-[150px]">{machine.name}</span>
                </div>
                <button 
                    onClick={() => setIsAdding(!isAdding)}
                    className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                    <Icons.Plus className="w-4 h-4" />
                </button>
            </div>

            {isAdding && (
                <div className="p-3 border-b border-white/5 bg-white/5">
                    <div className="flex gap-2">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Model number..."
                            value={newModelNumber}
                            onChange={(e) => setNewModelNumber(e.target.value)}
                            className="flex-1 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newModelNumber.trim()}
                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                        >
                            Save
                        </button>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
                {loading ? (
                    <div className="p-4 text-center text-slate-400 text-sm">Loading models...</div>
                ) : models.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-sm">No models found</div>
                ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={models.map(m => m._id)} strategy={verticalListSortingStrategy}>
                            <div className="flex flex-col gap-1">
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
                            </div>
                        </SortableContext>
                    </DndContext>
                )}
            </div>
        </div>
    );
};
