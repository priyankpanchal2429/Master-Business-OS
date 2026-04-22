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
    accentColor: 'blue' | 'purple' | 'amber' | 'emerald';
    featured?: boolean;
}

// --- Icons ---
const CalculatorIcon = () => (
    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const MotorIcon = () => (
    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const CalendarIcon = () => (
    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const BoltIcon = () => (
    <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const TOOLS: Tool[] = [
    {
        id: 'label-print',
        title: 'Label Print Studio',
        description: 'Advanced batch product label designer and printing suite.',
        category: 'operational',
        icon: <PrinterIcon />,
        accentColor: 'purple',
        featured: true
    },
    {
        id: 'split-billing',
        title: 'Split Billing Adjuster',
        description: 'Effortlessly split cash and tax invoices for complex orders.',
        category: 'financial',
        icon: <CalculatorIcon />,
        accentColor: 'amber'
    },
    {
        id: 'motor-price',
        title: 'Motor Price Calculator',
        description: 'Calculate landed costs, profit margins, and dynamic sell prices.',
        category: 'financial',
        icon: <MotorIcon />,
        accentColor: 'blue'
    },
    {
        id: 'motor-tech',
        title: 'Motor Technical Suite',
        description: 'Engineering tool for RPM, Torque, and FLA calculations.',
        category: 'technical',
        icon: <BoltIcon />,
        accentColor: 'emerald'
    },
    {
        id: 'timesheet',
        title: 'Timesheet Register',
        description: 'Monthly attendance management and automated report generation.',
        category: 'operational',
        icon: <CalendarIcon />,
        accentColor: 'purple'
    }
];

// --- Sub-Components ---

const ToolCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    const colorMap = {
        blue: 'from-blue-600/20 to-blue-400/5 border-blue-500/20 hover:border-blue-400/40 text-blue-400',
        purple: 'from-purple-600/20 to-purple-400/5 border-purple-500/20 hover:border-purple-400/40 text-purple-400',
        amber: 'from-amber-600/20 to-amber-400/5 border-amber-500/20 hover:border-amber-400/40 text-amber-400',
        emerald: 'from-emerald-600/20 to-emerald-400/5 border-emerald-500/20 hover:border-emerald-400/40 text-emerald-400',
    };

    return (
        <motion.button
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ scale: 1.02, translateY: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className={`group relative overflow-hidden bg-slate-900/40 backdrop-blur-xl border ${colorMap[tool.accentColor].split(' border-')[1].split(' ')[0]} rounded-3xl p-6 text-left transition-all duration-300 shadow-2xl hover:shadow-${tool.accentColor}-500/10`}
        >
            <div className={`absolute inset-0 bg-gradient-to-br ${colorMap[tool.accentColor].split(' ')[0]} ${colorMap[tool.accentColor].split(' ')[1]} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
            
            <div className="relative z-10 space-y-4">
                <div className={`w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center ${colorMap[tool.accentColor].split(' ').pop()} p-2.5 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110 shadow-lg`}>
                    {tool.icon}
                </div>
                <div>
                    <h3 className="text-lg font-bold text-white mb-1 group-hover:text-white/90 transition-colors">{tool.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed line-clamp-2">{tool.description}</p>
                </div>
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-widest ${colorMap[tool.accentColor].split(' ').pop()} opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0`}>
                    <span>Launch Tool</span>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                </div>
            </div>

            {/* Decorative background element */}
            <div className={`absolute -bottom-6 -right-6 w-24 h-24 rounded-full bg-${tool.accentColor}-500/10 blur-2xl group-hover:bg-${tool.accentColor}-500/20 transition-all duration-500`} />
        </motion.button>
    );
};

const FeaturedCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    return (
        <motion.button
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ scale: 1.01 }}
            onClick={onClick}
            className="relative w-full overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 p-[1px] group shadow-2xl"
        >
            <div className="relative h-full w-full bg-[#0f172a] rounded-[2.5rem] p-8 md:p-12 flex flex-col md:flex-row items-center gap-8 text-left">
                {/* Visual side */}
                <div className="relative w-full md:w-1/3 aspect-square max-w-[200px] flex-shrink-0">
                    <div className="absolute inset-0 bg-purple-500/20 blur-[60px] animate-pulse" />
                    <div className="relative h-full w-full rounded-3xl bg-white/5 border border-white/10 backdrop-blur-2xl flex items-center justify-center p-8 text-purple-400 shadow-2xl group-hover:scale-105 transition-transform duration-500">
                        {tool.icon}
                    </div>
                </div>

                {/* Content side */}
                <div className="flex-1 space-y-6">
                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-bold uppercase tracking-widest">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping" />
                            Featured Tool
                        </div>
                        <h2 className="text-4xl md:text-5xl font-black text-white tracking-tighter leading-none">
                            {tool.title}
                        </h2>
                        <p className="text-lg text-slate-400 max-w-xl">
                            {tool.description}
                        </p>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <div className="h-12 px-8 rounded-2xl bg-white text-slate-950 font-bold flex items-center justify-center group-hover:bg-purple-50 transition-colors shadow-lg shadow-white/5">
                            Open Studio
                        </div>
                        <span className="text-slate-500 font-medium text-sm">Professional Grade Utilities</span>
                    </div>
                </div>

                {/* Background Grid Pattern */}
                <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }} />
            </div>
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
                        className="absolute inset-0 bg-black/80 backdrop-blur-md"
                        onClick={onClose}
                    />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="relative bg-[#0f172a] border border-white/10 rounded-[2rem] shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-white/5 bg-white/5">
                            <h2 className="text-2xl font-black text-white tracking-tight">{title}</h2>
                            <button
                                onClick={onClose}
                                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                            >
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-8 overflow-y-auto">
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

    const featuredTool = TOOLS.find(t => t.featured);
    const standardTools = filteredTools.filter(t => !t.featured);

    const categories: { id: Category; label: string }[] = [
        { id: 'all', label: 'All Tools' },
        { id: 'financial', label: 'Financial' },
        { id: 'operational', label: 'Operational' },
        { id: 'technical', label: 'Technical' }
    ];

    return (
        <div className="min-h-screen flex flex-col gap-8 pb-20">
            {/* Header Area */}
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Advanced operational tools & calculators."
                    actions={
                        <div className="flex items-center gap-4">
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-500 group-focus-within:text-white transition-colors">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>
                                <input
                                    type="text"
                                    placeholder="Search utilities..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-2xl py-3 pl-12 pr-6 text-sm text-white focus:outline-none focus:border-white/20 w-64 transition-all"
                                />
                            </div>
                        </div>
                    }
                />
            </div>

            {/* Category Navigation */}
            <div className="flex items-center gap-2 p-1 bg-slate-900/40 backdrop-blur-md border border-white/5 rounded-2xl w-fit self-center no-print">
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeCategory === cat.id ? 'bg-white text-slate-950 shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* Main Content */}
            <AnimatePresence mode="popLayout">
                <motion.div 
                    layout
                    className="space-y-12"
                >
                    {/* Featured Tool (Only if relevant for current filter) */}
                    {featuredTool && (activeCategory === 'all' || activeCategory === featuredTool.category) && !searchQuery && (
                        <FeaturedCard 
                            tool={featuredTool} 
                            onClick={() => setActiveModal(featuredTool.id)} 
                        />
                    )}

                    {/* Standard Tools Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {standardTools.map(tool => (
                            <ToolCard 
                                key={tool.id} 
                                tool={tool} 
                                onClick={() => setActiveModal(tool.id)} 
                            />
                        ))}
                    </div>

                    {filteredTools.length === 0 && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex flex-col items-center justify-center py-20 text-center"
                        >
                            <div className="w-20 h-20 rounded-3xl bg-slate-900 border border-white/5 flex items-center justify-center text-slate-600 mb-4">
                                <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 9.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-white">No tools found</h3>
                            <p className="text-slate-500">Try adjusting your search or category filter.</p>
                        </motion.div>
                    )}
                </motion.div>
            </AnimatePresence>

            {/* Modals & Tool Rendering */}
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

            {/* Background Ambient Glows */}
            <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-600/10 blur-[120px] rounded-full animate-pulse" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-600/10 blur-[120px] rounded-full" />
            </div>
        </div>
    );
};
