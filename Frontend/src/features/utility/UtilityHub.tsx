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

// --- Types & Data ---
interface ToolDef {
    id: string;
    title: string;
    description: string;
    icon: keyof typeof Icons;
    accentColor: string;
}

interface CategoryDef {
    id: string;
    title: string;
    icon: keyof typeof Icons;
    color: string;
    bg: string;
    tools: ToolDef[];
}

const TOOL_CATEGORIES: CategoryDef[] = [
    {
        id: 'financial',
        title: 'Financial & Pricing',
        icon: 'DollarSign',
        color: 'text-emerald-400',
        bg: 'bg-emerald-500/10',
        tools: [
            { id: 'split-billing', title: 'Split Billing Adjuster', description: 'Advanced calculation for multi-channel invoice management and tax optimization.', icon: 'FileText', accentColor: 'text-emerald-400' },
            { id: 'motor-price', title: 'Motor Price Calculator', description: 'Dynamic cost and margin analysis for motor retail.', icon: 'Wallet', accentColor: 'text-amber-400' }
        ]
    },
    {
        id: 'engineering',
        title: 'Operations & Engineering',
        icon: 'Settings',
        color: 'text-blue-400',
        bg: 'bg-blue-500/10',
        tools: [
            { id: 'shaft-speed', title: 'Shaft Speed Calculator', description: 'Calculate final RPM through multi-stage power transmission setups.', icon: 'Zap', accentColor: 'text-blue-400' },
            { id: 'label-print', title: 'Label Print Studio', description: 'Batch designer and printer for logistics and product tagging.', icon: 'Printer', accentColor: 'text-purple-400' }
        ]
    },
    {
        id: 'hr',
        title: 'Human Resources',
        icon: 'Users',
        color: 'text-pink-400',
        bg: 'bg-pink-500/10',
        tools: [
            { id: 'timesheet', title: 'Attendance Register', description: 'Generate and print monthly timesheets for bulk employee records.', icon: 'Calendar', accentColor: 'text-pink-400' }
        ]
    }
];

// --- Sub-Components ---

const ToolCompactCard: React.FC<{ tool: ToolDef; onClick: () => void }> = ({ tool, onClick }) => {
    const Icon = Icons[tool.icon];
    
    return (
        <motion.button
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            onClick={onClick}
            className="group relative flex flex-col items-center justify-center p-4 bg-slate-900 border border-slate-800 rounded-3xl text-center transition-all duration-300 hover:bg-slate-800 hover:border-slate-700 shadow-sm overflow-hidden aspect-square"
        >
            <div className={`w-12 h-12 rounded-xl bg-slate-950 flex items-center justify-center ${tool.accentColor} border border-slate-800/80 mb-3 group-hover:scale-110 transition-all duration-300 relative z-10 shrink-0`}>
                <Icon className="w-5 h-5" />
            </div>

            <h3 className="text-xs font-bold text-slate-300 group-hover:text-white transition-colors tracking-wide leading-tight px-1 relative z-10">
                {tool.title}
            </h3>

            {/* Subtle glow */}
            <div className={`absolute inset-0 opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300 bg-current z-0 ${tool.accentColor}`} />
        </motion.button>
    );
};

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
    return (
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
                        initial={{ opacity: 0, scale: 0.98, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98, y: 10 }}
                        className="relative bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                    >
                        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/50">
                            <h2 className="text-lg font-black text-white uppercase tracking-widest">{title}</h2>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
                            >
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-8 overflow-y-auto custom-scrollbar bg-slate-950/20">
                            {children}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};

// --- Main Page ---

export const UtilityHub: React.FC = () => {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeModal, setActiveModal] = useState<string | null>(null);

    const filteredCategories = useMemo(() => {
        if (!searchQuery.trim()) return TOOL_CATEGORIES;
        
        return TOOL_CATEGORIES.map(category => {
            const filteredTools = category.tools.filter(tool => 
                tool.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                tool.description.toLowerCase().includes(searchQuery.toLowerCase())
            );
            return { ...category, tools: filteredTools };
        }).filter(category => category.tools.length > 0);
    }, [searchQuery]);

    return (
        <div className="flex flex-col gap-10">
            <PageHeader
                title="Business Utility Hub"
                subtitle="High-precision operational and financial toolset."
                actions={
                    <div className="relative">
                        <Icons.Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search tools..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl font-medium focus:outline-none focus:border-blue-500 transition-all text-sm w-72 shadow-sm"
                        />
                    </div>
                }
            />

            <div className="relative z-10">
                {filteredCategories.length > 0 ? (
                    <div className="flex flex-col gap-10">
                        {filteredCategories.map(category => {
                            const CategoryIcon = Icons[category.icon];
                            return (
                                <div key={category.id} className="flex flex-col bg-slate-900/30 p-6 rounded-[2rem] border border-slate-800/50">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${category.bg} ${category.color} shadow-inner`}>
                                            <CategoryIcon className="w-5 h-5" />
                                        </div>
                                        <h2 className="text-xl font-bold text-white tracking-wide">{category.title}</h2>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                                        {category.tools.map(tool => (
                                            <ToolCompactCard 
                                                key={tool.id} 
                                                tool={tool} 
                                                onClick={() => setActiveModal(tool.id)} 
                                            />
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 bg-slate-900/50 border border-dashed border-slate-800 rounded-[2.5rem] text-slate-600">
                        <Icons.Search className="w-12 h-12 mb-4 opacity-20" />
                        <h3 className="font-bold text-lg">No matching utilities</h3>
                        <p className="text-sm">Try searching for a different tool.</p>
                    </div>
                )}
            </div>

            {/* Modals & Tools */}
            <Modal
                isOpen={activeModal === 'split-billing'}
                onClose={() => setActiveModal(null)}
                title="Split Billing Adjuster"
            >
                <SplitBillingCalculator />
            </Modal>

            {activeModal === 'label-print' && (
                <LabelPrintStudio onClose={() => setActiveModal(null)} />
            )}

            <Modal
                isOpen={activeModal === 'motor-price'}
                onClose={() => setActiveModal(null)}
                title="Motor Price Calculator"
            >
                <MotorPriceCalculator />
            </Modal>

            <Modal
                isOpen={activeModal === 'shaft-speed'}
                onClose={() => setActiveModal(null)}
                title="Shaft Speed Tool"
            >
                <ShaftSpeedCalculator />
            </Modal>

            <TimesheetRegister
                isOpen={activeModal === 'timesheet'}
                onClose={() => setActiveModal(null)}
            />
        </div>
    );
};
