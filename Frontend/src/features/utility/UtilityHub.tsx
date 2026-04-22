'use client';

import React, { useState, useMemo } from 'react';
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
    colorCode: string;
}

// --- Icons ---
const CalculatorIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const MotorIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const CalendarIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const BoltIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const TOOLS: Tool[] = [
    {
        id: 'split-billing',
        title: 'Split Billing Adjuster',
        description: 'Effortlessly split cash and tax invoices for complex orders with precision.',
        category: 'financial',
        icon: <CalculatorIcon />,
        colorCode: 'amber'
    },
    {
        id: 'label-print',
        title: 'Label Print Studio',
        description: 'Professional batch product label designer and printing suite for logistics.',
        category: 'operational',
        icon: <PrinterIcon />,
        colorCode: 'indigo'
    },
    {
        id: 'motor-price',
        title: 'Motor Price Calculator',
        description: 'Calculate landed costs, profit margins, and dynamic sell prices for inventory.',
        category: 'financial',
        icon: <MotorIcon />,
        colorCode: 'blue'
    },
    {
        id: 'motor-tech',
        title: 'Motor Technical Suite',
        description: 'Engineering utility for RPM, Torque, and Full Load Amps calculations.',
        category: 'technical',
        icon: <BoltIcon />,
        colorCode: 'emerald'
    },
    {
        id: 'timesheet',
        title: 'Timesheet Register',
        description: 'Monthly attendance management and automated report generation for payroll.',
        category: 'operational',
        icon: <CalendarIcon />,
        colorCode: 'purple'
    }
];

// --- Sub-Components ---

const ToolCard: React.FC<{ tool: Tool; onClick: () => void }> = ({ tool, onClick }) => {
    const colorStyles: Record<string, string> = {
        amber: 'border-amber-500/20 text-amber-500 bg-amber-500/5',
        indigo: 'border-indigo-500/20 text-indigo-500 bg-indigo-500/5',
        blue: 'border-blue-500/20 text-blue-500 bg-blue-500/5',
        emerald: 'border-emerald-500/20 text-emerald-500 bg-emerald-500/5',
        purple: 'border-purple-500/20 text-purple-500 bg-purple-500/5',
    };

    return (
        <button
            onClick={onClick}
            className="flex flex-col items-start p-6 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl text-left transition-colors group"
        >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-4 ${colorStyles[tool.colorCode] || 'border-slate-700 text-slate-400 bg-slate-800'}`}>
                {tool.icon}
            </div>
            <h3 className="text-base font-semibold text-slate-100 mb-2">{tool.title}</h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-6 flex-1">
                {tool.description}
            </p>
            <div className="w-full pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-white transition-colors">
                <span>Access Tool</span>
                <svg className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
            </div>
        </button>
    );
};

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900">
                    <h2 className="text-lg font-bold text-white tracking-tight">{title}</h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="p-8 overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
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
        <div className="min-h-screen bg-slate-950 text-slate-400 flex flex-col">
            <PageHeader
                title="Utility Services"
                subtitle="Centralized operational toolkit for business management."
                actions={
                    <div className="relative">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Find a tool..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-900 border border-slate-800 rounded-lg py-2 pl-10 pr-4 text-sm text-slate-100 focus:outline-none focus:border-slate-700 w-64 transition-colors"
                        />
                    </div>
                }
            />

            <div className="px-6 py-8 flex flex-col gap-8 max-w-[1600px] mx-auto w-full">
                {/* Category Filter */}
                <div className="flex border-b border-slate-800">
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                            className={`px-6 py-3 text-sm font-medium transition-colors relative ${
                                activeCategory === cat.id 
                                ? 'text-white border-b-2 border-blue-500' 
                                : 'text-slate-500 hover:text-slate-300'
                            }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Tools Grid */}
                {filteredTools.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredTools.map(tool => (
                            <ToolCard 
                                key={tool.id} 
                                tool={tool} 
                                onClick={() => setActiveModal(tool.id)} 
                            />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 border-2 border-dashed border-slate-800 rounded-3xl">
                        <div className="p-4 bg-slate-900 rounded-2xl mb-4">
                            <svg className="w-8 h-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <h3 className="text-white font-semibold">No results found</h3>
                        <p className="text-sm">Try searching for a different keyword or category.</p>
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
