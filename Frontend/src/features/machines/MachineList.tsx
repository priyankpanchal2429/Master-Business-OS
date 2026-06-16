import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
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
        opacity: isDragging ? 0.4 : 1,
        zIndex: isDragging ? 10 : 1,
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
                relative flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer group transition-all
                ${isActive
                    ? 'bg-blue-500/10 border border-blue-500/25 shadow-sm'
                    : 'border border-transparent hover:bg-white/[0.04] hover:border-white/[0.06]'
                }
            `}
        >
            {/* Active left accent bar */}
            {isActive && (
                <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-blue-400 rounded-full" />
            )}

            {/* Drag handle */}
            <div
                {...attributes}
                {...listeners}
                className="text-slate-700 hover:text-slate-500 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            >
                <Icons.GripVertical className="w-3.5 h-3.5" />
            </div>

            {/* Icon */}
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                isActive ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-slate-500 group-hover:text-slate-300'
            }`}>
                <MachineIcon className="w-4 h-4" />
            </div>

            {/* Name / edit */}
            <div className="flex-1 min-w-0">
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
                        className="w-full bg-black/40 border border-blue-500/50 rounded-lg px-2 py-1 text-sm text-white focus:outline-none focus:border-blue-400"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span
                        onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className={`block text-sm font-semibold truncate transition-colors ${isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}
                    >
                        {machine.name}
                    </span>
                )}
            </div>

            {/* Action buttons */}
            {!isEditing && (
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all"
                        title="Rename"
                    >
                        <Icons.Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(machine._id, e); }}
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                        title="Delete"
                    >
                        <Icons.Trash className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}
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
        <div className="flex flex-col h-full">
            {/* Panel Header */}
            <div className="px-4 pt-4 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <Icons.Database className="w-3.5 h-3.5 text-blue-400" />
                        </div>
                        <h2 className="text-sm font-bold text-white tracking-wide uppercase">Machines</h2>
                    </div>
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                            isAdding ? 'bg-blue-500 text-white' : 'bg-white/5 text-slate-400 hover:bg-blue-500/20 hover:text-blue-400 border border-white/[0.06]'
                        }`}
                        title="Add Machine"
                    >
                        <Icons.Plus className="w-3.5 h-3.5" />
                    </button>
                </div>
                <p className="text-[10px] text-slate-500 pl-8">
                    {localMachines.length} {localMachines.length === 1 ? 'machine' : 'machines'}
                </p>
            </div>

            {/* Add form */}
            {isAdding && (
                <div className="p-3 border-b border-white/[0.06] bg-blue-500/[0.04]">
                    <div className="flex gap-2">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Machine name..."
                            value={newMachineName}
                            onChange={(e) => setNewMachineName(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                            className="flex-1 bg-black/30 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newMachineName.trim()}
                            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                        >
                            {saving ? '...' : 'Add'}
                        </button>
                    </div>
                </div>
            )}

            {/* Machine list */}
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {loading ? (
                    <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-600 py-12">
                        <Icons.Refresh className="w-5 h-5 animate-spin" />
                        <p className="text-xs">Loading machines...</p>
                    </div>
                ) : localMachines.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full gap-3 py-12 text-center">
                        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                            <Icons.Database className="w-5 h-5 text-slate-600" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-slate-500">No machines yet</p>
                            <p className="text-[10px] text-slate-600 mt-0.5">Click + to add one</p>
                        </div>
                    </div>
                ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={localMachines.map(m => m._id)} strategy={verticalListSortingStrategy}>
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
                )}
            </div>
        </div>
    );
};
