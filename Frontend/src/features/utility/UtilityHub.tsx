import React, { useState } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { SplitBillingCalculator } from './SplitBillingCalculator';
import { LabelPrintStudio } from './LabelPrintStudio';

// Tool Card Component
interface ToolCardProps {
    title: string;
    description: string;
    icon: React.ReactNode;
    onClick: () => void;
    accentColor?: string;
}

const ToolCard: React.FC<ToolCardProps> = ({ title, description, icon, onClick, accentColor = 'blue' }) => {
    const colorClasses: Record<string, { bg: string; hover: string; icon: string }> = {
        blue: { bg: 'bg-blue-500/10', hover: 'hover:border-blue-500/30 hover:shadow-blue-900/20', icon: 'text-blue-400 group-hover:bg-blue-500/20' },
        purple: { bg: 'bg-purple-500/10', hover: 'hover:border-purple-500/30 hover:shadow-purple-900/20', icon: 'text-purple-400 group-hover:bg-purple-500/20' },
        amber: { bg: 'bg-amber-500/10', hover: 'hover:border-amber-500/30 hover:shadow-amber-900/20', icon: 'text-amber-400 group-hover:bg-amber-500/20' },
    };
    const colors = colorClasses[accentColor] || colorClasses.blue;

    return (
        <button
            onClick={onClick}
            className={`bg-[#1e293b]/60 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-left transition-all duration-300 ${colors.hover} hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] group`}
        >
            <div className={`w-12 h-12 rounded-xl ${colors.bg} flex items-center justify-center ${colors.icon} mb-4 transition-colors`}>
                {icon}
            </div>
            <h3 className="text-lg font-bold text-white mb-1">{title}</h3>
            <p className="text-sm text-slate-400">{description}</p>
        </button>
    );
};

// Modal Wrapper Component
interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal Content */}
            <div className="relative bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-white/10">
                    <h2 className="text-lg font-bold text-white">{title}</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="p-4">
                    {children}
                </div>
            </div>
        </div>
    );
};

// Icons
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

export const UtilityHub: React.FC = () => {
    const [activeModal, setActiveModal] = useState<string | null>(null);

    return (
        <div className="h-full flex flex-col gap-6 pb-10">
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Tools for manual operations and printing."
                />
            </div>

            {/* Tool Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                <ToolCard
                    title="Split Billing Adjuster"
                    description="Calculate split between Cash and Tax Invoices"
                    icon={<CalculatorIcon />}
                    onClick={() => setActiveModal('split-billing')}
                    accentColor="amber"
                />

                <ToolCard
                    title="Label Print Studio"
                    description="Industrial Batch Label Printing"
                    icon={<PrinterIcon />}
                    onClick={() => setActiveModal('label-print')}
                    accentColor="purple"
                />
            </div>

            {/* Split Billing Modal */}
            <Modal
                isOpen={activeModal === 'split-billing'}
                onClose={() => setActiveModal(null)}
                title="Split Billing Adjuster"
            >
                <SplitBillingCalculator />
            </Modal>

            {/* Label Print Studio - Direct Fullscreen */}
            {activeModal === 'label-print' && (
                <LabelPrintStudio onClose={() => setActiveModal(null)} />
            )}
        </div>
    );
};
