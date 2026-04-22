import React, { useState } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { SplitBillingCalculator } from './SplitBillingCalculator';
import { LabelPrintStudio } from './LabelPrintStudio';
import { MotorPriceCalculator } from './MotorPriceCalculator';
import { MotorTechnicalCalculator } from './MotorTechnicalCalculator';
import { TimesheetRegister } from './TimesheetRegister';

// Tool Card Component
interface ToolCardProps {
    title: string;
    description: string;
    icon: React.ReactNode;
    onClick: () => void;
    accentColor?: string;
}

const ToolCard: React.FC<ToolCardProps> = ({ title, description, icon, onClick, accentColor = 'blue' }) => {
    const colorClasses: Record<string, {
        gradient: string;
        border: string;
        glow: string;
        icon: string;
        iconBg: string;
        arrow: string;
    }> = {
        blue: {
            gradient: 'from-blue-600/20 via-blue-500/10 to-transparent',
            border: 'border-blue-500/20 hover:border-blue-400/40',
            glow: 'hover:shadow-blue-500/20',
            icon: 'text-blue-400',
            iconBg: 'bg-gradient-to-br from-blue-500/20 to-blue-600/10',
            arrow: 'text-blue-400 group-hover:translate-x-1'
        },
        purple: {
            gradient: 'from-purple-600/20 via-purple-500/10 to-transparent',
            border: 'border-purple-500/20 hover:border-purple-400/40',
            glow: 'hover:shadow-purple-500/20',
            icon: 'text-purple-400',
            iconBg: 'bg-gradient-to-br from-purple-500/20 to-purple-600/10',
            arrow: 'text-purple-400 group-hover:translate-x-1'
        },
        amber: {
            gradient: 'from-amber-600/20 via-amber-500/10 to-transparent',
            border: 'border-amber-500/20 hover:border-amber-400/40',
            glow: 'hover:shadow-amber-500/20',
            icon: 'text-amber-400',
            iconBg: 'bg-gradient-to-br from-amber-500/20 to-amber-600/10',
            arrow: 'text-amber-400 group-hover:translate-x-1'
        },
    };
    const colors = colorClasses[accentColor] || colorClasses.blue;

    return (
        <button
            onClick={onClick}
            className={`relative overflow-hidden bg-[#0f172a]/80 backdrop-blur-xl border ${colors.border} rounded-2xl p-5 text-left transition-all duration-300 hover:shadow-xl ${colors.glow} hover:scale-[1.02] hover:-translate-y-1 active:scale-[0.98] group`}
        >
            {/* Gradient Overlay */}
            <div className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-60 group-hover:opacity-100 transition-opacity duration-300`} />

            {/* Subtle grid pattern */}
            <div className="absolute inset-0 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity"
                style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}
            />

            {/* Content - Horizontal Layout */}
            <div className="relative z-10 flex items-center gap-5">
                {/* Large Icon */}
                <div className={`w-16 h-16 rounded-2xl ${colors.iconBg} border border-white/10 flex items-center justify-center ${colors.icon} shadow-lg transition-all duration-300 group-hover:scale-110 group-hover:shadow-xl flex-shrink-0 [&>svg]:w-8 [&>svg]:h-8`}>
                    {icon}
                </div>

                {/* Title & Description */}
                <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-white mb-1 group-hover:text-white/90 transition-colors">{title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
                </div>

                {/* Arrow */}
                <div className={`${colors.icon} transition-transform duration-300 group-hover:translate-x-1 flex-shrink-0`}>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </div>
            </div>

            {/* Corner accent */}
            <div className={`absolute -top-12 -right-12 w-24 h-24 rounded-full ${colors.iconBg} blur-2xl opacity-40 group-hover:opacity-70 transition-opacity duration-500`} />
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
            <div className="relative bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-auto">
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
                    description="Cash & Tax invoice splitting"
                    icon={<CalculatorIcon />}
                    onClick={() => setActiveModal('split-billing')}
                    accentColor="amber"
                />

                <ToolCard
                    title="Label Print Studio"
                    description="Print batch product labels"
                    icon={<PrinterIcon />}
                    onClick={() => setActiveModal('label-print')}
                    accentColor="purple"
                />

                <ToolCard
                    title="Motor Price Calculator"
                    description="Costs, margins & sell prices"
                    icon={<MotorIcon />}
                    onClick={() => setActiveModal('motor-price')}
                    accentColor="blue"
                />

                <ToolCard
                    title="Motor Technical Suite"
                    description="RPM, Torque & Unit conversions"
                    icon={<BoltIcon />}
                    onClick={() => setActiveModal('motor-tech')}
                    accentColor="blue"
                />

                <ToolCard
                    title="Timesheet Register"
                    description="Monthly attendance & print"
                    icon={<CalendarIcon />}
                    onClick={() => setActiveModal('timesheet')}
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

            {/* Motor Price Calculator Modal */}
            <Modal
                isOpen={activeModal === 'motor-price'}
                onClose={() => setActiveModal(null)}
                title="Motor Price Calculator"
            >
                <MotorPriceCalculator />
            </Modal>

            {/* Motor Technical Suite Modal */}
            <Modal
                isOpen={activeModal === 'motor-tech'}
                onClose={() => setActiveModal(null)}
                title="Motor Technical Suite"
            >
                <MotorTechnicalCalculator />
            </Modal>

            {/* Timesheet Register */}
            <TimesheetRegister
                isOpen={activeModal === 'timesheet'}
                onClose={() => setActiveModal(null)}
            />
        </div>
    );
};
