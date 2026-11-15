'use client';

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';

// Lazy load modal tool components to keep UtilityHub initial chunk lightweight
const SplitBillingCalculator = React.lazy(() => import('./SplitBillingCalculator').then(m => ({ default: m.SplitBillingCalculator })));
const MotorPriceCalculator = React.lazy(() => import('./MotorPriceCalculator').then(m => ({ default: m.MotorPriceCalculator })));
const ShaftSpeedCalculator = React.lazy(() => import('./ShaftSpeedCalculator').then(m => ({ default: m.ShaftSpeedCalculator })));
const UnitConverter = React.lazy(() => import('./UnitConverter').then(m => ({ default: m.UnitConverter })));
const GstCalculator = React.lazy(() => import('./GstCalculator').then(m => ({ default: m.GstCalculator })));
const FourWeekTimesheet = React.lazy(() => import('./FourWeekTimesheet').then(m => ({ default: m.FourWeekTimesheet })));

const ToolModalFallback: React.FC = () => (
    <div className="py-16 flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-300 dark:border-dark-border border-t-slate-900 dark:border-t-white rounded-full animate-spin" />
        <span className="text-slate-400 dark:text-dark-muted text-xs font-bold uppercase tracking-wider mt-3">
            Loading tool...
        </span>
    </div>
);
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
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Finance',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'motor-price',
        title: 'Motor Pricing',
        subtitle: 'Cost & Margin Calculator',
        icon: 'Wallet',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Finance',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'shaft-speed',
        title: 'Shaft Speed',
        subtitle: 'RPM Transmission Tool',
        icon: 'Zap',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Engineering',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'label-print',
        title: 'Unified Sticker Studio',
        subtitle: 'Part & Outer Box Labels',
        icon: 'Printer',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Operations',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'price-list',
        title: 'Price List & Calculator',
        subtitle: 'Item Costs, GST & Margin Breakdown',
        icon: 'List',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Inventory',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'biweekly-timesheet',
        title: 'Bi-Weekly Timesheet',
        subtitle: '2-Weeks Per Page Print',
        icon: 'Calendar',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'HR',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'unit-converter',
        title: 'Unit Converter',
        subtitle: 'Power, Torque & Length',
        icon: 'Tools',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Engineering',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
    {
        id: 'gst',
        title: 'GST Calculator',
        subtitle: 'Tax Breakup Tool',
        icon: 'FileText',
        gradient: 'from-slate-800 to-slate-900',
        glow: 'hover:shadow-slate-900/5',
        tag: 'Finance',
        tagColor: 'bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted',
    },
];

// --- Drag Grip Icon ---
const DragGripIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 opacity-60">
        <circle cx="9" cy="5" r="1.5" fill="currentColor"></circle>
        <circle cx="9" cy="12" r="1.5" fill="currentColor"></circle>
        <circle cx="9" cy="19" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="5" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="12" r="1.5" fill="currentColor"></circle>
        <circle cx="15" cy="19" r="1.5" fill="currentColor"></circle>
    </svg>
);

// --- Sortable Tool Card ---
const SortableToolCard: React.FC<{
    tool: ToolDef;
    onClick: () => void;
    index: number;
    isEditMode: boolean;
    isEnabled: boolean;
    onToggleEnable?: () => void;
}> = ({ tool, onClick, index, isEditMode, isEnabled, onToggleEnable }) => {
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
        opacity: isDragging ? 0.6 : isEnabled ? 1 : 0.45,
    };

    const Icon = Icons[tool.icon];
    const CardComponent = isEditMode ? motion.div : motion.button;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="w-full touch-none"
        >
            <CardComponent
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.06 }}
                {...(!isEditMode && isEnabled ? {
                    whileHover: { y: -4 },
                    whileTap: { scale: 0.97 },
                    onClick: onClick
                } : {})}
                className={`group relative w-full text-left transition-colors duration-200 flex flex-col justify-between min-h-[10rem] h-auto overflow-hidden ${
                    isEditMode 
                        ? 'bg-white dark:bg-dark-card rounded-3xl p-6 border-2 border-dashed border-slate-200 dark:border-dark-border hover:border-slate-300' 
                        : isEnabled
                            ? `bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_24px_rgba(0,0,0,0.08)] border border-slate-100 dark:border-dark-card hover:border-slate-200`
                            : 'bg-slate-50 dark:bg-dark-bg rounded-3xl p-6 border border-slate-100 dark:border-dark-card cursor-not-allowed'
                }`}
            >
                {/* Top Row: Category Tag on Left, Actions/Toggle on Right */}
                <div className="flex justify-between items-center w-full">
                    <span className={`text-[14px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted ${!isEnabled && 'opacity-50'}`}>
                        {tool.tag}
                    </span>

                    {isEditMode ? (
                        <div className="flex items-center gap-2 -mr-2">
                             <button
                                 type="button"
                                 onClick={(e) => {
                                     e.stopPropagation();
                                     onToggleEnable?.();
                                 }}
                                 className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                     isEnabled ? 'bg-slate-900 shadow-md shadow-slate-900/10' : 'bg-slate-300'
                                 }`}
                             >
                                 <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white dark:bg-dark-card shadow ring-0 transition duration-200 ease-in-out ${isEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                             </button>
                             <div 
                                 {...attributes} 
                                 {...listeners} 
                                 className="w-8 h-8 rounded-full bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing hover:bg-slate-200 transition-all"
                                 title="Drag to reorder"
                             >
                                 <DragGripIcon />
                             </div>
                        </div>
                    ) : (
                        <div>
                             {!isEnabled ? (
                                <span className="text-[9px] font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider bg-slate-100 dark:bg-dark-hover px-2 py-0.5 rounded border border-slate-200 dark:border-dark-border shrink-0">
                                    Inactive
                                </span>
                             ) : (
                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card text-[10px] font-bold text-slate-500 dark:text-dark-muted group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-800 transition-all duration-300">
                                    <Icons.ArrowUpRight className="w-3 h-3" /> Open
                                </div>
                             )}
                        </div>
                    )}
                </div>

                {/* Bottom Row: Title & Subtitle on Left, App Icon Container on Right */}
                <div className="flex justify-between items-end w-full mt-auto">
                    <div className="flex-1 pr-4">
                        <h3 className={`text-[22px] font-bold text-slate-900 dark:text-dark-text tracking-tight leading-[1.2] line-clamp-2 ${!isEnabled && 'opacity-60'}`}>
                            {tool.title}
                        </h3>
                        <p className={`text-[12px] font-medium text-slate-400 mt-1.5 line-clamp-1 ${!isEnabled && 'opacity-60'}`}>
                            {tool.subtitle}
                        </p>
                    </div>

                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${tool.gradient} flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.05)] shrink-0 ${!isEnabled && 'grayscale opacity-70'}`}>
                        <Icon className="w-5 h-5 text-white" />
                    </div>
                </div>

                {/* Shimmer line at top on hover */}
                {!isEditMode && isEnabled && (
                    <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r ${tool.gradient} opacity-0 group-hover:opacity-60 transition-opacity duration-300`} />
                )}
            </CardComponent>
        </div>
    );
};

// --- Modal Wrapper ---
const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode; maxWidth?: string }> = ({ isOpen, onClose, title, children, maxWidth = "max-w-5xl" }) => (
    <AnimatePresence>
        {isOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                    onClick={onClose}
                />
                <motion.div
                    initial={{ opacity: 0, scale: 0.97, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 16 }}
                    transition={{ duration: 0.2 }}
                    className={`relative bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl shadow-2xl ${maxWidth} w-full max-h-[90vh] overflow-hidden flex flex-col`}
                >
                    <div className="flex items-center justify-between px-7 py-5 border-b border-slate-200 dark:border-dark-border">
                        <h2 className="text-base font-bold text-slate-900 dark:text-dark-text tracking-wide">{title}</h2>
                        <button
                            onClick={onClose}
                            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-500 dark:text-dark-muted hover:text-slate-900 transition-all"
                        >
                            <Icons.X className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="p-7 overflow-y-auto custom-scrollbar">
                        <React.Suspense fallback={<ToolModalFallback />}>
                            {children}
                        </React.Suspense>
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>
);

// --- Main Page ---
export const UtilityHub: React.FC = () => {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [activeModal, setActiveModal] = useState<string | null>(null);

    const [tools, setTools] = useState<ToolDef[]>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('utility-hub-tools-order');
            if (saved) {
                try {
                    const orderedIds = JSON.parse(saved) as string[];
                    const toolsMap = new Map(TOOLS.map(t => [t.id, t]));
                    const result: ToolDef[] = [];
                    for (const id of orderedIds) {
                        const tool = toolsMap.get(id);
                        if (tool) {
                            result.push(tool);
                            toolsMap.delete(id);
                        }
                    }
                    for (const remainingTool of toolsMap.values()) {
                        result.push(remainingTool);
                    }
                    return result;
                } catch {
                    return TOOLS;
                }
            }
        }
        return TOOLS;
    });

    const [disabledToolIds, setDisabledToolIds] = useState<string[]>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('utility-hub-tools-disabled');
            if (saved) {
                try {
                    return JSON.parse(saved) as string[];
                } catch {
                    return [];
                }
            }
        }
        return [];
    });

    const [isEditMode, setIsEditMode] = useState(false);
    const [originalTools, setOriginalTools] = useState<ToolDef[]>([]);
    const [tempDisabledIds, setTempDisabledIds] = useState<string[]>([]);

    const startEditing = () => {
        setOriginalTools(tools);
        setTempDisabledIds(disabledToolIds);
        setIsEditMode(true);
    };

    const saveEditing = () => {
        setIsEditMode(false);
        setDisabledToolIds(tempDisabledIds);
        localStorage.setItem('utility-hub-tools-order', JSON.stringify(tools.map(t => t.id)));
        localStorage.setItem('utility-hub-tools-disabled', JSON.stringify(tempDisabledIds));
    };

    const cancelEditing = () => {
        setIsEditMode(false);
        setTools(originalTools);
        setTempDisabledIds([]);
        if (typeof window !== 'undefined') {
            localStorage.setItem('utility-hub-tools-order', JSON.stringify(originalTools.map(t => t.id)));
        }
    };

    const handleToggleEnable = (id: string) => {
        setTempDisabledIds(prev => 
            prev.includes(id) 
                ? prev.filter(x => x !== id) 
                : [...prev, id]
        );
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    const visibleTools = useMemo(() => {
        const baseTools = tools;

        if (!searchQuery.trim()) return baseTools;
        const q = searchQuery.toLowerCase();
        return baseTools.filter(t =>
            t.title.toLowerCase().includes(q) ||
            t.subtitle.toLowerCase().includes(q) ||
            t.tag.toLowerCase().includes(q)
        );
    }, [searchQuery, tools]);

    const visibleToolIds = useMemo(() => visibleTools.map(t => t.id), [visibleTools]);

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setTools((prevTools) => {
                const oldIndex = prevTools.findIndex((t) => t.id === active.id);
                const newIndex = prevTools.findIndex((t) => t.id === over.id);
                const newTools = arrayMove(prevTools, oldIndex, newIndex);
                if (typeof window !== 'undefined') {
                    localStorage.setItem('utility-hub-tools-order', JSON.stringify(newTools.map(t => t.id)));
                }
                return newTools;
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
                        <div className="relative shadow-[0_4px_24px_rgba(0,0,0,0.02)] rounded-2xl">
                            <Icons.Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Search tools…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card text-slate-900 dark:text-dark-text pl-11 pr-4 py-3 rounded-2xl text-[14px] font-bold focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 transition-all w-72 placeholder:text-slate-400"
                            />
                        </div>
                        {isEditMode ? (
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={cancelEditing}
                                    className="px-5 py-3 border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-700 rounded-2xl text-[14px] font-bold transition-all flex items-center gap-2 shrink-0 shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
                                >
                                    <Icons.X className="w-4 h-4 text-red-500" /> Cancel
                                </button>
                                <button
                                    onClick={saveEditing}
                                    className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-[14px] font-bold shadow-sm transition-all flex items-center gap-2 shrink-0"
                                >
                                    <Icons.Check className="w-4 h-4" /> Save Layout
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={startEditing}
                                className="px-5 py-3 border border-slate-100 dark:border-dark-card bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-700 hover:text-slate-900 rounded-2xl text-[14px] font-bold transition-all flex items-center gap-2 shrink-0 shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
                            >
                                <Icons.Edit className="w-4 h-4" /> Edit Layout
                            </button>
                        )}
                    </div>
                }
            />

            {visibleTools.length > 0 ? (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={visibleToolIds} strategy={rectSortingStrategy}>
                        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
                            {visibleTools.map((tool, i) => (
                                <SortableToolCard
                                    key={tool.id}
                                    tool={tool}
                                    index={i}
                                    isEditMode={isEditMode}
                                    isEnabled={isEditMode ? !tempDisabledIds.includes(tool.id) : !disabledToolIds.includes(tool.id)}
                                    onToggleEnable={() => handleToggleEnable(tool.id)}
                                    onClick={() => tool.id === 'label-print' ? navigate('/sticker-studio') : tool.id === 'price-list' ? navigate('/price-list') : setActiveModal(tool.id)}
                                />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
            ) : (
                <div className="flex flex-col items-center justify-center py-32 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl text-slate-400">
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

            <Modal isOpen={activeModal === 'shaft-speed'} onClose={() => setActiveModal(null)} title="Shaft Speed Tool" maxWidth="max-w-2xl">
                <ShaftSpeedCalculator />
            </Modal>


            {activeModal === 'biweekly-timesheet' && (
                <React.Suspense fallback={null}>
                    <FourWeekTimesheet
                        isOpen={true}
                        onClose={() => setActiveModal(null)}
                    />
                </React.Suspense>
            )}

            <Modal isOpen={activeModal === 'unit-converter'} onClose={() => setActiveModal(null)} title="Unit Converter">
                <UnitConverter />
            </Modal>

            <Modal isOpen={activeModal === 'gst'} onClose={() => setActiveModal(null)} title="GST Calculator">
                <GstCalculator />
            </Modal>
        </div>
    );
};
