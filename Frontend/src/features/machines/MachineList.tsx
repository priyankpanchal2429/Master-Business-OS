import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, horizontalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { IMachine } from './types';

interface SortableMachineItemProps {
    machine: IMachine;
    selectedMachine: IMachine | null;
    onSelectMachine: (machine: IMachine) => void;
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

const SortableMachineItem: React.FC<SortableMachineItemProps> = ({ machine, selectedMachine, onSelectMachine }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: machine._id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    const IconComponent = getMachineIcon(machine.name || '');
    const isActive = selectedMachine?._id === machine._id;

    return (
        <div
            ref={setNodeRef}
            style={style}
            onClick={() => onSelectMachine(machine)}
            className={`
                relative h-12 shrink-0 rounded-full border transition-all duration-200 flex items-center justify-between pl-2 pr-4 cursor-pointer group shadow-sm font-medium
                ${isActive
                    ? 'bg-black border-black text-white'
                    : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:border-slate-300 hover:text-slate-900'
                }
            `}
        >
            <div className="flex items-center">
                <div
                    {...attributes}
                    {...listeners}
                    onClick={(e) => e.stopPropagation()}
                    className={`w-8 h-8 flex items-center justify-center rounded-full cursor-grab active:cursor-grabbing transition-colors opacity-0 group-hover:opacity-100 ${isActive ? 'text-white/60 hover:text-white hover:bg-white/20' : 'text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-dark-hover'}`}
                >
                    <Icons.GripVertical className="w-4 h-4" />
                </div>
            </div>

            <div className="flex items-center gap-2 px-2 flex-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 transition-colors ${isActive ? 'bg-white/20' : 'bg-slate-100 group-hover:bg-slate-200'}`}>
                    {React.createElement(IconComponent, { className: `w-4.5 h-4.5 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}` })}
                </div>
                <span className={`text-sm truncate max-w-[150px] font-bold`}>
                    {machine.name}
                </span>
            </div>
        </div>
    );
};

interface MachineListProps {
    machines: IMachine[];
    selectedMachine: IMachine | null;
    onSelectMachine: (machine: IMachine) => void;
    refreshMachines: (silent?: boolean) => void;
    loading: boolean;
}

export const MachineList: React.FC<MachineListProps> = ({ machines, selectedMachine, onSelectMachine, refreshMachines, loading }) => {
    const { showToast } = useToast();
    const [isAdding, setIsAdding] = useState(false);
    const [newMachineName, setNewMachineName] = useState('');
    const [saving, setSaving] = useState(false);
    const [localMachines, setLocalMachines] = useState<IMachine[]>([]);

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
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to add machine';
            showToast(message, 'error');
        } finally {
            setSaving(false);
        }
    };



    return (
        <div className="w-full relative">

            <div className="flex items-center gap-4 overflow-x-auto pb-4 px-2 custom-scrollbar touch-pan-x">
                {loading ? (
                    <div className="flex items-center gap-3 px-6 py-8 text-slate-500 dark:text-dark-muted">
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
                                        />
                                ))}
                            </SortableContext>
                        </DndContext>

                        {/* Add Machine Card */}
                        {isAdding ? (
                            <div className="h-12 shrink-0 rounded-xl border border-blue-200 bg-blue-50 flex items-center px-4 gap-2 shadow-sm animate-scale-in">
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Machine name..."
                                    value={newMachineName}
                                    onChange={(e) => setNewMachineName(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setIsAdding(false); }}
                                    className="w-32 bg-transparent border-b border-blue-300 px-1 py-0.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:border-blue-500"
                                />
                                <div className="flex items-center gap-1">
                                    <Button
                                        size="sm"
                                        onClick={handleAdd}
                                        disabled={saving || !newMachineName.trim()}
                                        className="h-8 w-8 px-0 rounded-lg"
                                        loading={saving}
                                    >
                                        {!saving && <Icons.Check className="w-4 h-4" />}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setIsAdding(false)}
                                        className="h-8 w-8 px-0 rounded-lg text-slate-500"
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
                                Add Fleet
                            </Button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
