import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, horizontalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableMachineItemProps {
    machine: any;
    selectedMachine: any | null;
    onSelectMachine: (machine: any) => void;
    onDelete: (id: string, e: React.MouseEvent) => void;
    onEdit: (id: string, newName: string) => void;
}

const getMachineIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('grind') || lower.includes('crush') || lower.includes('shred')) return Icons.Grinder;
    if (lower.includes('mix') || lower.includes('blend') || lower.includes('stir')) return Icons.Mixer;
    if (lower.includes('convey') || lower.includes('screw') || lower.includes('belt') || lower.includes('lift')) return Icons.Conveyor;
    if (lower.includes('tank') || lower.includes('store') || lower.includes('silo')) return Icons.Tank;
    if (lower.includes('weld') || lower.includes('laser') || lower.includes('cut')) return Icons.Zap;
    if (lower.includes('print') || lower.includes('pack') || lower.includes('wrap')) return Icons.Printer;
    if (lower.includes('screen') || lower.includes('siev') || lower.includes('filter')) return Icons.Grid;
    if (lower.includes('press') || lower.includes('stamp') || lower.includes('mold')) return Icons.Maximize;
    if (lower.includes('tool') || lower.includes('drill') || lower.includes('mill') || lower.includes('cnc')) return Icons.Tools;
    if (lower.includes('pump') || lower.includes('compress')) return Icons.Database;
    return Icons.Settings;
};

const SortableMachineItem: React.FC<SortableMachineItemProps> = ({ machine, selectedMachine, onSelectMachine, onDelete, onEdit }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: machine._id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    const MachineIcon = getMachineIcon(machine.name || '');
    const isActive = selectedMachine?._id === machine._id;

    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(machine.name);

    const handleSave = () => {
        if (editName.trim() && editName !== machine.name) {
            onEdit(machine._id, editName.trim());
        }
        setIsEditing(false);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            onClick={() => { if (!isEditing) onSelectMachine(machine); }}
            className={`
                relative w-48 h-24 shrink-0 rounded-2xl border transition-all duration-300 flex flex-col justify-between p-3.5 cursor-pointer group backdrop-blur-xl
                ${isActive
                    ? 'bg-gradient-to-br from-blue-600/20 to-indigo-600/20 border-blue-500/50 shadow-[0_0_30px_rgba(59,130,246,0.15)] ring-1 ring-blue-500/50'
                    : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] hover:border-white/20'
                }
            `}
        >
            {/* Top row: Icon and Actions */}
            <div className="flex items-start justify-between">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors shadow-lg ${
                    isActive ? 'bg-blue-500 text-white shadow-blue-500/30' : 'bg-slate-800 text-slate-400 group-hover:text-slate-200 group-hover:bg-slate-700'
                }`}>
                    <MachineIcon className="w-4 h-4" />
                </div>
                
                {/* Actions / Drag */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!isEditing && (
                        <>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                                title="Rename"
                            >
                                <Icons.Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); onDelete(machine._id, e); }}
                                className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                                title="Delete"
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

            {/* Bottom row: Title */}
            <div className="mt-2">
                {isEditing ? (
                    <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={handleSave}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSave();
                            if (e.key === 'Escape') { setEditName(machine.name); setIsEditing(false); }
                        }}
                        className="w-full bg-black/40 border border-blue-500/50 rounded-lg px-2 py-1 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span
                        onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className={`block text-sm font-bold truncate ${isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}
                    >
                        {machine.name}
                    </span>
                )}
            </div>
        </div>
    );
};

interface MachineListProps {
    machines: any[];
    selectedMachine: any | null;
    onSelectMachine: (machine: any) => void;
    refreshMachines: (silent?: boolean) => void;
    loading: boolean;
}

export const MachineList: React.FC<MachineListProps> = ({ machines, selectedMachine, onSelectMachine, refreshMachines, loading }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newMachineName, setNewMachineName] = useState('');
    const [saving, setSaving] = useState(false);
    const [localMachines, setLocalMachines] = useState<any[]>([]);

    useEffect(() => {
        setLocalMachines(machines);
    }, [machines]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            const oldIndex = localMachines.findIndex(m => m._id === active.id);
            const newIndex = localMachines.findIndex(m => m._id === over.id);
            const newArray = arrayMove(localMachines, oldIndex, newIndex);
            setLocalMachines(newArray);
            const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
            try {
                await api.put('/machines/reorder', { items: payload });
            } catch (error) {
                console.error('Failed to reorder machines', error);
                setLocalMachines(machines);
            }
        }
    };

    const handleAdd = async () => {
        if (!newMachineName.trim()) return;
        try {
            setSaving(true);
            await api.post('/machines', { name: newMachineName });
            setNewMachineName('');
            setIsAdding(false);
            refreshMachines();
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = async (id: string, newName: string) => {
        try {
            setLocalMachines(prev => prev.map(m => m._id === id ? { ...m, name: newName } : m));
            await api.put(`/machines/${id}`, { name: newName });
            refreshMachines(true);
        } catch (error: any) {
            alert(error.message);
            refreshMachines();
        }
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this machine?')) return;
        try {
            await api.delete(`/machines/${id}`);
            refreshMachines();
        } catch (error: any) {
            alert(error.message);
        }
    };

    return (
        <div className="w-full relative">
            <div className="flex items-center gap-4 mb-3 px-2">
                <h2 className="text-[10px] font-black tracking-[0.2em] uppercase text-slate-500 drop-shadow-sm">Machine Fleet</h2>
                <div className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent"></div>
            </div>

            <div className="flex items-center gap-4 overflow-x-auto pb-4 px-2 custom-scrollbar touch-pan-x">
                {loading ? (
                    <div className="flex items-center gap-3 px-6 py-8 text-slate-500">
                        <Icons.Refresh className="w-5 h-5 animate-spin" />
                        <span className="text-sm font-semibold">Loading Fleet...</span>
                    </div>
                ) : (
                    <>
                        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                            <SortableContext items={localMachines.map(m => m._id)} strategy={horizontalListSortingStrategy}>
                                {localMachines.map((machine) => (
                                    <SortableMachineItem
                                        key={machine._id}
                                        machine={machine}
                                        selectedMachine={selectedMachine}
                                        onSelectMachine={onSelectMachine}
                                        onDelete={handleDelete}
                                        onEdit={handleEdit}
                                    />
                                ))}
                            </SortableContext>
                        </DndContext>

                        {/* Add Machine Card */}
                        {isAdding ? (
                            <div className="w-48 h-24 shrink-0 rounded-2xl border border-white/10 bg-white/[0.02] flex flex-col justify-center p-3.5 backdrop-blur-xl">
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Machine name..."
                                    value={newMachineName}
                                    onChange={(e) => setNewMachineName(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                                    className="w-full bg-black/40 border border-white/20 rounded-lg px-3 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-blue-500/60 mb-2"
                                />
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleAdd}
                                        disabled={saving || !newMachineName.trim()}
                                        className="flex-1 bg-white text-black py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 transition-colors hover:bg-slate-200"
                                    >
                                        {saving ? '...' : 'Save'}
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
                                className="w-24 h-24 shrink-0 rounded-2xl border border-dashed border-white/20 hover:border-white/40 hover:bg-white/[0.02] flex flex-col items-center justify-center gap-2 transition-all group backdrop-blur-xl"
                            >
                                <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                                    <Icons.Plus className="w-4 h-4 text-slate-400 group-hover:text-white" />
                                </div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-slate-400">Add</span>
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
