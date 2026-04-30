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
interface Tool {
    id: string;
    title: string;
    description: string;
    icon: keyof typeof Icons;
    accentColor: string;
}

const TOOLS: Tool[] = [
    {
        id: 'split-billing',
        title: 'Split Billing',
        description: 'Multi-channel invoice management.',
        icon: 'Payroll',
        accentColor: 'text-blue-400'
    },
    {
        id: 'label-print',
        title: 'Label Studio',
        description: 'Batch designer and logistics print.',
        icon: 'List',
        accentColor: 'text-purple-400'
    },
    {
        id: 'motor-price',
        title: 'Price Calc',
        description: 'Dynamic cost and margin analysis.',
        icon: 'Inventory',
        accentColor: 'text-emerald-400'
    },
    {
        id: 'shaft-speed',
        title: 'Shaft Speed',
        description: 'Calculate final RPM through transmission stages.',
        icon: 'Tools',
        accentColor: 'text-amber-400'
    },
    {
        id: 'timesheet',
        title: 'Timesheet',
        description: 'Payroll and attendance register.',
        icon: 'Users',
        accentColor: 'text-pink-400'
    }
];

// --- Sub-Components ---

const ToolCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    const Icon = Icons[tool.icon];
    
    return (
        <motion.button
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className="group relative flex flex-col p-8 bg-slate-900 border border-slate-800 rounded-[2rem] text-left transition-all duration-300 hover:bg-slate-800 hover:border-slate-700 hover:shadow-2xl overflow-hidden"
        >
            <div className={`w-16 h-16 rounded-2xl bg-slate-950 flex items-center justify-center ${tool.accentColor} border border-slate-800 mb-6 group-hover:scale-110 transition-all duration-300 relative z-10`}>
                <Icon className="w-8 h-8" />
            </div>

            <div className="flex-1 min-w-0 relative z-10">
                <h3 className="text-xl font-bold text-white mb-2 tracking-tight">
                    {tool.title}
                </h3>
                <p className="text-sm font-medium text-slate-400 leading-relaxed">
                    {tool.description}
                </p>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-slate-800/50 pt-5 relative z-10">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest group-hover:text-slate-300 transition-colors">
                    Launch Utility
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center group-hover:bg-blue-600 group-hover:border-blue-500 transition-colors">
                    <Icons.ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                </div>
            </div>
            
            {/* Subtle background glow effect on hover */}
            <div className={`absolute -bottom-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-0 group-hover:opacity-[0.07] transition-opacity duration-500 bg-current z-0 ${tool.accentColor}`} />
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

    const filteredTools = useMemo(() => {
        return TOOLS.filter(tool => {
            const matchesSearch = tool.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                 tool.description.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesSearch;
        });
    }, [searchQuery]);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Business Utility Hub"
                subtitle="High-precision operational and financial toolset."
                actions={
                    <div className="relative">
                        <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search tools..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-white pl-10 pr-4 py-2.5 rounded-xl font-bold focus:outline-none focus:border-blue-500 transition-all text-sm w-64 shadow-sm"
                        />
                    </div>
                }
            />

            <div className="relative z-10">
                {filteredTools.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {filteredTools.map(tool => (
                            <ToolCard 
                                key={tool.id} 
                                tool={tool} 
                                onClick={() => setActiveModal(tool.id)} 
                            />
                        ))}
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
