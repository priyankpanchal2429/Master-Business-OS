'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageHeader } from '../../components/ui/PageHeader';
import { SplitBillingCalculator } from './SplitBillingCalculator';
import { LabelPrintStudio } from './LabelPrintStudio';
import { MotorPriceCalculator } from './MotorPriceCalculator';
import { MotorTechnicalCalculator } from './MotorTechnicalCalculator';
import { TimesheetRegister } from './TimesheetRegister';

// --- Types & Data ---
type Category = 'financial' | 'operational' | 'technical' | 'all';

interface Tool {
    id: string;
    title: string;
    description: string;
    category: Category;
    icon: React.ReactNode;
    gradient: string;
    glowColor: string;
}

// --- Icons ---
const CalculatorIcon = () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const MotorIcon = () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const CalendarIcon = () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const BoltIcon = () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const TOOLS: Tool[] = [
    {
        id: 'split-billing',
        title: 'Split Billing Adjuster',
        description: 'Effortlessly split cash and tax invoices for complex orders with high precision.',
        category: 'financial',
        icon: <CalculatorIcon />,
        gradient: 'from-orange-500 to-amber-500',
        glowColor: 'rgba(245, 158, 11, 0.2)'
    },
    {
        id: 'label-print',
        title: 'Label Print Studio',
        description: 'Professional batch product label designer and high-fidelity printing suite.',
        category: 'operational',
        icon: <PrinterIcon />,
        gradient: 'from-indigo-500 to-purple-500',
        glowColor: 'rgba(99, 102, 241, 0.2)'
    },
    {
        id: 'motor-price',
        title: 'Motor Price Calculator',
        description: 'Calculate landed costs, margins, and dynamic pricing for industrial inventory.',
        category: 'financial',
        icon: <MotorIcon />,
        gradient: 'from-blue-500 to-cyan-500',
        glowColor: 'rgba(59, 130, 246, 0.2)'
    },
    {
        id: 'motor-tech',
        title: 'Motor Technical Suite',
        description: 'Engineering utility for advanced RPM, Torque, and Full Load Amps calculations.',
        category: 'technical',
        icon: <BoltIcon />,
        gradient: 'from-emerald-500 to-teal-500',
        glowColor: 'rgba(16, 185, 129, 0.2)'
    },
    {
        id: 'timesheet',
        title: 'Timesheet Register',
        description: 'Monthly attendance management and automated report generation for payroll systems.',
        category: 'operational',
        icon: <CalendarIcon />,
        gradient: 'from-fuchsia-500 to-pink-500',
        glowColor: 'rgba(217, 70, 239, 0.2)'
    }
];

// --- Sub-Components ---

const ToolCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    return (
        <motion.button
            whileHover={{ y: -5, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className="group relative flex flex-col p-8 bg-slate-900/40 backdrop-blur-xl border border-white/10 rounded-[2rem] text-left transition-all duration-300 overflow-hidden shadow-2xl"
        >
            {/* Ambient Glow */}
            <div 
                className="absolute -top-20 -right-20 w-40 h-40 rounded-full blur-[80px] transition-opacity duration-500 opacity-20 group-hover:opacity-40"
                style={{ backgroundColor: tool.glowColor.replace('0.2', '0.6') }}
            />

            <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${tool.gradient} flex items-center justify-center text-white mb-6 shadow-lg shadow-black/20 group-hover:scale-110 transition-transform duration-500`}>
                {tool.icon}
            </div>

            <h3 className="text-xl font-bold text-white mb-3 tracking-tight group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-white/60 transition-all">
                {tool.title}
            </h3>
            
            <p className="text-sm text-slate-400 leading-relaxed mb-8 flex-1 group-hover:text-slate-300 transition-colors">
                {tool.description}
            </p>

            <div className="flex items-center justify-between pt-6 border-t border-white/5">
                <span className="text-xs font-black uppercase tracking-[0.2em] text-slate-500 group-hover:text-white transition-colors">
                    Launch Studio
                </span>
                <div className={`w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white group-hover:bg-white group-hover:text-slate-900 transition-all duration-300`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </div>
            </div>

            {/* Subtle Inner Glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        </motion.button>
    );
};

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl" 
                        onClick={onClose} 
                    />
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative bg-slate-900 border border-white/10 rounded-[2.5rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                    >
                        <div className="flex items-center justify-between p-8 border-b border-white/5">
                            <h2 className="text-3xl font-black text-white tracking-tighter">{title}</h2>
                            <button
                                onClick={onClose}
                                className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-all group"
                            >
                                <svg className="w-6 h-6 transition-transform group-hover:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-10 overflow-y-auto custom-scrollbar">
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
    const [activeCategory, setActiveCategory] = useState<Category>('all');
    const [activeModal, setActiveModal] = useState<string | null>(null);

    const filteredTools = useMemo(() => {
        return TOOLS.filter(tool => {
            const matchesSearch = tool.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                 tool.description.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = activeCategory === 'all' || tool.category === activeCategory;
            return matchesSearch && matchesCategory;
        });
    }, [searchQuery, activeCategory]);

    const categories: { id: Category; label: string }[] = [
        { id: 'all', label: 'All Services' },
        { id: 'financial', label: 'Financial' },
        { id: 'operational', label: 'Operational' },
        { id: 'technical', label: 'Technical' }
    ];

    return (
        <div className="min-h-screen bg-[#05070a] text-slate-400 flex flex-col pb-20">
            {/* Ambient Background Elements */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/5 blur-[120px] rounded-full" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/5 blur-[120px] rounded-full" />
            </div>

            <PageHeader
                title="Utility Services"
                subtitle="High-performance operational command center."
                actions={
                    <div className="relative group">
                        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-500 group-focus-within:text-blue-400 transition-colors">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <input
                            type="text"
                            placeholder="Search utilities..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-900/50 backdrop-blur-xl border border-white/10 rounded-2xl py-3 pl-12 pr-6 text-sm text-white focus:outline-none focus:border-blue-500/50 w-72 transition-all shadow-xl"
                        />
                    </div>
                }
            />

            <div className="px-8 py-10 flex flex-col gap-10 max-w-[1600px] mx-auto w-full relative z-10">
                {/* Modern Tab Navigation */}
                <div className="flex items-center gap-2 p-1.5 bg-slate-900/40 backdrop-blur-xl border border-white/5 rounded-2xl w-fit self-center">
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                            className={`px-8 py-2.5 rounded-xl text-sm font-bold tracking-tight transition-all duration-300 ${
                                activeCategory === cat.id 
                                ? 'bg-white text-slate-950 shadow-xl shadow-white/5' 
                                : 'text-slate-500 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Main Grid */}
                <AnimatePresence mode="popLayout">
                    {filteredTools.length > 0 ? (
                        <motion.div 
                            layout
                            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8"
                        >
                            {filteredTools.map(tool => (
                                <ToolCard 
                                    key={tool.id} 
                                    tool={tool} 
                                    onClick={() => setActiveModal(tool.id)} 
                                />
                            ))}
                        </motion.div>
                    ) : (
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex flex-col items-center justify-center py-40 bg-slate-900/20 backdrop-blur-sm border border-dashed border-white/10 rounded-[3rem]"
                        >
                            <div className="w-24 h-24 rounded-[2rem] bg-slate-900 flex items-center justify-center text-slate-700 mb-6 shadow-2xl border border-white/5">
                                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <h3 className="text-2xl font-black text-white tracking-tight">No tools match your criteria</h3>
                            <p className="text-slate-500 mt-2">Try a different search term or category filter.</p>
                        </motion.div>
                    )}
                </AnimatePresence>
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
                isOpen={activeModal === 'motor-tech'}
                onClose={() => setActiveModal(null)}
                title="Motor Technical Suite"
            >
                <MotorTechnicalCalculator />
            </Modal>

            <TimesheetRegister
                isOpen={activeModal === 'timesheet'}
                onClose={() => setActiveModal(null)}
            />
        </div>
    );
};
