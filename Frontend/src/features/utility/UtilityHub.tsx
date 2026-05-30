'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { SplitBillingCalculator } from './SplitBillingCalculator';
import { LabelPrintStudio } from './LabelPrintStudio';
import { MotorPriceCalculator } from './MotorPriceCalculator';
import { ShaftSpeedCalculator } from './ShaftSpeedCalculator';
import { TimesheetRegister } from './TimesheetRegister';
import { UnitConverter } from './UnitConverter';
import { GstCalculator } from './GstCalculator';
import { FourWeekTimesheet } from './FourWeekTimesheet';
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    rectSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// --- Types & Data ---
interface ToolDef {
    id: string;
    title: string;
    subtitle: string;
    icon: keyof typeof Icons;
    gradient: string;       // tailwind gradient classes for icon bg
    glow: string;           // shadow/ring on hover
    tag: string;            // category badge label
    tagColor: string;       // badge color
}

const TOOLS: ToolDef[] = [
    {
        id: 'split-billing',
        title: 'Split Billing',
        subtitle: 'Invoice & GST Splitter',
        icon: 'FileText',
        gradient: 'from-emerald-500 to-teal-600',
        glow: 'hover:shadow-emerald-500/20',
        tag: 'Finance',
        tagColor: 'bg-emerald-500/15 text-emerald-400',
    },
    {
        id: 'motor-price',
        title: 'Motor Pricing',
        subtitle: 'Cost & Margin Calculator',
        icon: 'Wallet',
        gradient: 'from-amber-500 to-orange-600',
        glow: 'hover:shadow-amber-500/20',
        tag: 'Finance',
        tagColor: 'bg-amber-500/15 text-amber-400',
    },
    {
        id: 'shaft-speed',
        title: 'Shaft Speed',
        subtitle: 'RPM Transmission Tool',
        icon: 'Zap',
        gradient: 'from-blue-500 to-indigo-600',
        glow: 'hover:shadow-blue-500/20',
        tag: 'Engineering',
        tagColor: 'bg-blue-500/15 text-blue-400',
    },
    {
        id: 'label-print',
        title: 'Label Studio',
        subtitle: 'Batch Print Designer',
        icon: 'Printer',
        gradient: 'from-violet-500 to-purple-600',
        glow: 'hover:shadow-violet-500/20',
        tag: 'Operations',
        tagColor: 'bg-violet-500/15 text-violet-400',
    },
    {
        id: 'timesheet',
        title: 'Attendance Register',
        subtitle: 'Monthly Timesheet Printer',
        icon: 'Calendar',
        gradient: 'from-rose-500 to-pink-600',
        glow: 'hover:shadow-rose-500/20',
        tag: 'HR',
        tagColor: 'bg-rose-500/15 text-rose-400',
    },
    {
        id: 'biweekly-timesheet',
        title: 'Bi-Weekly Timesheet',
        subtitle: '2-Weeks Per Page Print',
        icon: 'Calendar',
        gradient: 'from-fuchsia-500 to-pink-600',
        glow: 'hover:shadow-fuchsia-500/20',
        tag: 'HR',
        tagColor: 'bg-fuchsia-500/15 text-fuchsia-400',
    },
    {
        id: 'unit-converter',
        title: 'Unit Converter',
        subtitle: 'Power, Torque & Length',
        icon: 'Tools',
        gradient: 'from-orange-500 to-red-600',
        glow: 'hover:shadow-orange-500/20',
        tag: 'Engineering',
        tagColor: 'bg-orange-500/15 text-orange-400',
    },
    {
        id: 'gst',
        title: 'GST Calculator',
        subtitle: 'Tax Breakup Tool',
        icon: 'FileText',
        gradient: 'from-indigo-500 to-violet-600',
        glow: 'hover:shadow-indigo-500/20',
        tag: 'Finance',
        tagColor: 'bg-indigo-500/15 text-indigo-400',
    },
];

// --- Drag Grip Icon ---
const DragGripIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-fuchsia-400 opacity-80 animate-pulse">
        <circle cx="9" cy="5" r="1.5" fill="currentColor"></circle>
        <circle cx="9" cy="12" r="1.5" fill="currentColor"></circle>
        <circle cx="9" cy="19" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="5" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="12" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="19" r="1.5" fill="currentColor"></circle>
    </svg>
);

// --- Sortable Tool Card ---
const SortableToolCard: React.FC<{ tool: ToolDef; onClick: () => void; index: number; isEditMode: boolean }> = ({ tool, onClick, index, isEditMode }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: tool.id, disabled: !isEditMode });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : undefined,
        opacity: isDragging ? 0.6 : 1,
    };

    const Icon = Icons[tool.icon];

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...(isEditMode ? attributes : {})}
            {...(isEditMode ? listeners : {})}
            className="w-full touch-none"
        >
            <motion.button
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.06 }}
                whileHover={isEditMode ? {} : { y: -4 }}
                whileTap={isEditMode ? { scale: 0.98 } : { scale: 0.97 }}
                onClick={isEditMode ? undefined : onClick}
                className={`group relative w-full text-left bg-slate-900 border rounded-2xl p-5 transition-all duration-300 ${
                    isEditMode 
                        ? 'border-dashed border-fuchsia-500/40 hover:border-fuchsia-500/60 shadow-lg shadow-fuchsia-500/5 cursor-grab active:cursor-grabbing' 
                        : `border-slate-800 hover:border-slate-600 hover:shadow-xl ${tool.glow}`
                } overflow-hidden flex flex-col gap-4`}
            >
                {/* Top row: icon + tag */}
                <div className="flex items-start justify-between">
                    {/* Gradient Icon Container */}
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tool.gradient} flex items-center justify-center shadow-lg`}>
                        <Icon className="w-5 h-5 text-white" />
                    </div>
                    {/* Category Tag */}
                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full ${tool.tagColor}`}>
                        {tool.tag}
                    </span>
                </div>

                {/* Bottom row: title + subtitle + arrow */}
                <div className="flex items-end justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-1">
                            {tool.title}
                        </h3>
                        <p className="text-xs font-medium text-slate-500 mt-0.5 line-clamp-1">
                            {tool.subtitle}
                        </p>
                    </div>
                    {isEditMode ? (
                        <div className="w-8 h-8 rounded-full bg-fuchsia-500/10 border border-fuchsia-500/20 flex items-center justify-center shrink-0">
                            <DragGripIcon />
                        </div>
                    ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 shrink-0 group-hover:bg-slate-700">
                            <Icons.ArrowUpRight className="w-4 h-4 text-slate-300" />
                        </div>
                    )}
                </div>

                {/* Shimmer line at top on hover */}
                {!isEditMode && (
                    <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r ${tool.gradient} opacity-0 group-hover:opacity-60 transition-opacity duration-300`} />
                )}
            </motion.button>
        </div>
    );
};

// --- Modal Wrapper ---
const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => (
    <AnimatePresence>
        {isOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={onClose}
                />
                <motion.div
                    initial={{ opacity: 0, scale: 0.97, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 16 }}
                    transition={{ duration: 0.2 }}
                    className="relative bg-[#0f172a] border border-slate-800 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                >
                    <div className="flex items-center justify-between px-7 py-5 border-b border-slate-800">
                        <h2 className="text-base font-bold text-white tracking-wide">{title}</h2>
                        <button
                            onClick={onClose}
                            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-500 hover:text-white transition-all"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="p-7 overflow-y-auto custom-scrollbar">
                        {children}
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>
);

// --- Main Page ---
export const UtilityHub: React.FC = () => {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeModal, setActiveModal] = useState<string | null>(null);

    const [tools, setTools] = useState<ToolDef[]>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('utility-hub-tools-order');
            if (saved) {
                try {
                    const orderedIds = JSON.parse(saved) as string[];
                    return [...TOOLS].sort((a, b) => {
                        const indexA = orderedIds.indexOf(a.id);
                        const indexB = orderedIds.indexOf(b.id);
                        if (indexA === -1 && indexB === -1) return 0;
                        if (indexA === -1) return 1;
                        if (indexB === -1) return -1;
                        return indexA - indexB;
                    });
                } catch {
                    return TOOLS;
                }
            }
        }
        return TOOLS;
    });

    const [isEditMode, setIsEditMode] = useState(false);
    const [originalTools, setOriginalTools] = useState<ToolDef[]>([]);

    const startEditing = () => {
        setOriginalTools(tools);
        setIsEditMode(true);
    };

    const saveEditing = () => {
        setIsEditMode(false);
        localStorage.setItem('utility-hub-tools-order', JSON.stringify(tools.map(t => t.id)));
    };

    const cancelEditing = () => {
        setIsEditMode(false);
        setTools(originalTools);
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    const filteredTools = useMemo(() => {
        if (!searchQuery.trim()) return tools;
        const q = searchQuery.toLowerCase();
        return tools.filter(t =>
            t.title.toLowerCase().includes(q) ||
            t.subtitle.toLowerCase().includes(q) ||
            t.tag.toLowerCase().includes(q)
        );
    }, [searchQuery, tools]);

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setTools((prevTools) => {
                const oldIndex = prevTools.findIndex((t) => t.id === active.id);
                const newIndex = prevTools.findIndex((t) => t.id === over.id);
                return arrayMove(prevTools, oldIndex, newIndex);
            });
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Utility Hub"
                subtitle="Precision tools for daily operations."
                actions={
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Search tools…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-slate-900 border border-slate-700/80 text-white pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500/40 transition-all w-64 placeholder:text-slate-600"
                            />
                        </div>
                        {isEditMode ? (
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={cancelEditing}
                                    className="px-4 py-2.5 border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5 shrink-0"
                                >
                                    <Icons.X className="w-4 h-4" /> Cancel
                                </button>
                                <button
                                    onClick={saveEditing}
                                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-1.5 shrink-0"
                                >
                                    <Icons.Check className="w-4 h-4" /> Save Layout
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={startEditing}
                                className="px-4 py-2.5 border border-fuchsia-500/30 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-fuchsia-400 hover:text-fuchsia-300 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5 shrink-0"
                            >
                                <Icons.Edit className="w-4 h-4" /> Edit Layout
                            </button>
                        )}
                    </div>
                }
            />

            {filteredTools.length > 0 ? (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={filteredTools.map(t => t.id)} strategy={rectSortingStrategy}>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                            {filteredTools.map((tool, i) => (
                                <SortableToolCard
                                    key={tool.id}
                                    tool={tool}
                                    index={i}
                                    isEditMode={isEditMode}
                                    onClick={() => setActiveModal(tool.id)}
                                />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
            ) : (
                <div className="flex flex-col items-center justify-center py-32 border border-dashed border-slate-800 rounded-2xl text-slate-600">
                    <Icons.Search className="w-10 h-10 mb-3 opacity-20" />
                    <p className="font-semibold text-sm">No tools found for "{searchQuery}"</p>
                </div>
            )}

            {/* --- Modals --- */}
            <Modal isOpen={activeModal === 'split-billing'} onClose={() => setActiveModal(null)} title="Split Billing Adjuster">
                <SplitBillingCalculator />
            </Modal>

            <Modal isOpen={activeModal === 'motor-price'} onClose={() => setActiveModal(null)} title="Motor Price Calculator">
                <MotorPriceCalculator />
            </Modal>

            <Modal isOpen={activeModal === 'shaft-speed'} onClose={() => setActiveModal(null)} title="Shaft Speed Tool">
                <ShaftSpeedCalculator />
            </Modal>

            {activeModal === 'label-print' && (
                <LabelPrintStudio onClose={() => setActiveModal(null)} />
            )}

            <TimesheetRegister
                isOpen={activeModal === 'timesheet'}
                onClose={() => setActiveModal(null)}
            />

            <FourWeekTimesheet
                isOpen={activeModal === 'biweekly-timesheet'}
                onClose={() => setActiveModal(null)}
            />

            <Modal isOpen={activeModal === 'unit-converter'} onClose={() => setActiveModal(null)} title="Unit Converter">
                <UnitConverter />
            </Modal>

            <Modal isOpen={activeModal === 'gst'} onClose={() => setActiveModal(null)} title="GST Calculator">
                <GstCalculator />
            </Modal>
        </div>
    );
};
