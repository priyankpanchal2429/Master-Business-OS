import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    horizontalListSortingStrategy,
    useSortable,
    arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { IMachine } from './types';
import { MachinesService, extractMachinesError } from './machines.service';

const MachineCategoryIcon: React.FC<{ name: string; className?: string }> = ({
    name,
    className = 'w-4 h-4',
}) => {
    const lower = name.toLowerCase();
    if (lower.includes('grind') || lower.includes('crush') || lower.includes('shred')) {
        return <Icons.Grinder className={className} />;
    }
    if (lower.includes('mix') || lower.includes('blend') || lower.includes('stir')) {
        return <Icons.Mixer className={className} />;
    }
    if (lower.includes('convey') || lower.includes('screw') || lower.includes('belt') || lower.includes('lift')) {
        return <Icons.Conveyor className={className} />;
    }
    if (lower.includes('tank') || lower.includes('store') || lower.includes('silo')) {
        return <Icons.Tank className={className} />;
    }
    if (lower.includes('weld') || lower.includes('laser') || lower.includes('cut')) {
        return <Icons.Zap className={className} />;
    }
    if (lower.includes('print') || lower.includes('pack') || lower.includes('wrap')) {
        return <Icons.Printer className={className} />;
    }
    if (lower.includes('screen') || lower.includes('siev') || lower.includes('filter')) {
        return <Icons.Grid className={className} />;
    }
    if (lower.includes('press') || lower.includes('stamp') || lower.includes('mold')) {
        return <Icons.Maximize className={className} />;
    }
    if (lower.includes('tool') || lower.includes('drill') || lower.includes('mill') || lower.includes('cnc')) {
        return <Icons.Tools className={className} />;
    }
    if (lower.includes('pump') || lower.includes('compress')) {
        return <Icons.Database className={className} />;
    }
    return <Icons.Settings className={className} />;
};

interface SortableMachineItemProps {
    machine: IMachine;
    isActive: boolean;
    onSelectMachine: (machine: IMachine) => void;
}

const SortableMachineItem: React.FC<SortableMachineItemProps> = ({
    machine,
    isActive,
    onSelectMachine,
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: machine._id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            role="button"
            tabIndex={0}
            aria-pressed={isActive}
            onClick={() => onSelectMachine(machine)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectMachine(machine);
                }
            }}
            className={`group h-11 shrink-0 rounded-xl border transition-all duration-150 flex items-center gap-2 pl-2 pr-3.5 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C47C5] ${
                isActive
                    ? 'bg-[#1C47C5] dark:bg-[#3b66ec] border-[#1C47C5] dark:border-[#3b66ec] text-white shadow-[0_6px_16px_rgba(28,71,197,0.22)] dark:shadow-none'
                    : 'bg-white dark:bg-dark-card border-slate-200/90 dark:border-dark-border text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-dark-hover hover:border-slate-300 dark:hover:border-slate-600'
            }`}
        >
            <span
                {...attributes}
                {...listeners}
                onClick={(e) => e.stopPropagation()}
                title="Drag to reorder fleet"
                className={`w-6 h-7 flex items-center justify-center rounded-lg cursor-grab active:cursor-grabbing transition-opacity opacity-65 group-hover:opacity-100 ${
                    isActive
                        ? 'text-white/80 hover:bg-white/15'
                        : 'text-slate-400 dark:text-dark-muted hover:text-slate-700 dark:hover:text-white'
                }`}
            >
                <Icons.GripVertical className="w-3.5 h-3.5" />
            </span>

            <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-100 dark:bg-dark-bg text-slate-500 dark:text-dark-muted group-hover:text-[#1C47C5] dark:group-hover:text-blue-400'
                }`}
            >
                <MachineCategoryIcon name={machine.name || ''} className="w-4 h-4" />
            </span>

            <span className="text-xs sm:text-sm font-bold tracking-tight truncate max-w-[160px]">
                {machine.name}
            </span>
        </div>
    );
};

interface MachineListProps {
    machines: IMachine[];
    selectedMachine: IMachine | null;
    onSelectMachine: (machine: IMachine) => void;
    onMachinesReordered: (machines: IMachine[]) => void;
    onRequestAddFleet: () => void;
    loading: boolean;
}

export const MachineList: React.FC<MachineListProps> = ({
    machines,
    selectedMachine,
    onSelectMachine,
    onMachinesReordered,
    onRequestAddFleet,
    loading,
}) => {
    const { showToast } = useToast();
    const [localMachines, setLocalMachines] = useState<IMachine[]>(machines);

    useEffect(() => {
        setLocalMachines(machines);
    }, [machines]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = localMachines.findIndex((m) => m._id === active.id);
        const newIndex = localMachines.findIndex((m) => m._id === over.id);
        if (oldIndex < 0 || newIndex < 0) return;

        const newArray = arrayMove(localMachines, oldIndex, newIndex);
        setLocalMachines(newArray);
        onMachinesReordered(newArray);

        const payload = newArray.map((m, index) => ({ id: m._id, sort_order: index }));
        try {
            await MachinesService.reorderMachines(payload);
        } catch (error) {
            setLocalMachines(machines);
            onMachinesReordered(machines);
            showToast(extractMachinesError(error, 'Failed to reorder machine fleets'), 'error');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 hide-scrollbar">
                {[1, 2, 3, 4].map((slot) => (
                    <div
                        key={slot}
                        className="h-11 w-36 rounded-xl bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border animate-pulse shrink-0"
                    />
                ))}
            </div>
        );
    }

    if (localMachines.length === 0) {
        return (
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border p-5 flex items-center justify-between gap-4">
                <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">No machine fleets yet</h3>
                    <p className="text-xs text-slate-500 dark:text-dark-muted mt-0.5">
                        Create your first machine fleet to configure models and Bills of Materials.
                    </p>
                </div>
                <Button size="sm" onClick={onRequestAddFleet} icon={<Icons.Plus className="w-4 h-4" />}>
                    Add Fleet
                </Button>
            </div>
        );
    }

    return (
        <section aria-label="Machine Fleets" className="w-full">
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 hide-scrollbar touch-pan-x">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={localMachines.map((m) => m._id)} strategy={horizontalListSortingStrategy}>
                        {localMachines.map((machine) => (
                            <SortableMachineItem
                                key={machine._id}
                                machine={machine}
                                isActive={selectedMachine?._id === machine._id}
                                onSelectMachine={onSelectMachine}
                            />
                        ))}
                    </SortableContext>
                </DndContext>
            </div>
        </section>
    );
};
