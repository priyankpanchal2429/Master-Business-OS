import React from 'react';

interface StatWidgetProps {
    label: string;
    value: string | number;
    icon: React.ElementType;
    color: string;
    onClick?: () => void;
    valueClassName?: string;
    subtext?: string;
}

export const StatWidget: React.FC<StatWidgetProps> = ({ label, value, icon: Icon, color, onClick, valueClassName, subtext }) => {
    return (
        <div
            onClick={onClick}
            className={`
                group relative px-6 py-5 bg-white rounded-3xl border border-gray-200 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]
                transition-all duration-300 ease-out
                overflow-hidden
            `}
        >
            {/* Dynamic Glow Border on Hover */}
            <div className={`absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 ring-4 ring-offset-0 ${color.replace('bg-', 'ring-').replace('600', '50')}`} />

            <div className="relative z-10 flex flex-col h-full justify-between gap-3">
                {/* Header: Label + Icon */}
                <div className="flex justify-between items-start">
                    <span className="text-gray-400 font-bold text-[11px] uppercase pt-2">
                        {label}
                    </span>
                    <div className={`
                        p-3 rounded-2xl ${color} bg-opacity-10 text-${color.split('-')[1]}-600 
                        group-hover:scale-110 group-hover:bg-opacity-20 transition-all duration-300
                        shadow-sm
                    `}>
                        <Icon className="w-5 h-5" strokeWidth={2.5} />
                    </div>
                </div>

                {/* Main Value */}
                <div>
                    <h3 className={`font-black text-gray-900 tracking-tighter leading-none ${valueClassName || 'text-4xl'}`}>
                        {value}
                    </h3>
                    {subtext && <p className="text-xs text-gray-400 font-medium mt-2">{subtext}</p>}
                </div>
            </div>

            {/* Subtle decorative blob */}
            <div className={`absolute -bottom-10 -right-10 w-32 h-32 rounded-full ${color} opacity-[0.03] group-hover:opacity-[0.08] transition-opacity duration-500 blur-2xl`} />
        </div>
    );
};
