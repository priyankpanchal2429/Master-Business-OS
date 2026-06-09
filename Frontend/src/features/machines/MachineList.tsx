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
    return Icons.Settings; // Default for general machines
};

const SortableMachineItem: React.FC<SortableMachineItemProps> = ({ machine, selectedMachine, onSelectMachine, onDelete, onEdit }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: machine._id });
    
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 10 : 1,
    };

    const MachineIcon = getMachineIcon(machine.name || '');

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
                flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer group transition-all relative
                ${selectedMachine?._id === machine._id 
                    ? 'bg-blue-600/20 text-blue-400 border border-blue-500/20' 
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
                <MachineIcon className={`w-4 h-4 shrink-0 ${selectedMachine?._id === machine._id ? 'text-blue-400' : 'text-slate-500'}`} />
                {isEditing ? (
                    <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={handleSave}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSave();
                            if (e.key === 'Escape') {
                                setEditName(machine.name);
                                setIsEditing(false);
                            }
                        }}
                        className="bg-black/40 border border-blue-500/50 rounded px-2 py-0.5 text-sm text-white w-full focus:outline-none focus:border-blue-400"
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span 
                        onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="font-medium text-sm truncate pr-2 flex-1"
                    >
                        {machine.name}
                    </span>
                )}
            </div>
            <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0">
                {!isEditing && (
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                        className="p-1 text-slate-500 hover:text-blue-400 transition-all rounded mr-1"
                    >
                        <Icons.Edit className="w-3.5 h-3.5" />
                    </button>
                )}
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(machine._id, e); }}
                    className="p-1 text-slate-500 hover:text-red-400 transition-all rounded"
                >
                    <Icons.Trash className="w-3.5 h-3.5" />
                </button>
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
            
            // Optimistic update
            setLocalMachines(newArray);

            // Save to backend
            const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
            try {
                await api.put('/machines/reorder', { items: payload });
            } catch (error) {
                console.error('Failed to reorder machines', error);
                setLocalMachines(machines); // Revert on failure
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
            // Optimistic update
            setLocalMachines(prev => prev.map(m => m._id === id ? { ...m, name: newName } : m));
            await api.put(`/machines/${id}`, { name: newName });
            refreshMachines(true); // silent refresh
        } catch (error: any) {
            alert(error.message);
            refreshMachines(); // revert with loading state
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
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <h2 className="font-semibold text-white flex items-center gap-2">
                    <Icons.Database className="w-4 h-4 text-blue-400" />
                    Machines
                </h2>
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
                            placeholder="Machine name..."
                            value={newMachineName}
                            onChange={(e) => setNewMachineName(e.target.value)}
                            className="flex-1 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newMachineName.trim()}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                        >
                            Save
                        </button>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
                {loading ? (
                    <div className="p-4 text-center text-slate-400 text-sm">Loading machines...</div>
                ) : localMachines.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-sm">No machines found</div>
                ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={localMachines.map(m => m._id)} strategy={verticalListSortingStrategy}>
                            <div className="flex flex-col gap-1">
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
                            </div>
                        </SortableContext>
                    </DndContext>
                )}
            </div>
        </div>
    );
};
