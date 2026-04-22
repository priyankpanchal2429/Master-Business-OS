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
interface Tool {
    id: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    gradient: string;
    glowColor: string;
}

// --- Icons ---
const CalculatorIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const MotorIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const CalendarIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const BoltIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const TOOLS: Tool[] = [
    {
        id: 'split-billing',
        title: 'Split Billing',
        description: 'Invoice splitting for cash and tax orders.',
        icon: <CalculatorIcon />,
        gradient: 'from-orange-500 to-amber-500',
        glowColor: 'rgba(245, 158, 11, 0.1)'
    },
    {
        id: 'label-print',
        title: 'Label Studio',
        description: 'Professional batch label designer.',
        icon: <PrinterIcon />,
        gradient: 'from-indigo-500 to-purple-500',
        glowColor: 'rgba(99, 102, 241, 0.1)'
    },
    {
        id: 'motor-price',
        title: 'Price Calc',
        description: 'Landed cost and margin analysis.',
        icon: <MotorIcon />,
        gradient: 'from-blue-500 to-cyan-500',
        glowColor: 'rgba(59, 130, 246, 0.1)'
    },
    {
        id: 'motor-tech',
        title: 'Technical Calc',
        description: 'RPM, Torque & FLA engineering tools.',
        icon: <BoltIcon />,
        gradient: 'from-emerald-500 to-teal-500',
        glowColor: 'rgba(16, 185, 129, 0.1)'
    },
    {
        id: 'timesheet',
        title: 'Timesheet',
        description: 'Monthly attendance and payroll reports.',
        icon: <CalendarIcon />,
        gradient: 'from-fuchsia-500 to-pink-500',
        glowColor: 'rgba(217, 70, 239, 0.1)'
    }
];

// --- Sub-Components ---

const ToolCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    return (
        <motion.button
            whileHover={{ y: -2, scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={onClick}
            className="group relative flex items-center gap-4 p-4 bg-slate-900/40 backdrop-blur-xl border border-white/5 hover:border-white/20 rounded-2xl text-left transition-all duration-300 overflow-hidden shadow-lg"
        >
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tool.gradient} flex items-center justify-center text-white flex-shrink-0 shadow-lg shadow-black/20 group-hover:scale-105 transition-transform duration-300`}>
                {tool.icon}
            </div>

            <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white tracking-tight truncate group-hover:text-blue-400 transition-colors">
                    {tool.title}
                </h3>
                <p className="text-[11px] text-slate-500 leading-tight truncate group-hover:text-slate-300 transition-colors">
                    {tool.description}
                </p>
            </div>

            <div className="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center text-slate-600 group-hover:bg-white group-hover:text-slate-900 transition-all duration-300 opacity-0 group-hover:opacity-100">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
            </div>

            {/* Subtle Gradient Glow */}
            <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none"
                style={{ backgroundColor: tool.glowColor.replace('0.1', '0.3') }}
            />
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
                        className="relative bg-slate-900 border border-white/10 rounded-[2rem] shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                    >
                        <div className="flex items-center justify-between p-6 border-b border-white/5">
                            <h2 className="text-xl font-bold text-white tracking-tight">{title}</h2>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-8 overflow-y-auto custom-scrollbar">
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
        <div className="min-h-screen bg-[#05070a] flex flex-col pb-20">
            <PageHeader
                title="Utilities"
                subtitle="High-density operational tools."
                actions={
                    <div className="relative group">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Search..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-xl py-2 pl-10 pr-4 text-xs text-white focus:outline-none focus:border-blue-500/50 w-64 transition-all shadow-lg"
                        />
                    </div>
                }
            />

            <div className="px-6 py-6 flex flex-col gap-6 max-w-[1400px] mx-auto w-full relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {filteredTools.map(tool => (
                        <ToolCard 
                            key={tool.id} 
                            tool={tool} 
                            onClick={() => setActiveModal(tool.id)} 
                        />
                    ))}
                </div>

                {filteredTools.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 text-center opacity-50">
                        <h3 className="text-white font-bold">No results</h3>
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
